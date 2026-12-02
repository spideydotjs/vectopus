export type LlmProvider = "selfhosted" | "gemini" | "anthropic";

export interface LlmConfig {
  provider: LlmProvider;
  baseUrl: string;
  model: string;
  apiKey: string;
  hasApiKey: boolean;
}

export interface LlmConfigOverrides {
  provider?: string;
  model?: string;
  apiKey?: string;
  baseUrl?: string;
}

export interface LlmHealth {
  isOnline: boolean;
  hasModel: boolean;
  model: string;
  provider: LlmProvider;
  models: string[];
  baseUrl: string;
  hasApiKey: boolean;
  keyMasked: string | null;
  statusMessage: string;
}

export interface GenerateLlmOptions {
  prompt: string;
  system?: string;
  temperature?: number;
  maxTokens?: number;
  format?: "json";
  overrides?: LlmConfigOverrides;
  onChunk?: (delta: string, fullText: string) => void;
}

export interface GenerateLlmResult {
  text: string;
  model: string;
  provider: LlmProvider;
}

const DEFAULT_MODELS: Record<LlmProvider, string> = {
  selfhosted: "qwen2.5-coder:3b",
  gemini: "gemini-2.5-flash",
  anthropic: "claude-3-5-sonnet-latest",
};

const DEFAULT_BASE_URLS: Record<LlmProvider, string> = {
  selfhosted: "http://127.0.0.1:11434/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta",
  anthropic: "https://api.anthropic.com/v1",
};

export const PROVIDER_MODELS: Record<LlmProvider, string[]> = {
  selfhosted: ["qwen2.5-coder:3b", "qwen2.5-coder:1.5b", "qwen2.5-coder:7b", "gemma3:4b"],
  gemini: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
  anthropic: ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest", "claude-3-7-sonnet-latest"],
};

function normalizeProvider(raw?: string): LlmProvider | null {
  const val = raw?.trim().toLowerCase();
  if (val === "selfhosted" || val === "self-hosted" || val === "openai") {
    return "selfhosted";
  }
  if (val === "gemini" || val === "anthropic") {
    return val;
  }
  return null;
}

function inferProvider(model?: string): LlmProvider {
  const explicit = normalizeProvider(process.env.LLM_PROVIDER);
  if (explicit) return explicit;

  const m = model?.trim().toLowerCase() || "";
  if (m.startsWith("gemini")) return "gemini";
  if (m.startsWith("claude")) return "anthropic";

  if (
    process.env.GEMINI_API_KEY &&
    !process.env.LLM_API_KEY &&
    !process.env.SELFHOSTED_API_KEY &&
    !process.env.LLM_BASE_URL
  ) {
    return "gemini";
  }
  if (
    process.env.ANTHROPIC_API_KEY &&
    !process.env.LLM_API_KEY &&
    !process.env.SELFHOSTED_API_KEY &&
    !process.env.LLM_BASE_URL
  ) {
    return "anthropic";
  }

  return "selfhosted";
}

function resolveApiKey(provider: LlmProvider, overrideKey?: string): string {
  if (overrideKey && overrideKey.trim()) {
    return overrideKey.trim();
  }
  if (process.env.LLM_API_KEY?.trim()) {
    return process.env.LLM_API_KEY.trim();
  }
  if (provider === "gemini" && process.env.GEMINI_API_KEY?.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (provider === "anthropic" && process.env.ANTHROPIC_API_KEY?.trim()) {
    return process.env.ANTHROPIC_API_KEY.trim();
  }
  if (provider === "selfhosted") {
    if (process.env.SELFHOSTED_API_KEY?.trim()) {
      return process.env.SELFHOSTED_API_KEY.trim();
    }
    if (process.env.OPENAI_API_KEY?.trim()) {
      return process.env.OPENAI_API_KEY.trim();
    }
  }
  return "";
}

export function maskApiKey(key: string): string | null {
  const trimmed = key.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function getLlmConfig(overrides?: LlmConfigOverrides): LlmConfig {
  const envModel = process.env.LLM_MODEL?.trim();
  const requestedModel = overrides?.model?.trim() || envModel;
  const provider =
    normalizeProvider(overrides?.provider) || inferProvider(requestedModel);

  const model = requestedModel || DEFAULT_MODELS[provider];
  const baseUrl = (
    overrides?.baseUrl?.trim() ||
    process.env.LLM_BASE_URL?.trim() ||
    DEFAULT_BASE_URLS[provider]
  ).replace(/\/$/, "");
  const apiKey = resolveApiKey(provider, overrides?.apiKey);

  return {
    provider,
    baseUrl,
    model,
    apiKey,
    hasApiKey: apiKey.length > 0,
  };
}

/**
 * Health check for the configured LLM API.
 */
export async function checkLlmHealth(overrides?: LlmConfigOverrides): Promise<LlmHealth> {
  const config = getLlmConfig(overrides);
  const keyMasked = maskApiKey(config.apiKey);
  const providerLabel = config.provider === "selfhosted" ? "Self-Hosted" : config.provider.toUpperCase();

  return {
    isOnline: config.hasApiKey,
    hasModel: true,
    model: config.model,
    provider: config.provider,
    models: PROVIDER_MODELS[config.provider],
    baseUrl: config.baseUrl,
    hasApiKey: config.hasApiKey,
    keyMasked,
    statusMessage: config.hasApiKey
      ? `${providerLabel} API Configured (${config.model})`
      : "No API key configured — set LLM_API_KEY or add a key in API Settings",
  };
}

function formatUpstreamError(provider: string, status: number, rawBody: string): string {
  const trimmed = rawBody.trim();
  if (status === 524 || trimmed.includes("524: A timeout occurred")) {
    return `${provider} API error (524): Upstream proxy timed out before the model finished responding.`;
  }
  if (trimmed.startsWith("<!DOCTYPE") || trimmed.startsWith("<html")) {
    return `${provider} API error (${status}): Upstream server returned an HTML error page.`;
  }
  return `${provider} API error (${status}): ${trimmed.slice(0, 400)}`;
}

async function readSseStream(
  res: Response,
  onChunk?: (delta: string, fullText: string) => void
): Promise<string> {
  if (!res.body) {
    return "";
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data:")) continue;
      const dataStr = trimmed.slice(5).trim();
      if (dataStr === "[DONE]") {
        return fullText;
      }
      try {
        const parsed = JSON.parse(dataStr);
        const delta = parsed?.choices?.[0]?.delta?.content;
        if (typeof delta === "string") {
          fullText += delta;
          onChunk?.(delta, fullText);
        }
      } catch {
        // Ignore partial or malformed keepalive frames
      }
    }
  }

  return fullText;
}

async function callSelfHosted(
  config: LlmConfig,
  options: GenerateLlmOptions,
  signal?: AbortSignal
): Promise<string> {
  const messages: Array<{ role: "system" | "user"; content: string }> = [];
  if (options.system) {
    messages.push({ role: "system", content: options.system });
  }
  messages.push({ role: "user", content: options.prompt });

  // Use SSE streaming by default so proxies like Cloudflare don't hit 100s 524 timeouts
  const useStream = options.format !== "json";
  const payload: Record<string, unknown> = {
    model: config.model,
    messages,
    temperature: options.temperature ?? 0.2,
    max_tokens: options.maxTokens ?? 2048,
    stream: useStream,
  };

  if (options.format === "json") {
    payload.response_format = { type: "json_object" };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }

  const res = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(formatUpstreamError("Self-Hosted", res.status, errText));
  }

  const contentType = res.headers.get("content-type") || "";
  if (useStream && contentType.includes("text/event-stream")) {
    return readSseStream(res, options.onChunk);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || "";
  if (content) options.onChunk?.(content, content);
  return content;
}

async function callGemini(
  config: LlmConfig,
  options: GenerateLlmOptions,
  signal?: AbortSignal
): Promise<string> {
  const generationConfig: Record<string, unknown> = {
    temperature: options.temperature ?? 0.2,
    maxOutputTokens: options.maxTokens ?? 4096,
  };

  if (options.format === "json") {
    generationConfig.responseMimeType = "application/json";
  }

  const payload: Record<string, unknown> = {
    contents: [
      {
        role: "user",
        parts: [{ text: options.prompt }],
      },
    ],
    generationConfig,
  };

  if (options.system) {
    payload.systemInstruction = {
      parts: [{ text: options.system }],
    };
  }

  const endpoint = `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": config.apiKey,
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(formatUpstreamError("Gemini", res.status, errText));
  }

  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    return parts.map((p: { text?: string }) => p.text || "").join("");
  }
  return "";
}

async function callAnthropic(
  config: LlmConfig,
  options: GenerateLlmOptions,
  signal?: AbortSignal
): Promise<string> {
  const payload: Record<string, unknown> = {
    model: config.model,
    max_tokens: options.maxTokens ?? 4096,
    temperature: options.temperature ?? 0.2,
    messages: [{ role: "user", content: options.prompt }],
  };

  if (options.system) {
    payload.system = options.system;
  }

  const res = await fetch(`${config.baseUrl}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(formatUpstreamError("Anthropic", res.status, errText));
  }

  const data = await res.json();
  const content = data?.content;
  if (Array.isArray(content)) {
    return content
      .filter((block: { type?: string; text?: string }) => block.type === "text")
      .map((block: { text?: string }) => block.text || "")
      .join("");
  }
  return "";
}

/**
 * Generate a text completion using the configured LLM API.
 */
export async function generateWithLlm(options: GenerateLlmOptions): Promise<GenerateLlmResult> {
  const config = getLlmConfig(options.overrides);

  if (!config.hasApiKey) {
    throw new Error(
      `Missing API key for provider "${config.provider}". Configure LLM_API_KEY (or provider-specific key) on the server, or enter your API key in Settings.`
    );
  }

  const envTimeout = process.env.LLM_TIMEOUT_MS ? parseInt(process.env.LLM_TIMEOUT_MS, 10) : 0;
  const controller = envTimeout > 0 ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), envTimeout) : null;
  const signal = controller?.signal;

  try {
    let text = "";
    if (config.provider === "gemini") {
      text = await callGemini(config, options, signal);
      if (text) options.onChunk?.(text, text);
    } else if (config.provider === "anthropic") {
      text = await callAnthropic(config, options, signal);
      if (text) options.onChunk?.(text, text);
    } else {
      text = await callSelfHosted(config, options, signal);
    }

    if (timeoutId) clearTimeout(timeoutId);

    return {
      text,
      model: config.model,
      provider: config.provider,
    };
  } catch (err: unknown) {
    if (timeoutId) clearTimeout(timeoutId);
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`LLM API request timed out after ${envTimeout / 1000}s.`);
    }
    throw err;
  }
}
