// Native Gemini generateContent protocol. Shared HTTP/permissions and SSE framing
// stay in model.ts and stream.ts. No API key ever appears in a URL.
export function geminiRequest(
  base: URL,
  model: string,
  stream: boolean,
  source: string,
  instruction: string,
) {
  const id = model.replace(/^models\//, "");
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(id)) throw Error("modelUnavailable");
  const url = new URL(base);
  url.pathname += "/" + id + (stream ? ":streamGenerateContent" : ":generateContent");
  if (stream) url.searchParams.set("alt", "sse");
  return {
    url,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instruction }] },
      contents: [{ role: "user", parts: [{ text: source }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
  };
}

type GeminiResponse = {
  promptFeedback?: { blockReason?: string };
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string; thought?: boolean }[] };
  }[];
};
export function geminiChunk(data: GeminiResponse) {
  const candidate = data.candidates?.[0];
  const reason = candidate?.finishReason;
  if (
    data.promptFeedback?.blockReason ||
    (reason && !["STOP", "FINISH_REASON_UNSPECIFIED"].includes(reason))
  ) {
    throw Error(reason === "MAX_TOKENS" ? "tooLong" : "geminiBlocked");
  }
  const text = (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text)
    .join("");
  return { text, done: reason === "STOP" };
}
