import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { useSettings, type AIModel } from '@/store/useSettings';
import { callGemmaLocal, callGemmaLocalWithHistory } from './gemma-local';
export type { AIModel } from '@/store/useSettings';

// ponytail: model names centralized here per project rule — never hardcode in call sites
const ANTHROPIC_MODEL = 'claude-haiku-4-5-20251001'; // cheapest current Claude ($1/$5 per 1M)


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

export interface AIMessage {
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
 * Clean up old or inactive sessions
 */
export function cleanupSessions(maxAgeHours: number = 24): number {
  const cutoffTime = Date.now() - maxAgeHours * 60 * 60 * 1000;
  let cleaned = 0;

  for (const [sessionId, session] of activeSessions.entries()) {
    if (session.lastUsedAt.getTime() < cutoffTime) {
      activeSessions.delete(sessionId);
      sessionAnalytics.delete(sessionId); // Clean up analytics too
      cleaned++;
    }
  }

  return cleaned;
}

/**
 * Get session analytics
 */
export function getSessionAnalytics(sessionId?: string): SessionAnalytics[] {
  if (sessionId) {
    const analytics = sessionAnalytics.get(sessionId);
    return analytics ? [analytics] : [];
  }

  return Array.from(sessionAnalytics.values());
}

/**
 * Get aggregated analytics across all sessions
 */
export function getAggregatedAnalytics(): {
  totalSessions: number;
  totalRequests: number;
  totalTokensUsed: number;
  totalCost: number;
  avgResponseTime: number;
  errorRate: number;
  activeSessions: number;
} {
  const allAnalytics = Array.from(sessionAnalytics.values());
  const activeSessionIds = new Set(activeSessions.keys());

  const activeAnalytics = allAnalytics.filter((a) => activeSessionIds.has(a.sessionId));

  const totalRequests = activeAnalytics.reduce((sum, a) => sum + a.totalRequests, 0);
  const totalTokens = activeAnalytics.reduce((sum, a) => sum + a.totalTokensUsed, 0);
  const totalCost = activeAnalytics.reduce((sum, a) => sum + a.totalCost, 0);
  const totalErrors = activeAnalytics.reduce((sum, a) => sum + a.errors, 0);
  const avgResponseTime =
    totalRequests > 0
      ? activeAnalytics.reduce((sum, a) => sum + a.avgResponseTime * a.totalRequests, 0) /
      totalRequests
      : 0;

  return {
    totalSessions: activeAnalytics.length,
    totalRequests,
    totalTokensUsed: totalTokens,
    totalCost,
    avgResponseTime,
    errorRate: totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0,
    activeSessions: activeSessions.size,
  };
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
    'gemini-1.5-flash': {
      input: 0.075,
      output: 0.3,
    },
    'gemini-1.5-pro': {
      input: 3.5,
      output: 10.5,
    },
    ollama: { // local — free
      input: 0,
      output: 0,
    },
    'gemma-local': { // on-device — free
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
 * Get session info for debugging
 */
export function getSessionInfo(sessionId: string): AISession | null {
  const session = activeSessions.get(sessionId);
  return session ? { ...session } : null; // Return copy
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

/**
 * Call AI with full conversation history
 */
async function callAIWithHistory(
  config: AIServiceConfig,
  messages: AIMessage[]
): Promise<{ response: string; tokensUsed?: number; debugDetails?: Partial<AIDebugInfo> }> {
  if (config.model === 'anthropic') {
    return await callAnthropicWithHistory(config.apiKey, messages);
  } else if (config.model === 'ollama') {
    return await callOllamaWithHistory(config.apiKey, messages);
  } else if (config.model === 'gemma-local') {
    return await callGemmaLocalWithHistory(
      messages.map((m) => ({ role: m.role, content: m.content }))
    );
  } else {
    return await callGeminiWithHistory(config.apiKey, messages, config.model);
  }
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
  UNKNOWN = 'UNKNOWN',
}

export interface AIError extends Error {
  type: AIErrorType;
  retryable: boolean;
  retryAfter?: number; // milliseconds
  statusCode?: number;
}

/**
 * Main AI call function with retry logic and error handling
 *
 * @param config - AI model configuration
 * @param prompt - The prompt to send
 * @param retryCount - Current retry attempt (internal use)
 * @returns AI response with token usage
 *
 * TODO: Rate limiting per user
 * - Track requests per user in database or Redis
 * - Implement sliding window rate limit (e.g., 10 requests per hour)
 * - Show user their remaining quota in UI
 * - Queue requests if limit reached
 * - Consider premium tier with higher limits
 */
export async function callAI(
  config: AIServiceConfig,
  prompt: string,
  retryCount: number = 0
): Promise<{ response: string; tokensUsed?: number; debugInfo?: AIDebugInfo }> {
  try {
    if (config.model === 'anthropic') {
      const result = await callAnthropic(config.apiKey, prompt, config.systemPrompt);
      // compute cost and token usage
      const cost = calculateCost(config.model, result.tokensUsed || 0);
      const tokenUsage =
        result.tokensUsed !== undefined
          ? {
            totalTokens: result.tokensUsed,
            inputTokens: Math.floor((result.tokensUsed || 0) * 0.67),
            outputTokens: Math.floor((result.tokensUsed || 0) * 0.33),
          }
          : undefined;

      return {
        response: result.response,
        tokensUsed: result.tokensUsed,
        debugInfo: {
          userPrompt: prompt,
          rawResponse: result.response,
          tokensUsed: result.tokensUsed,
          tokenUsage,
          model: config.model,
          cost,
          costUsd: cost,
        },
      };
    } else if (config.model === 'gemma-local') {
      const result = await callGemmaLocal(prompt, config.systemPrompt);
      return {
        response: result.response,
        tokensUsed: result.tokensUsed,
        debugInfo: {
          userPrompt: prompt,
          rawResponse: result.response,
          tokensUsed: result.tokensUsed,
          model: config.model,
          cost: 0,
          costUsd: 0,
        },
      };
    } else if (config.model === 'ollama') {
      const result = await callOllama(config.apiKey, prompt, config.systemPrompt);
      const cost = calculateCost(config.model, result.tokensUsed || 0);
      const tokenUsage =
        result.tokensUsed !== undefined
          ? {
              totalTokens: result.tokensUsed,
              inputTokens: Math.floor((result.tokensUsed || 0) * 0.67),
              outputTokens: Math.floor((result.tokensUsed || 0) * 0.33),
            }
          : undefined;

      return {
        response: result.response,
        tokensUsed: result.tokensUsed,
        debugInfo: {
          userPrompt: prompt,
          rawResponse: result.response,
          tokensUsed: result.tokensUsed,
          tokenUsage,
          model: config.model,
          cost,
          costUsd: cost,
        },
      };
    } else {
      const result = await callGemini(config.apiKey, prompt, config.model, config.systemPrompt);
      const cost = calculateCost(config.model, result.tokensUsed || 0);
      const tokenUsage =
        result.tokensUsed !== undefined
          ? {
            totalTokens: result.tokensUsed,
            inputTokens: Math.floor((result.tokensUsed || 0) * 0.67),
            outputTokens: Math.floor((result.tokensUsed || 0) * 0.33),
          }
          : undefined;

      return {
        response: result.response,
        tokensUsed: result.tokensUsed,
        debugInfo: {
          userPrompt: prompt,
          rawResponse: result.response,
          tokensUsed: result.tokensUsed,
          tokenUsage,
          model: config.model,
          cost,
          costUsd: cost,
        },
      };
    }
  } catch (error) {
    const aiError = classifyError(error, config.model);

    // If retryable and haven't exceeded max retries, retry with exponential backoff
    if (aiError.retryable && retryCount < MAX_RETRIES) {
      const delay = calculateRetryDelay(retryCount, aiError.retryAfter);
      console.log(
        `[AI Service] Retry ${retryCount + 1}/${MAX_RETRIES} after ${delay}ms for ${aiError.type}`
      );

      await sleep(delay);
      return callAI(config, prompt, retryCount + 1);
    }

    // Not retryable or max retries exceeded
    throw createUserFriendlyError(aiError, config.model);
  }
}

async function callAnthropic(
  apiKey: string,
  prompt: string,
  systemPrompt?: string
): Promise<{ response: string; tokensUsed: number; debugInfo?: AIDebugInfo }> {
  const anthropic = new Anthropic({
    apiKey,
    timeout: 60000, // 60 second timeout
  });

  try {
    const response = await anthropic.messages.create({
      model: ANTHROPIC_MODEL,
      max_tokens: 4000,
      temperature: 0.3,
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    });

    const content = response.content[0];
    if (content.type !== 'text') {
      const error = new Error('Unexpected response type from Claude') as AIError;
      error.type = AIErrorType.INVALID_RESPONSE;
      error.retryable = false;
      throw error;
    }

    return {
      response: content.text,
      tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
    };
  } catch (error: any) {
    // Re-throw with additional context
    throw error;
  }
}

async function callAnthropicWithHistory(
  apiKey: string,
  messages: AIMessage[]
): Promise<{ response: string; tokensUsed: number; debugDetails?: Partial<AIDebugInfo> }> {
  const anthropic = new Anthropic({
    apiKey,
    timeout: 60000, // 60 second timeout
  });

  try {
    // Convert our message format to Anthropic format
    const anthropicMessages = messages.map((msg) => ({
      role: msg.role === 'system' ? 'user' : msg.role, // Anthropic doesn't have system role in messages API
      content: msg.role === 'system' ? `SYSTEM: ${msg.content}` : msg.content,
    }));

    const response = await anthropic.messages.create({
      model: ANTHROPIC_MODEL,
      max_tokens: 4000,
      temperature: 0.3,
      messages: anthropicMessages,
    });

    const content = response.content[0];
    if (content.type !== 'text') {
      const error = new Error('Unexpected response type from Claude') as AIError;
      error.type = AIErrorType.INVALID_RESPONSE;
      error.retryable = false;
      throw error;
    }

    return {
      response: content.text,
      tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
      debugDetails: {
        responseStatus: 200, // SDK doesn't expose raw status easily, assuming 200 on success
        requestHeaders: { 'x-api-key': '***' }, // Placeholder
      },
    };
  } catch (error: any) {
    // Re-throw with additional context
    throw error;
  }
}

/**
 * Ollama — local models via the OpenAI-compatible API at {baseUrl}/v1/chat/completions.
 * The API key is a placeholder (Ollama ignores it); base URL + model come from the settings store.
 * No JSON mode set — we rely on the extraction prompt + parseExtractionResponse's fallback,
 * for max compatibility across Ollama models. // ponytail: ceiling = models that ignore the
 * "JSON only" instruction; upgrade to response_format json_object once model support is confirmed.
 */
function getOllamaEndpointConfig() {
  const { ollamaBaseUrl, ollamaModel } = useSettings.getState();
  return {
    url: `${ollamaBaseUrl.replace(/\/+$/, '')}/v1/chat/completions`,
    model: ollamaModel || 'llama3.2:3b',
  };
}

async function callOllama(
  apiKey: string,
  prompt: string,
  systemPrompt?: string
): Promise<{ response: string; tokensUsed?: number }> {
  const { url, model } = getOllamaEndpointConfig();
  const messages = [
    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
    { role: 'user', content: prompt },
  ];

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 4000, stream: false }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const error = new Error(`Ollama request failed (${res.status}): ${body.slice(0, 200)}`) as AIError;
    error.type = res.status === 429 ? AIErrorType.RATE_LIMIT : AIErrorType.SERVER_ERROR;
    error.retryable = res.status >= 500;
    error.statusCode = res.status;
    throw error;
  }

  const data: any = await res.json();
  const text = data?.choices?.[0]?.message?.content ?? '';
  if (!text.trim()) {
    const error = new Error('Empty response from Ollama') as AIError;
    error.type = AIErrorType.INVALID_RESPONSE;
    error.retryable = true;
    throw error;
  }

  const tokensUsed =
    data?.usage?.prompt_tokens != null && data?.usage?.completion_tokens != null
      ? data.usage.prompt_tokens + data.usage.completion_tokens
      : undefined;

  return { response: text, tokensUsed };
}

async function callOllamaWithHistory(
  apiKey: string,
  messages: AIMessage[]
): Promise<{ response: string; tokensUsed?: number; debugDetails?: Partial<AIDebugInfo> }> {
  const { url, model } = getOllamaEndpointConfig();
  const ollamaMessages = messages.map((msg) => ({ role: msg.role, content: msg.content }));

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages: ollamaMessages, temperature: 0.3, max_tokens: 4000, stream: false }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const error = new Error(`Ollama request failed (${res.status}): ${body.slice(0, 200)}`) as AIError;
    error.type = res.status === 429 ? AIErrorType.RATE_LIMIT : AIErrorType.SERVER_ERROR;
    error.retryable = res.status >= 500;
    error.statusCode = res.status;
    throw error;
  }

  const data: any = await res.json();
  const text = data?.choices?.[0]?.message?.content ?? '';
  if (!text.trim()) {
    const error = new Error('Empty response from Ollama') as AIError;
    error.type = AIErrorType.INVALID_RESPONSE;
    error.retryable = true;
    throw error;
  }

  const tokensUsed =
    data?.usage?.prompt_tokens != null && data?.usage?.completion_tokens != null
      ? data.usage.prompt_tokens + data.usage.completion_tokens
      : undefined;

  return {
    response: text,
    tokensUsed,
    debugDetails: { responseStatus: res.status, requestHeaders: { Authorization: '***' } },
  };
}

async function callGemini(
  apiKey: string,
  prompt: string,
  modelName: AIModel = 'gemini',
  systemPrompt?: string
): Promise<{ response: string; tokensUsed?: number; debugInfo?: AIDebugInfo }> {
  const genAI = new GoogleGenerativeAI(apiKey);

  // Map internal model name to Gemini API model name
  let apiModelName = 'gemini-2.5-flash-lite'; // Default: stable, fast, cost-efficient
  if (modelName === 'gemini-2.5-flash-lite') {
    apiModelName = 'gemini-2.5-flash-lite';
  } else if (modelName === 'gemini-3.1-flash-lite') {
    apiModelName = 'gemini-3.1-flash-lite-preview';
  } else if (modelName === 'gemini-1.5-flash') {
    apiModelName = 'gemini-1.5-flash';
  } else if (modelName === 'gemini-1.5-pro') {
    apiModelName = 'gemini-1.5-pro';
  }

  const model = genAI.getGenerativeModel({
    model: apiModelName,
    ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 8192, // Increased for Pro models
      responseMimeType: 'application/json',
    },
  });

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });

    const response = await result.response;
    const text = response.text();

    if (!text || text.trim().length === 0) {
      const error = new Error('Empty response from Gemini') as AIError;
      error.type = AIErrorType.INVALID_RESPONSE;
      error.retryable = true; // Empty responses might be temporary
      throw error;
    }

    return {
      response: text,
      tokensUsed: response.usageMetadata
        ? response.usageMetadata.promptTokenCount + response.usageMetadata.candidatesTokenCount
        : undefined,
    };
  } catch (error: any) {
    // Re-throw with additional context
    throw error;
  }
}

async function callGeminiWithHistory(
  apiKey: string,
  messages: AIMessage[],
  modelName: AIModel = 'gemini'
): Promise<{ response: string; tokensUsed?: number; debugDetails?: Partial<AIDebugInfo> }> {
  const genAI = new GoogleGenerativeAI(apiKey);

  // Map internal model name to Gemini API model name
  let apiModelName = 'gemini-2.5-flash-lite'; // Default: stable, fast, cost-efficient
  if (modelName === 'gemini-2.5-flash-lite') {
    apiModelName = 'gemini-2.5-flash-lite';
  } else if (modelName === 'gemini-3.1-flash-lite') {
    apiModelName = 'gemini-3.1-flash-lite-preview';
  } else if (modelName === 'gemini-1.5-flash') {
    apiModelName = 'gemini-1.5-flash';
  } else if (modelName === 'gemini-1.5-pro') {
    apiModelName = 'gemini-1.5-pro';
  }

  const model = genAI.getGenerativeModel({
    model: apiModelName,
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
    },
  });

  try {
    // Convert our message format to Gemini format
    const geminiContents = messages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    const result = await model.generateContent({
      contents: geminiContents,
    });

    const response = await result.response;
    const text = response.text();

    if (!text || text.trim().length === 0) {
      const error = new Error('Empty response from Gemini') as AIError;
      error.type = AIErrorType.INVALID_RESPONSE;
      error.retryable = true;
      throw error;
    }

    return {
      response: text,
      tokensUsed: response.usageMetadata
        ? response.usageMetadata.promptTokenCount + response.usageMetadata.candidatesTokenCount
        : undefined,
      debugDetails: {
        responseStatus: 200,
        requestHeaders: { 'x-goog-api-key': '***' },
      },
    };
  } catch (error: any) {
    // Re-throw with additional context
    throw error;
  }
} /**
 * Classify error to determine if it's retryable and how to handle it
 */
function classifyError(error: any, _model: AIModel): AIError {
  const aiError = error as AIError;

  // Default values
  aiError.type = AIErrorType.UNKNOWN;
  aiError.retryable = false;

  const errorMessage = error.message?.toLowerCase() || '';
  const errorString = error.toString().toLowerCase();

  // Rate limit errors (429)
  if (
    errorMessage.includes('429') ||
    errorMessage.includes('rate limit') ||
    errorMessage.includes('resource exhausted')
  ) {
    aiError.type = AIErrorType.RATE_LIMIT;
    aiError.retryable = false; // Don't retry — quota may be exhausted; retrying burns more quota
    aiError.statusCode = 429;
    return aiError;
  }

  // Quota exceeded (billing/limits)
  if (
    errorMessage.includes('quota') ||
    errorMessage.includes('insufficient_quota') ||
    errorMessage.includes('billing')
  ) {
    aiError.type = AIErrorType.QUOTA_EXCEEDED;
    aiError.retryable = false; // User needs to add credits
    aiError.statusCode = 429;
    return aiError;
  }

  // Invalid API key (400/401/403 + Gemini 'API key not valid')
  if (
    errorMessage.includes('400') ||
    errorMessage.includes('401') ||
    errorMessage.includes('403') ||
    errorMessage.includes('unauthorized') ||
    errorMessage.includes('forbidden') ||
    errorMessage.includes('invalid api key') ||
    errorMessage.includes('api key not valid') ||
    errorMessage.includes('api_key_invalid') ||
    errorMessage.includes('authentication')
  ) {
    aiError.type = AIErrorType.INVALID_API_KEY;
    aiError.retryable = false;
    aiError.statusCode = error.status || 401;
    return aiError;
  }

  // Network errors
  if (
    errorMessage.includes('network') ||
    errorMessage.includes('fetch') ||
    errorMessage.includes('econnrefused') ||
    errorMessage.includes('enotfound') ||
    errorString.includes('networkerror')
  ) {
    aiError.type = AIErrorType.NETWORK_ERROR;
    aiError.retryable = true;
    return aiError;
  }

  // Timeout errors
  if (
    errorMessage.includes('timeout') ||
    errorMessage.includes('timed out') ||
    errorMessage.includes('etimedout')
  ) {
    aiError.type = AIErrorType.TIMEOUT;
    aiError.retryable = true;
    return aiError;
  }

  // Content policy violations
  if (
    errorMessage.includes('content policy') ||
    errorMessage.includes('safety') ||
    errorMessage.includes('harmful') ||
    errorMessage.includes('blocked')
  ) {
    aiError.type = AIErrorType.CONTENT_POLICY;
    aiError.retryable = false;
    return aiError;
  }

  // Server errors (500s)
  if (
    errorMessage.includes('500') ||
    errorMessage.includes('502') ||
    errorMessage.includes('503') ||
    errorMessage.includes('504') ||
    errorMessage.includes('server error') ||
    errorMessage.includes('internal error')
  ) {
    aiError.type = AIErrorType.SERVER_ERROR;
    aiError.retryable = true;
    aiError.statusCode = 500;
    return aiError;
  }

  // Invalid response format
  if (error.type === AIErrorType.INVALID_RESPONSE) {
    return aiError; // Already set
  }

  // Unknown error - be conservative and don't retry
  console.warn('[AI Service] Unknown error type:', error);
  return aiError;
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

/**
 * Create user-friendly error message
 */
function createUserFriendlyError(error: AIError, model: AIModel): Error {
  const modelName =
    model === 'anthropic' ? 'Claude' : model === 'gemma-local' ? 'On-device Gemma' : 'Gemini';

  let message = '';
  let suggestion = '';

  switch (error.type) {
    case AIErrorType.RATE_LIMIT:
      message = `${modelName} rate limit reached (${error.message}).`;
      suggestion =
        'If this was your first request, your free-tier quota may be exhausted. Check your API quota at console.cloud.google.com or aistudio.google.com.';
      break;

    case AIErrorType.QUOTA_EXCEEDED:
      message = `${modelName} quota exceeded. You've run out of API credits.`;
      suggestion = 'Action required: Add credits to your API account or wait for quota reset.';
      break;

    case AIErrorType.INVALID_API_KEY:
      message = `Invalid ${modelName} API key. Please check your settings.`;
      suggestion = 'Action required: Go to Settings and update your API key.';
      break;

    case AIErrorType.NETWORK_ERROR:
      message = `Network error (${error.message})`;
      suggestion = 'Check your internet connection. If it is working, the API endpoint may be unreachable.';
      break;

    case AIErrorType.TIMEOUT:
      message = `Request timed out. ${modelName} took too long to respond.`;
      suggestion = 'Tip: Try with a shorter story or try again later.';
      break;

    case AIErrorType.INVALID_RESPONSE:
      message = `${modelName} returned an invalid response.`;
      suggestion = 'This is unusual. Please try again or contact support if it persists.';
      break;

    case AIErrorType.CONTENT_POLICY:
      message = 'Content blocked by AI safety policy.';
      suggestion = 'Your story content may have triggered safety filters. Try rephrasing.';
      break;

    case AIErrorType.SERVER_ERROR:
      message = `${modelName} server error. This is on their end.`;
      suggestion = 'Tip: Wait a few minutes and try again. The service should recover soon.';
      break;

    default:
      message = `AI extraction failed: ${error.message}`;
      suggestion = 'Please try again. If the problem persists, check your API key in Settings.';
  }

  const fullMessage = `${message}\n\n${suggestion}`;
  const friendlyError = new Error(fullMessage);
  (friendlyError as any).originalError = error;
  (friendlyError as any).errorType = error.type;

  return friendlyError;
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
      console.error('[AI Service] Failed to parse response:', rawResponse.substring(0, 200));
      throw new Error('Failed to parse AI response as JSON. The response format was invalid.');
    }
  }
}
