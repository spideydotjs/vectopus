import test from "node:test";
import assert from "node:assert/strict";
import { getLlmConfig, checkLlmHealth, maskApiKey, generateWithLlm } from "./llm.ts";

test("getLlmConfig supports selfhosted, gemini, and anthropic overrides", () => {
  const selfhosted = getLlmConfig({ provider: "selfhosted", apiKey: "sh-test-12345678" });
  assert.equal(selfhosted.provider, "selfhosted");
  assert.equal(selfhosted.model, "qwen2.5-coder:3b");
  assert.equal(selfhosted.hasApiKey, true);

  const legacyAlias = getLlmConfig({ provider: "openai", apiKey: "sh-test-12345678" });
  assert.equal(legacyAlias.provider, "selfhosted");

  const gemini = getLlmConfig({ provider: "gemini", model: "gemini-2.5-pro", apiKey: "AIza-test-1234" });
  assert.equal(gemini.provider, "gemini");
  assert.equal(gemini.model, "gemini-2.5-pro");
  assert.ok(gemini.baseUrl.includes("generativelanguage.googleapis.com"));
  assert.equal(gemini.hasApiKey, true);

  const anthropic = getLlmConfig({ provider: "anthropic", apiKey: "sk-ant-test-1234" });
  assert.equal(anthropic.provider, "anthropic");
  assert.equal(anthropic.model, "claude-3-5-sonnet-latest");
  assert.equal(anthropic.baseUrl, "https://api.anthropic.com/v1");
  assert.equal(anthropic.hasApiKey, true);
});

test("getLlmConfig infers provider from model name when provider is omitted", () => {
  const gemini = getLlmConfig({ model: "gemini-2.5-flash" });
  assert.equal(gemini.provider, "gemini");

  const claude = getLlmConfig({ model: "claude-3-5-haiku-latest" });
  assert.equal(claude.provider, "anthropic");

  const customBase = getLlmConfig({
    provider: "selfhosted",
    model: "qwen2.5-coder:3b",
    baseUrl: "https://llm.sonusid.in/v1/",
  });
  assert.equal(customBase.baseUrl, "https://llm.sonusid.in/v1");
});

test("maskApiKey masks keys safely", () => {
  assert.equal(maskApiKey(""), null);
  assert.equal(maskApiKey("short"), "••••••••");
  assert.equal(maskApiKey("sk-1234567890abcd"), "sk-1••••abcd");
});

test("checkLlmHealth reports API status and available models", async () => {
  const health = await checkLlmHealth({ provider: "selfhosted", apiKey: "sh-test-12345678" });
  assert.equal(health.provider, "selfhosted");
  assert.equal(health.isOnline, true);
  assert.equal(health.hasApiKey, true);
  assert.ok(Array.isArray(health.models) && health.models.length > 0);
  assert.equal(health.keyMasked, "sh-t••••5678");
});

test("generateWithLlm throws clear error when no API key is configured", async () => {
  const prev = {
    LLM_API_KEY: process.env.LLM_API_KEY,
    SELFHOSTED_API_KEY: process.env.SELFHOSTED_API_KEY,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  };
  delete process.env.LLM_API_KEY;
  delete process.env.SELFHOSTED_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;

  try {
    await assert.rejects(
      () => generateWithLlm({ prompt: "test", overrides: { provider: "selfhosted", apiKey: "" } }),
      /Missing API key/
    );
  } finally {
    Object.assign(process.env, prev);
  }
});
