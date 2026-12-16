// Small, hand-written rules. No corpus, remote lookup or proficiency claims.
const stop: Record<string, string> = {
  en: "the a an i me my you your it its he she we they his her our their us him them this that these those who what where why how when which and or but so if as then than for of at to by on with in out from into about over under after before up down is are was were am be being been have has had do did does not no yes will would could can may might should must just only also some any many much all there here now very more most one two three each other",
  zh: "这 那 的 了 是 有 和 在 就 很 都 也 与 或 以及 我们 他们 可以 一个 这些 这个 为 对 到 不 要",
  ja: "は の を に が と で ます です て した する いる ある から まで こと この その それ ため",
  ko: "이 그 저 것 수 및 의 에 을 를 와 은 는 하고 우리 있다 있는 합니다",
  th: "ที่ และ ใน ของ หรือ ให้ มี ได้ เป็น แล้ว จะ จาก กับ นี้ นั้น การ ความ เรา เขา คุณ ไม่ มา ไป อยู่ ก็ ว่า",
  fr: "je tu le la les de des du en une un et ou ce avec pour qui que est sont sur dans pas par il nous vous au aux à",
  es: "yo el la las los de un una que se por para en es son del con como pero más sus al lo su y o",
  it: "io il lo la le gli di del della che un una per con in sono non da si nel al come ma e è",
};
const common = new Set(
  "get make take go come use good bad see look know want say tell ask find time day people thing new work way give need like learn word text read write try keep show help".split(
    " ",
  ),
);
const pairs = new Set(
  "put off|call off|set off|carry out|figure out|find out|look up|look into|give up|rule out|take off|take over|run out|fall behind|roll back|turn down|break down|depend on|focus on|deal with|rely on|pay attention|make sense|take place|climate change|machine learning|artificial intelligence|source code|data pipeline|rate limit|natural language|open source|on track".split(
    "|",
  ),
);
const irregular: Record<string, string> = {
  took: "take",
  taken: "take",
  went: "go",
  ran: "run",
  made: "make",
  gave: "give",
  found: "find",
  fell: "fall",
  paid: "pay",
  brought: "bring",
  dealt: "deal",
  children: "child",
  better: "good",
  said: "say",
};
function stem(word: string) {
  if (Object.hasOwn(irregular, word)) return irregular[word];
  if (word.length < 5) return word;
  if (/ies$/.test(word)) return word.slice(0, -3) + "y";
  if (/(ches|shes|xes|sses)$/.test(word)) return word.slice(0, -2);
  if (/(ed|ing)$/.test(word)) {
    const root = word.replace(/(ed|ing)$/, "").replace(/([bdgmnprt])\1$/, "$1");
    return /(?:us|rul|tak|giv|mak|mov|writ|creat|improv|translat)$/.test(root)
      ? root + "e"
      : root;
  }
  return /[^siu]s$/.test(word) ? word.slice(0, -1) : word;
}
export type Candidate = { term: string; start: number; end: number };
export function keywords(
  text: string,
  locale: string,
  known = new Set<string>(),
): Candidate[] {
  const language = locale.split("-")[0];
  const english = language === "en";
  const ignore = new Set((stop[language] ?? "").split(" "));
  // Preserve UTF-16 offsets, including when a URL contains an emoji.
  const clean = text.replace(
    /(?:https?:\/\/|www\.)\S+|\S+@\S+|\b[\w-]+(?:\.[\w-]+)+\b|[\p{L}\d_]*[\d_][\p{L}\d_]*/giu,
    (m) => " ".repeat(m.length),
  );
  const words: (Candidate & { key: string })[] = [];
  for (const { segment, index, isWordLike } of new Intl.Segmenter(locale, {
    granularity: "word",
  }).segment(clean)) {
    if (!isWordLike || !/^\p{L}[\p{L}\p{M}’'-]{0,63}$/u.test(segment)) continue;
    const token = segment.toLocaleLowerCase(locale).normalize("NFC");
    words.push({
      term: segment,
      start: index,
      end: index + segment.length,
      key: english ? stem(token) : token,
    });
  }
  const entries = new Map<
    string,
    Candidate & { score: number; count: number }
  >();
  function add(key: string, start: number, end: number, score: number) {
    if (known.has(key)) return;
    const current = entries.get(key);
    if (current) {
      current.count++;
      return;
    }
    entries.set(key, {
      term: text.slice(start, end),
      start,
      end,
      score,
      count: 1,
    });
  }
  for (const [i, w] of words.entries()) {
    const next = words[i + 1];
    if (english && next && /^\s+$/.test(text.slice(w.end, next.start))) {
      const phrase = w.key + " " + next.key;
      const literal = w.term.toLowerCase() + " " + next.term.toLowerCase();
      if (pairs.has(literal)) add(literal, w.start, next.end, 12);
      else if (pairs.has(phrase)) add(phrase, w.start, next.end, 12);
    }
    if (
      words.length > 1 &&
      (ignore.has(w.key) || (english && w.key.length < 3))
    )
      continue;
    const complexity =
      Math.min(8, Array.from(w.key).length) +
      (english && /tion$|ity$|ous$|ive$|ence$/.test(w.key) ? 1 : 0);
    add(
      w.key,
      w.start,
      w.end,
      complexity - (english && common.has(w.key) ? 5 : 0),
    );
  }
  const score = (x: { score: number; count: number }) =>
    x.score + Math.min(2, Math.log2(x.count));
  const sorted = [...entries.values()].sort(
    (a, b) => score(b) - score(a) || a.start - b.start,
  );
  const limit =
    words.length <= 2 ? 1 : Math.min(6, 1 + Math.ceil(words.length / 8));
  const result: Candidate[] = [];
  for (const { term, start, end } of sorted) {
    if (!result.some((w) => w.start < end && w.end > start))
      result.push({ term, start, end });
    if (result.length === limit) break;
  }
  return result;
}
