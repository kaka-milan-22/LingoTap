import { expect, test } from "@playwright/test";
import { defaults, destination, endpoint, parseConfig, prefs, type Config } from "../lib/common";
import { listModels, translate, synthesize } from "../lib/model";
import { providers, type Provider } from "../lib/providers";
import { readStream } from "../lib/stream";

const originalFetch = globalThis.fetch;
let origins: string[] = [];
const sample = { translation: "สวัสดี", sourceLanguage: "en", words: [] };
test.beforeEach(() => {
  origins = [];
  Object.assign(globalThis, {
    chrome: {
      permissions: {
        contains: async (o: { origins: string[] }) => {
          origins.push(...o.origins);
          return true;
        },
      },
    },
  });
});
test.afterEach(() => {
  globalThis.fetch = originalFetch;
  Reflect.deleteProperty(globalThis, "chrome");
});
const configs = Object.keys(providers) as Provider[];
function config(provider: Provider): Config {
  return {
    ...defaults,
    provider,
    key: "test-only",
    model: providers[provider].model || "test-model",
    base:
      provider === "qwen"
        ? "https://ws-test.cn-beijing.maas.aliyuncs.com/compatible-mode/v1"
        : "https://fixture.example/v1",
  };
}
const sse = (parts: unknown[]) =>
  new Response(
    parts
      .map(
        (item) => "data: " + (typeof item === "string" ? item : JSON.stringify(item)) + "\r\n\r\n",
      )
      .join(""),
    { headers: { "content-type": "text/event-stream; charset=utf-8" } },
  );
const paths: Record<Provider, string> = {
  openai: "api.openai.com/v1",
  claude: "api.anthropic.com/v1",
  gemini: "generativelanguage.googleapis.com/v1beta",
  grok: "api.x.ai/v1",
  openrouter: "openrouter.ai/api/v1",
  deepseek: "api.deepseek.com",
  qwen: "ws-test.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
  kimi: "api.moonshot.ai/v1",
  minimax: "api.minimax.io/v1",
  hunyuan: "tokenhub.tencentmaas.com/v1",
  custom: "fixture.example/v1",
};
for (const provider of configs) {
  if (provider === "gemini") continue; // Native Google protocol is exercised separately below.
  test(provider + " · authenticated JSON, SSE and catalog policy", async () => {
    const c = parseConfig(config(provider)),
      claude = provider === "claude",
      spec = providers[provider];
    const text = JSON.stringify(sample);
    const calls: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = async (url, init = {}) => {
      calls.push({ url: String(url), init });
      if (init.method === "GET") {
        const page = new URL(String(url)).searchParams.get("page_no") ?? "1";
        return Response.json(
          provider === "qwen"
            ? {
                output: {
                  models: [{ model: "model" + page }],
                  page_size: 1,
                  total: 2,
                },
              }
            : { data: [{ id: "model1" }] },
        );
      }
      if (JSON.parse(String(init.body)).stream)
        return sse(
          claude
            ? [
                {
                  type: "content_block_delta",
                  delta: { type: "thinking_delta", thinking: "hidden" },
                },
                {
                  type: "content_block_delta",
                  delta: { type: "text_delta", text },
                },
                { type: "message_stop" },
              ]
            : [
                { choices: [{ delta: { reasoning_content: "discard" } }] },
                { choices: [{ delta: { content: text.slice(0, 8) } }] },
                { choices: [{ delta: { content: text.slice(8) } }] },
                "[DONE]",
              ],
        );
      return Response.json(
        claude
          ? { content: [{ type: "text", text }] }
          : {
              choices: [
                {
                  message: {
                    content: "<think>hidden</think>" + text,
                    reasoning_content: "discard",
                  },
                },
              ],
            },
      );
    };
    for (const stream of [false, true]) {
      expect(await translate({ ...c, stream }, "Hello", "th")).toEqual(sample);
      const { url, init } = calls.at(-1)!;
      expect(url).toBe("https://" + paths[provider] + (claude ? "/messages" : "/chat/completions"));
      expect(origins.at(-1)).toBe(new URL(url).origin + "/*");
      expect(init.redirect).toBe("error");
      expect(init.credentials).toBe("omit");
      const h = new Headers(init.headers);
      expect(h.get(claude ? "x-api-key" : "authorization")).toBe(
        claude ? c.key : "Bearer " + c.key,
      );
      const body = JSON.parse(String(init.body));
      expect(body.model).toBe(c.model);
      expect(!!body.stream).toBe(stream);
      if (provider === "openrouter") expect(body.provider.data_collection).toBe("deny");
      if (provider === "deepseek") expect(body.thinking.type).toBe("disabled");
      if (provider === "minimax") expect(body.reasoning_effort).toBe("low");
    }
    if (spec.catalog === "manual") {
      await expect(listModels(c)).rejects.toThrow("modelList");
      expect(calls.length).toBe(2);
    } else {
      expect((await listModels(c)).ids).toEqual(
        provider === "qwen" ? ["model1", "model2"] : ["model1"],
      );
      if (provider === "qwen") expect(calls[2].url).toMatch(/\/api\/v1\/models$/);
    }
    if (provider !== "custom") expect(spec.keys).toMatch(/^https:\/\//);
  });
}
test("reject invalid workspace hosts and unsupported providers", () => {
  for (const base of [
    "https://example.org",
    "https://ws.cn-beijing.maas.aliyuncs.com.example.org/compatible-mode/v1",
  ])
    expect(() => endpoint({ ...config("qwen"), base })).toThrow("workspace");
  expect(() => parseConfig({ ...defaults, provider: "invalid" })).toThrow("format");
});
test("local mode blocks all cloud paths even with old keys and AI speech enabled", async () => {
  const c: Config = { ...config("openai"), speech: "openai", local: true };
  expect(prefs(c).speech).toBe("system");
  expect(destination(c)).toBe("Chrome Local AI");
  await expect(translate(c, "abc", "th")).rejects.toThrow("destination");
  await expect(listModels(c)).rejects.toThrow("destination");
  await expect(synthesize(c, "abc")).rejects.toThrow("voice");
  expect(origins).toEqual([]);
});
test("status, timeouts and embedded errors remain sanitized", async () => {
  for (const [status, expected] of [
    [401, "auth"],
    [403, "auth"],
    [402, "limit"],
    [429, "limit"],
    [503, "HTTP 503"],
    [200, "format"],
  ] as const) {
    globalThis.fetch = async () => new Response("sensitive message", { status });
    await expect(translate(config("grok"), "Hello", "th")).rejects.toThrow(expected);
  }
  globalThis.fetch = async () => {
    throw new DOMException("test", "TimeoutError");
  };
  await expect(translate(config("kimi"), "Hello", "th")).rejects.toThrow("timeout");
  globalThis.fetch = async () => Response.json({ base_resp: { status_code: 1002 } });
  await expect(translate(config("minimax"), "Hello", "th")).rejects.toThrow("limit");
  await expect(readStream(sse([{ error: { code: 429 } }]))).rejects.toThrow("limit");
  await expect(readStream(sse([{ choices: [] }]))).rejects.toThrow("format");
});
test("SSE handles UTF-8 split at every byte, comments and responses deltas", async () => {
  const bytes = new TextEncoder().encode(
    ': ping\n\ndata: {"type":"response.output_text.delta","delta":"ไทย"}\n\ndata: {"type":"response.completed"}\n\n',
  );
  const body = new ReadableStream({
    start(c) {
      for (const byte of bytes) c.enqueue(Uint8Array.of(byte));
      c.close();
    },
  });
  expect(await readStream(new Response(body))).toBe("ไทย");
});

test("Gemini native catalog pagination, JSON and SSE isolate Google credentials and thoughts", async () => {
  const c = config("gemini");
  const base = "https://" + paths.gemini + "/models";
  const text = JSON.stringify(sample);
  const chunk = (part: string, finishReason?: string) => ({
    candidates: [
      { content: { parts: [{ text: "private", thought: true }, { text: part }] }, finishReason },
    ],
  });
  const calls: string[] = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push(String(url));
    const h = new Headers(init.headers);
    expect(h.get("x-goog-api-key")).toBe(c.key);
    expect(h.has("Authorization")).toBe(false);
    expect(String(url)).not.toContain(c.key);
    expect(init.redirect).toBe("error");
    if (init.method === "GET") {
      const second = String(url).endsWith("?pageToken=cursor");
      return Response.json({
        models: [
          { name: "models/embedding", supportedGenerationMethods: ["embedContent"] },
          {
            name: second ? "models/b" : "models/a",
            supportedGenerationMethods: ["generateContent"],
          },
        ],
        nextPageToken: second ? null : "cursor",
      });
    }
    const body = JSON.parse(String(init.body));
    expect(body.stream).toBeUndefined();
    expect(body.systemInstruction.parts[0].text).toContain("Thai");
    expect(body.contents[0].parts[0].text).toBe("Hello");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    return String(url).includes("alt=sse")
      ? sse([chunk(text.slice(0, 6)), chunk(text.slice(6), "STOP")])
      : Response.json(chunk(text, "STOP"));
  };
  expect((await listModels(c)).ids).toEqual(["a", "b"]);
  for (const stream of [false, true]) {
    expect(await translate({ ...c, model: "models/my-model", stream }, "Hello", "th")).toEqual(
      sample,
    );
  }
  expect(calls).toEqual([
    base,
    base + "?pageToken=cursor",
    base + "/my-model:generateContent",
    base + "/my-model:streamGenerateContent?alt=sse",
  ]);
  expect(new Set(origins)).toEqual(new Set(["https://generativelanguage.googleapis.com/*"]));
});
test("Gemini handles invalid keys, filters, limits and interrupted streams without leaking error bodies", async () => {
  const c = config("gemini");
  for (const [response, reason] of [
    [
      Response.json({ error: { details: [{ reason: "API_KEY_INVALID" }] } }, { status: 400 }),
      "auth",
    ],
    [new Response("", { status: 404 }), "modelUnavailable"],
    [new Response("", { status: 429 }), "limit"],
    [Response.json({ promptFeedback: { blockReason: "SAFETY" } }), "geminiBlocked"],
    [sse([{ candidates: [{ finishReason: "SAFETY" }] }]), "geminiBlocked"],
    [sse([{ candidates: [{ finishReason: "MAX_TOKENS" }] }]), "tooLong"],
    [sse([{ candidates: [{ content: { parts: [{ text: JSON.stringify(sample) }] } }] }]), "format"],
  ] as const) {
    globalThis.fetch = async () => response;
    await expect(translate(c, "Hello", "th")).rejects.toThrow(reason);
  }
  await expect(translate({ ...c, model: "../bad" }, "Hello", "th")).rejects.toThrow(
    "modelUnavailable",
  );
});

test("Load Models prefers the newest text model, keeping specialized entries available manually", async () => {
  globalThis.fetch = async () =>
    Response.json({
      data: [
        { id: "gpt-5", created: 1700000000 },
        { id: "gpt-5-tts", created: 1900000000 },
        { id: "gpt-5-mini", created: 1800000000 },
        { id: "embedding", created: 2000000000 },
        { id: "other", architecture: { output_modalities: ["image"] }, created: 2100000000 },
      ],
    });
  const list = await listModels(config("openai"));
  expect(list.preferred).toBe("gpt-5-mini");
  expect(list.ids).toEqual(["other", "embedding", "gpt-5-tts", "gpt-5-mini", "gpt-5"]);
});
test("catalog considers dates across pages and compares version numbers numerically", async () => {
  globalThis.fetch = async (url) =>
    Response.json(
      String(url).includes("after_id=")
        ? { data: [{ id: "a", created_at: "2026-11-12T00:00:00Z" }] }
        : { data: [{ id: "z", created_at: "2026-10-01T00:00:00Z" }], has_more: true, last_id: "z" },
    );
  expect(await listModels(config("claude"))).toEqual({ ids: ["a", "z"], preferred: "a" });
  globalThis.fetch = async () =>
    Response.json({
      models: ["gemini-3.9-pro", "gemini-3.10-flash", "gemini-4-image"].map((id) => ({
        name: "models/" + id,
        supportedGenerationMethods: ["generateContent"],
      })),
    });
  expect(await listModels(config("gemini"))).toEqual({
    ids: ["gemini-4-image", "gemini-3.10-flash", "gemini-3.9-pro"],
    preferred: "gemini-3.10-flash",
  });
  globalThis.fetch = async () =>
    Response.json({ data: [{ id: "whisper-1" }, { id: "text-embedding-3-small" }] });
  expect((await listModels(config("openai"))).preferred).toBeUndefined();
});
