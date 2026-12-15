import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { useSettings, type AIModel } from '@/store/useSettings';
import { tr } from '@/lib/i18n/labels';
import { aiRateLimiter } from './rate-limit';

// ponytail: model names centralized here per project rule — never hardcode in call sites
const ANTHROPIC_MODEL = 'claude-haiku-4-5-20251001'; // cheapest current Claude ($1/$5 per 1M)
// Lifetimes: https://ai.google.dev/gemini-api/docs/deprecations
const GEMINI_MODELS: Partial<Record<AIModel, string>> = {
  gemini: 'gemini-2.5-flash-lite', // default: stable, fast, cost-efficient
  'gemini-2.5-flash-lite': 'gemini-2.5-flash-lite',
  'gemini-3.5-flash-lite': 'gemini-3.5-flash-lite',
};
const MAX_OUTPUT_TOKENS = 8192;

export interface AIServiceConfig {
  model: AIModel;
  apiKey: string;
  /** Optional system prompt. When set, passed as a dedicated system instruction
   *  (Gemini: systemInstruction, Anthropic: system param) rather than prepended
   *  to the user message — improves extraction quality significantly. */
  systemPrompt?: string;
}

// Session management interfaces
export interface AISession {
  id: string;
  model: AIModel;
  messages: AIMessage[];
  createdAt: Date;
  lastUsedAt: Date;
  contextTokens: number;
  maxContextTokens: number;
}

interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  timestamp: Date;
  tokens?: number;
}

export interface AIDebugInfo {
  systemPrompt?: string;
  userPrompt: string;
  rawResponse: string;
  tokensUsed?: number;
  tokenUsage?: {
    totalTokens?: number;
    inputTokens?: number;
    outputTokens?: number;
  };
  contextUpdate?: string;
  model: AIModel;
  requestHeaders?: Record<string, string>;
  responseStatus?: number;
  responseHeaders?: Record<string, string>;
  cost?: number;
  costUsd?: number;
}

export interface SessionConfig {
  maxContextTokens?: number;
  systemPrompt?: string;
}

// Retry configuration
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 second
const MAX_RETRY_DELAY = 10000; // 10 seconds

// Session storage (in-memory for now, could be persisted to database later)
const activeSessions = new Map<string, AISession>();

// Session analytics
interface SessionAnalytics {
  sessionId: string;
  model: AIModel;
  createdAt: Date;
  totalTokensUsed: number;
  totalRequests: number;
  totalCost: number;
  lastActivity: Date;
  contextUpdates: number;
  errors: number;
  avgResponseTime: number;
  peakTokensInContext: number;
}

const sessionAnalytics = new Map<string, SessionAnalytics>();

/**
 * Create a new AI session with system prompt
 */
export function createAISession(
  config: AIServiceConfig,
  sessionConfig: SessionConfig = {}
): AISession {
  const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const maxContextTokens = sessionConfig.maxContextTokens || 200000; // Claude/Gemini context window

  const session: AISession = {
    id: sessionId,
    model: config.model,
    messages: [],
    createdAt: new Date(),
    lastUsedAt: new Date(),
    contextTokens: 0,
    maxContextTokens,
  };

  // Add system prompt if provided
  if (sessionConfig.systemPrompt) {
    const systemMessage: AIMessage = {
      role: 'system',
      content: sessionConfig.systemPrompt,
      timestamp: new Date(),
      tokens: estimateTokens(sessionConfig.systemPrompt),
    };
    session.messages.push(systemMessage);
    session.contextTokens = systemMessage.tokens || 0;
  }

  activeSessions.set(sessionId, session);

  // Initialize analytics
  sessionAnalytics.set(sessionId, {
    sessionId,
    model: config.model,
    createdAt: new Date(),
    totalTokensUsed: 0,
    totalRequests: 0,
    totalCost: 0,
    lastActivity: new Date(),
    contextUpdates: 0,
    errors: 0,
    avgResponseTime: 0,
    peakTokensInContext: 0,
  });

  return session;
}

/**
 * Update session context with new information
 */
export function updateSessionContext(sessionId: string, contextUpdate: string): boolean {
  const session = activeSessions.get(sessionId);
  if (!session) return false;

  const analytics = sessionAnalytics.get(sessionId);
  if (analytics) {
    analytics.contextUpdates++;
    analytics.lastActivity = new Date();
  }

  const contextMessage: AIMessage = {
    role: 'user',
    content: `CONTEXT UPDATE: ${contextUpdate}`,
    timestamp: new Date(),
    tokens: estimateTokens(contextUpdate) + 20, // Include "CONTEXT UPDATE: " prefix
  };

  // Check if we need to trim old messages to stay within context window
  const newTotalTokens = session.contextTokens + (contextMessage.tokens || 0);
  if (newTotalTokens > session.maxContextTokens) {
    trimSessionMessages(session, newTotalTokens - session.maxContextTokens);
  }

  session.messages.push(contextMessage);
  session.contextTokens += contextMessage.tokens || 0;
  session.lastUsedAt = new Date();

  return true;
}

/**
 * Send a message in an existing session
 */
export async function callAISession(
  sessionId: string,
  message: string,
  config: AIServiceConfig
): Promise<{ response: string; tokensUsed?: number; debugInfo: AIDebugInfo }> {
  const session = activeSessions.get(sessionId);
  if (!session) {
    throw new Error(`Session ${sessionId} not found`);
  }

  if (session.model !== config.model) {
    throw new Error(`Session model mismatch: expected ${session.model}, got ${config.model}`);
  }

  aiRateLimiter.take();

  const analytics = sessionAnalytics.get(sessionId);
  const startTime = Date.now();

  // Add user message to session
  const userMessage: AIMessage = {
    role: 'user',
    content: message,
    timestamp: new Date(),
    tokens: estimateTokens(message),
  };

  // Check context limits before adding
  const newTotalTokens = session.contextTokens + (userMessage.tokens || 0);
  if (newTotalTokens > session.maxContextTokens) {
    trimSessionMessages(session, newTotalTokens - session.maxContextTokens);
  }

  session.messages.push(userMessage);
  session.contextTokens += userMessage.tokens || 0;

  try {
    // Call AI with full conversation history
    const result = await callAIWithHistory(config, session.messages);

    // Calculate cost
    const cost = calculateCost(config.model, result.tokensUsed || 0);

    // Construct debug info
    const tokenUsage =
      result.tokensUsed !== undefined
        ? {
          totalTokens: result.tokensUsed,
          inputTokens: Math.floor((result.tokensUsed || 0) * 0.67),
          outputTokens: Math.floor((result.tokensUsed || 0) * 0.33),
        }
        : undefined;

    const debugInfo: AIDebugInfo = {
      systemPrompt: session.messages.find((m) => m.role === 'system')?.content,
      userPrompt: message,
      rawResponse: result.response,
      tokensUsed: result.tokensUsed,
      tokenUsage,
      model: config.model,
      cost, // dollars (approx)
      costUsd: cost, // keep an explicit field named costUsd for clarity
      // We'll add more details if available from the result
      ...result.debugDetails,
    };

    // Add assistant response to session
    const assistantMessage: AIMessage = {
      role: 'assistant',
      content: result.response,
      timestamp: new Date(),
      tokens: result.tokensUsed,
    };

    // Check if we need to trim before adding response
    const responseTokens = assistantMessage.tokens || 0;
    if (session.contextTokens + responseTokens > session.maxContextTokens) {
      trimSessionMessages(
        session,
        session.contextTokens + responseTokens - session.maxContextTokens
      );
    }

    session.messages.push(assistantMessage);
    session.contextTokens += responseTokens;
    session.lastUsedAt = new Date();

    // Update analytics
    if (analytics) {
      const responseTime = Date.now() - startTime;
      analytics.totalRequests++;
      analytics.totalTokensUsed += result.tokensUsed || 0;
      analytics.totalCost += calculateCost(config.model, result.tokensUsed || 0);
      analytics.lastActivity = new Date();
      analytics.avgResponseTime =
        (analytics.avgResponseTime * (analytics.totalRequests - 1) + responseTime) /
        analytics.totalRequests;
      analytics.peakTokensInContext = Math.max(
        analytics.peakTokensInContext,
        session.contextTokens
      );
    }

    return {
      response: result.response,
      tokensUsed: result.tokensUsed,
      debugInfo,
    };
  } catch (error) {
    // Update error analytics
    if (analytics) {
      analytics.errors++;
      analytics.lastActivity = new Date();
    }

    // Remove the user message if the call failed
    session.messages.pop();
    session.contextTokens -= userMessage.tokens || 0;
    throw error;
  }
}

/**
 * Calculate cost for a given model and token usage
 */
function calculateCost(model: AIModel, tokensUsed: number): number {
  // Pricing as of Aug 2026 (per 1M tokens)
  const pricing: Record<string, { input: number; output: number }> = {
    anthropic: {
      input: 1.0, // Claude Haiku 4.5
      output: 5.0,
    },
    // Gemini (paid tier) pricing per 1M tokens (USD)
    gemini: { // 2.5 Flash Lite
      input: 0.1,
      output: 0.4,
    },
    ollama: { // local — free
      input: 0,
      output: 0,
    },
  };

  const modelPricing = pricing[model] || pricing['gemini']; // Default to gemini pricing if unknown
  if (!modelPricing) return 0;

  // Rough approximation: assume 1/3 output tokens, 2/3 input tokens
  const estimatedInputTokens = Math.floor(tokensUsed * 0.67);
  const estimatedOutputTokens = tokensUsed - estimatedInputTokens;

  const inputCost = (estimatedInputTokens / 1_000_000) * modelPricing.input;
  const outputCost = (estimatedOutputTokens / 1_000_000) * modelPricing.output;

  return inputCost + outputCost;
}

/**
 * Trim old messages to stay within context limits
 */
function trimSessionMessages(session: AISession, tokensToRemove: number): void {
  let removedTokens = 0;

  // Remove oldest non-system messages first
  while (removedTokens < tokensToRemove && session.messages.length > 1) {
    const oldestMessage = session.messages[1]; // Keep system message at index 0
    if (oldestMessage.role === 'system') break;

    session.messages.splice(1, 1);
    removedTokens += oldestMessage.tokens || 0;
  }

  session.contextTokens -= removedTokens;
}

/**
 * Estimate token count (rough approximation)
 */
function estimateTokens(text: string): number {
  // Rough approximation: ~4 characters per token
  return Math.ceil(text.length / 4);
}

// Error types for classification
export enum AIErrorType {
  RATE_LIMIT = 'RATE_LIMIT',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  INVALID_API_KEY = 'INVALID_API_KEY',
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT = 'TIMEOUT',
  INVALID_RESPONSE = 'INVALID_RESPONSE',
  CONTENT_POLICY = 'CONTENT_POLICY',
  SERVER_ERROR = 'SERVER_ERROR',
  MODEL_NOT_FOUND = 'MODEL_NOT_FOUND',
  TRUNCATED = 'TRUNCATED',
  UNKNOWN = 'UNKNOWN',
}

interface AIError extends Error {
  type: AIErrorType;
  retryable: boolean;
  retryAfter?: number; // milliseconds
  statusCode?: number;
}

/**
 * One-shot call: a prompt, optionally with `config.systemPrompt`.
 * Local rate limit: see `rate-limit.ts` (AI_RATE_LIMIT). Throws AIRateLimitError before any request.
 */
export async function callAI(
  config: AIServiceConfig,
  prompt: string
): Promise<{ response: string; tokensUsed?: number; debugInfo?: AIDebugInfo }> {
  aiRateLimiter.take();
  const timestamp = new Date();
  const result = await callAIWithHistory(config, [
    ...(config.systemPrompt
      ? [{ role: 'system' as const, content: config.systemPrompt, timestamp }]
      : []),
    { role: 'user', content: prompt, timestamp },
  ]);
  const cost = calculateCost(config.model, result.tokensUsed || 0);
  return {
    response: result.response,
    tokensUsed: result.tokensUsed,
    debugInfo: {
      userPrompt: prompt,
      rawResponse: result.response,
      tokensUsed: result.tokensUsed,
      model: config.model,
      cost,
      costUsd: cost,
    },
  };
}

type ProviderReply = {
  response: string;
  tokensUsed?: number;
  debugDetails?: Partial<AIDebugInfo>;
};

/** Every request goes through here: retries what is worth retrying, explains the rest. */
async function callAIWithHistory(
  config: AIServiceConfig,
  messages: AIMessage[]
): Promise<ProviderReply> {
  for (let attempt = 0; ; attempt++) {
    try {
      if (config.model === 'anthropic') return await callAnthropic(config.apiKey, messages);
      if (config.model === 'ollama') return await callOllama(config.apiKey, messages);
      return await callGemini(config.apiKey, messages, config.model);
    } catch (error) {
      const aiError = classifyError(error);
      if (!aiError.retryable || attempt >= MAX_RETRIES) {
        throw createUserFriendlyError(aiError, config.model);
      }
      await sleep(calculateRetryDelay(attempt, aiError.retryAfter));
    }
  }
}

function aiError(type: AIErrorType, message: string, retryable = false): AIError {
  return Object.assign(new Error(message), { type, retryable });
}

const systemText = (messages: AIMessage[]) =>
  messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n');

async function callAnthropic(apiKey: string, messages: AIMessage[]): Promise<ProviderReply> {
  const anthropic = new Anthropic({ apiKey, timeout: 60000 });
  const system = systemText(messages);
  const response = await anthropic.messages.create({
    model: ANTHROPIC_MODEL,
    max_tokens: MAX_OUTPUT_TOKENS,
    ...(system ? { system } : {}),
    messages: messages.flatMap((m) =>
      m.role === 'system' ? [] : [{ role: m.role, content: m.content }]
    ),
  });

  if (response.stop_reason === 'max_tokens') throw aiError(AIErrorType.TRUNCATED, 'Reply cut off');
  const content = response.content[0];
  if (content?.type !== 'text') {
    throw aiError(AIErrorType.INVALID_RESPONSE, 'Unexpected response type from Claude');
  }
  return {
    response: content.text,
    tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
  };
}

/**
 * Ollama — local models via the OpenAI-compatible API at {baseUrl}/v1/chat/completions.
 * The API key is a placeholder (Ollama ignores it); base URL + model come from the settings store.
 * No JSON mode set — we rely on the extraction prompt + parseExtractionResponse's fallback,
 * for max compatibility across Ollama models. // ponytail: ceiling = models that ignore the
 * "JSON only" instruction; upgrade to response_format json_object once model support is confirmed.
 */
async function callOllama(apiKey: string, messages: AIMessage[]): Promise<ProviderReply> {
  const { ollamaBaseUrl, ollamaModel } = useSettings.getState();
  const res = await fetch(`${ollamaBaseUrl.replace(/\/+$/, '')}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: ollamaModel || 'llama3.2:3b',
      messages: messages.map(({ role, content }) => ({ role, content })),
      temperature: 0.3,
      max_tokens: MAX_OUTPUT_TOKENS,
      stream: false,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw Object.assign(new Error(`Ollama request failed (${res.status}): ${body.slice(0, 200)}`), {
      status: res.status,
    });
  }

  const data: any = await res.json();
  const choice = data?.choices?.[0];
  if (choice?.finish_reason === 'length') throw aiError(AIErrorType.TRUNCATED, 'Reply cut off');
  const text = choice?.message?.content ?? '';
  if (!text.trim()) throw aiError(AIErrorType.INVALID_RESPONSE, 'Empty response from Ollama', true);

  const usage = data?.usage;
  return {
    response: text,
    tokensUsed:
      usage?.prompt_tokens != null && usage?.completion_tokens != null
        ? usage.prompt_tokens + usage.completion_tokens
        : undefined,
  };
}

async function callGemini(
  apiKey: string,
  messages: AIMessage[],
  model: AIModel
): Promise<ProviderReply> {
  const systemInstruction = systemText(messages);
  const gemini = new GoogleGenerativeAI(apiKey).getGenerativeModel({
    model: GEMINI_MODELS[model] ?? GEMINI_MODELS.gemini!,
    ...(systemInstruction ? { systemInstruction } : {}),
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      responseMimeType: 'application/json',
    },
  });

  const { response } = await gemini.generateContent({
    contents: messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
  });
  if (response.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
    throw aiError(AIErrorType.TRUNCATED, 'Reply cut off');
  }
  const text = response.text();
  if (!text?.trim()) {
    throw aiError(AIErrorType.INVALID_RESPONSE, 'Empty response from Gemini', true);
  }
  return {
    response: text,
    tokensUsed: response.usageMetadata
      ? response.usageMetadata.promptTokenCount + response.usageMetadata.candidatesTokenCount
      : undefined,
  };
}

/**
 * Decide what went wrong and whether a retry can help. Goes by the HTTP status when the
 * SDK gives one; message text is only a fallback.
 */
export function classifyError(error: any): AIError {
  if (Object.values(AIErrorType).includes(error?.type)) return error; // ours, already classified
  const message = String(error?.message ?? '').toLowerCase();
  const status: number | undefined =
    typeof error?.status === 'number' ? error.status : Number(/^\D{0,3}(\d{3})\b/.exec(message)?.[1]) || undefined;
  const says = (...parts: string[]) => parts.some((p) => message.includes(p));

  let type = AIErrorType.UNKNOWN;
  let retryable = false;
  if (says('insufficient_quota', 'billing', 'credit balance')) type = AIErrorType.QUOTA_EXCEEDED;
  else if (status === 429 || says('rate limit', 'resource exhausted', 'quota')) {
    type = AIErrorType.RATE_LIMIT; // not retried: that would burn more of the quota
  } else if (
    status === 401 ||
    status === 403 ||
    says('invalid api key', 'api key not valid', 'api_key_invalid', 'invalid x-api-key')
  ) {
    type = AIErrorType.INVALID_API_KEY;
  } else if (status === 404) type = AIErrorType.MODEL_NOT_FOUND;
  else if (status !== undefined && status >= 500) {
    type = AIErrorType.SERVER_ERROR;
    retryable = true;
  } else if (says('timeout', 'timed out')) {
    type = AIErrorType.TIMEOUT;
    retryable = true;
  } else if (says('safety', 'blocked', 'content policy')) type = AIErrorType.CONTENT_POLICY;
  else if (status === undefined && says('network', 'fetch', 'connection', 'econnrefused')) {
    type = AIErrorType.NETWORK_ERROR;
    retryable = true;
  }
  return Object.assign(error instanceof Error ? error : new Error(message), {
    type,
    retryable,
    statusCode: status,
  });
}

/**
 * Calculate retry delay with exponential backoff
 */
function calculateRetryDelay(retryCount: number, retryAfter?: number): number {
  if (retryAfter) {
    return retryAfter;
  }

  // Exponential backoff: 1s, 2s, 4s, 8s, etc.
  const exponentialDelay = INITIAL_RETRY_DELAY * Math.pow(2, retryCount);

  // Add jitter to prevent thundering herd
  const jitter = Math.random() * 500;

  return Math.min(exponentialDelay + jitter, MAX_RETRY_DELAY);
}

/**
 * Sleep helper for retry delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const ERROR_TEXT: Record<AIErrorType, [key: string, fallback: string]> = {
  RATE_LIMIT: ['rateLimit', '{{model}}: too many requests, or the free quota is used up. Try again later.'],
  QUOTA_EXCEEDED: ['quota', 'Your {{model}} account has run out of credit.'],
  INVALID_API_KEY: ['badKey', 'The {{model}} API key was rejected. Check it in Settings.'],
  NETWORK_ERROR: ['network', 'No connection to {{model}}. Check your internet and try again.'],
  TIMEOUT: ['timeout', '{{model}} took too long to answer. Try again, or use a shorter text.'],
  INVALID_RESPONSE: ['badReply', '{{model}} sent a reply the app could not read. Try again.'],
  CONTENT_POLICY: ['blocked', '{{model}} refused this text because of its safety rules.'],
  SERVER_ERROR: ['server', '{{model}} has a problem on its side. Try again in a few minutes.'],
  MODEL_NOT_FOUND: ['noModel', 'This {{model}} model is not available. Pick another one in Settings.'],
  TRUNCATED: ['tooLong', 'The text is too long to process in one go. Split it into shorter stories.'],
  UNKNOWN: ['unknown', '{{model}} could not process this text. Try again.'],
};

/** What the user sees. The original error stays attached for the dev view. */
function createUserFriendlyError(error: AIError, model: AIModel): Error {
  const name = model === 'anthropic' ? 'Claude' : model === 'ollama' ? 'Ollama' : 'Gemini';
  const [key, fallback] = ERROR_TEXT[error.type];
  return Object.assign(
    new Error(tr(`aiErrors.${key}`, fallback.replace('{{model}}', name), { model: name })),
    { originalError: error, errorType: error.type }
  );
}

export function parseExtractionResponse(rawResponse: string): any {
  try {
    // Try parsing as pure JSON first (Gemini with responseMimeType)
    const parsed = JSON.parse(rawResponse.trim());
    return parsed;
  } catch {
    // Fall back to markdown extraction (Claude might wrap in code blocks)
    const jsonMatch = rawResponse.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/) || [
      null,
      rawResponse,
    ];
    const jsonText = jsonMatch[1] || rawResponse;

    try {
      return JSON.parse(jsonText.trim());
    } catch {
      console.warn('[AI Service] Response was not valid JSON');
      throw createUserFriendlyError(
        aiError(AIErrorType.INVALID_RESPONSE, 'Reply is not JSON'),
        useSettings.getState().selectedModel
      );
    }
  }
}
