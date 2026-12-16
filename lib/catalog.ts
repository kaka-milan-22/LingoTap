type ModelInfo = {
  created?: unknown;
  created_at?: unknown;
  release_date?: unknown;
  output_modalities?: unknown;
  architecture?: { output_modalities?: unknown };
};

function timestamp(value: unknown) {
  if (typeof value === "string" && !/^\d+$/.test(value))
    return /^\d{4}-\d\d-\d\d/.test(value) ? Date.parse(value) || 0 : 0;
  const n = typeof value === "number" || typeof value === "string" ? Number(value) : 0;
  return Number.isFinite(n) && n > 0 ? (n < 1e11 ? n * 1000 : n) : 0;
}

// Keep specialized models searchable, but never preselect them for translation.
const specialized =
  /(?:^|[-_./:])(?:embeddings?|embed|rerank(?:er)?|moderation|whisper|tts|asr|stt|transcribe|audio|realtime|live|image\d*|imagen|video|veo|sora|dall-e|music|search|deep-research|computer-use|robotics|babbage|davinci)(?:$|[-_./:])/i;

export function modelRank(id: string, row: ModelInfo) {
  const outputs = row.architecture?.output_modalities ?? row.output_modalities;
  const name = id.split("/").pop()!.toLowerCase();
  const text = (!Array.isArray(outputs) || outputs.includes("text")) && !specialized.test(name);

  const snapshot = name.match(/(?:^|[-_])(20\d\d)-?(\d\d)-?(\d\d)(?:$|[-_])/);
  const date =
    timestamp(row.release_date) ||
    timestamp(row.created_at) ||
    timestamp(row.created) ||
    (snapshot ? timestamp(snapshot.slice(1).join("-")) : 0);
  // Only parse generation numbers in recognizable model families. Parameter
  // counts, context sizes and calendar suffixes are not model generations.
  const version = name.match(
    /^(?:gemini|gpt|grok|claude(?:-(?:opus|sonnet|haiku))?|qwen|kimi-k|deepseek-v|hy|hunyuan|o)-?(\d{1,2})(?:[.-](\d{1,2})(?!\d))?(?!\d)/,
  );
  return {
    text,
    date,
    major: Number(version?.[1] ?? 0),
    minor: Number(version?.[2] ?? 0),
    latest: name.endsWith("-latest"),
  };
}

type Rank = ReturnType<typeof modelRank>;
export function catalog(models: Map<string, Rank>, recommended: string) {
  const candidates = [...models];
  // Stable ties preserve the provider's order when no other signal is available.
  candidates.sort(
    ([a, x], [b, y]) =>
      y.date - x.date ||
      y.major - x.major ||
      y.minor - x.minor ||
      Number(y.latest) - Number(x.latest) ||
      Number(b === recommended) - Number(a === recommended),
  );
  // Display every model chronologically, independent of translation eligibility.
  const preferred = candidates.find(([, rank]) => rank.text)?.[0];
  return { ids: candidates.map(([id]) => id), preferred };
}
