import { geminiChunk } from "./gemini";
// JSON translations are atomic. Consume SSE incrementally, but never render
// reasoning, partial objects or provider error bodies in an untrusted page.
export async function readStream(response: Response, gemini = false): Promise<string> {
  if (!response.body) throw Error("format");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "",
    answer = "",
    done = false,
    size = 0;
  const event = (block: string) => {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (!data) return;
    if (data.trim() === "[DONE]") {
      done = true;
      return;
    }
    const item = JSON.parse(data);
    if (item.error || item.type === "error" || item.type === "response.failed") {
      const code = item.error?.code ?? item.error?.type;
      throw Error(
        [429, "429", "rate_limit_error", "rate_limit_exceeded"].includes(code) ? "limit" : "format",
      );
    }
    if (gemini) {
      const chunk = geminiChunk(item);
      answer += chunk.text;
      done = chunk.done;
      return;
    }
    if (item.type === "message_stop" || item.type === "response.completed") done = true;
    const piece =
      item.type === "content_block_delta" && item.delta?.type === "text_delta"
        ? item.delta.text
        : item.type === "response.output_text.delta"
          ? item.delta
          : item.choices?.[0]?.delta?.content;
    if (typeof piece === "string") answer += piece;
  };
  try {
    while (!done) {
      const next = await reader.read();
      if (next.done) {
        if (buffer.trim()) event(buffer);
        break;
      }
      size += next.value.length;
      if (size > 4_000_000) throw Error("format");
      buffer += next.value;
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop()!;
      for (const block of blocks) event(block);
    }
    if (!done) throw Error("format");
    return answer;
  } finally {
    await reader.cancel().catch(() => {});
  }
}
