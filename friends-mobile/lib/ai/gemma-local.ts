/**
 * On-device extraction via Gemma (LiteRT-LM) running through `expo-ai-kit`.
 * Nothing leaves the phone — no API key, no network call at inference time.
 *
 * Requires a native/dev build with `expo-ai-kit` installed and a model downloaded
 * to app storage (see ensureGemmaModel). Android is arm64 only — the x86 emulator
 * can't run it.
 *
 * ponytail: expo-ai-kit chosen because it ships the Expo config plugin, model
 * download/verify, and JSON-repair for free. Swap point is loadKit()/runGemmaLocal()
 * — moving to another on-device runtime is this one file.
 */

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

// Minimal surface of expo-ai-kit we use — typed locally so `tsc`/Jest don't need
// the package installed (require() isn't module-resolved by the compiler).
type DownloadableModel = { id: string; name: string; status: string };
type ExpoAiKit = {
  getRecommendedModel(): Promise<DownloadableModel | null>;
  getDownloadedModels(): Promise<DownloadableModel[]>;
  downloadModel(id: string, opts?: { onProgress?: (n: number) => void }): Promise<void>;
  setModel(id: string, opts?: Record<string, unknown>): Promise<void>;
  sendMessage(
    messages: ChatMessage[],
    opts?: { systemPrompt?: string }
  ): Promise<{ text: string }>;
};

function loadKit(): ExpoAiKit {
  try {
    return require('expo-ai-kit') as ExpoAiKit;
  } catch {
    throw new Error(
      'On-device AI needs a native build. Run `npx expo install expo-ai-kit`, rebuild the app, then download the model in Settings.'
    );
  }
}

let _activeModelId: string | null = null;

/** Picks the best on-device model this device can run, or null if none fit. */
export async function getRecommendedGemma(): Promise<DownloadableModel | null> {
  return loadKit().getRecommendedModel();
}

/** True when a model has been downloaded and is ready for inference. */
export async function isGemmaModelReady(): Promise<boolean> {
  try {
    const downloaded = await loadKit().getDownloadedModels();
    return downloaded.some((m) => m.status === 'downloaded' || m.status === 'ready');
  } catch {
    return false;
  }
}

/**
 * Download (if needed) and activate the recommended on-device model.
 * Safe to call repeatedly — a ready model is a no-op past setModel().
 */
export async function ensureGemmaModel(onProgress?: (fraction: number) => void): Promise<void> {
  const kit = loadKit();
  const model = await kit.getRecommendedModel();
  if (!model) {
    throw new Error('This device does not meet the requirements for on-device AI.');
  }
  const downloaded = await kit.getDownloadedModels();
  const have = downloaded.some((m) => m.id === model.id);
  if (!have) {
    await kit.downloadModel(model.id, { onProgress });
  }
  if (_activeModelId !== model.id) {
    await kit.setModel(model.id, { generation: { temperature: 0.3 } });
    _activeModelId = model.id;
  }
}

async function runGemmaLocal(messages: ChatMessage[]): Promise<{ response: string }> {
  await ensureGemmaModel();
  const { text } = await loadKit().sendMessage(messages);
  const trimmed = (text ?? '').trim();
  if (!trimmed) throw new Error('On-device model returned an empty response.');
  return { response: trimmed };
}

/** Single-prompt call — mirrors callAnthropic / callGemini / callOllama. */
export async function callGemmaLocal(
  prompt: string,
  systemPrompt?: string
): Promise<{ response: string; tokensUsed?: number }> {
  const messages: ChatMessage[] = [
    ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
    { role: 'user', content: prompt },
  ];
  // expo-ai-kit's LLMResponse carries no token counts — leave tokensUsed undefined.
  return runGemmaLocal(messages);
}

/** History call — mirrors callAnthropicWithHistory / callGeminiWithHistory / callOllamaWithHistory. */
export async function callGemmaLocalWithHistory(
  messages: ChatMessage[]
): Promise<{ response: string; tokensUsed?: number }> {
  return runGemmaLocal(messages.map((m) => ({ role: m.role, content: m.content })));
}
