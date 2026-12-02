import { identity, type Example } from "./common";
export function parseBackup(value: unknown): Example[] {
  const b = value as { version?: number; entries?: unknown[] } | null;
  if (b?.version !== 1 || !Array.isArray(b.entries)) throw Error("backup");
  return b.entries.map(parseExample);
}
export function parseExample(x: any): Example {
  if (
    !x ||
    ![x.term, x.meaning, x.source, x.translation].every(
      (s) => typeof s === "string" && s.trim(),
    )
  )
    throw Error("backup");
  return {
    term: x.term,
    meaning: x.meaning,
    source: x.source,
    translation: x.translation,
  };
}
export async function entries(): Promise<Example[]> {
  return (await chrome.storage.local.get("entries")).entries ?? [];
}
let pending: Promise<unknown> = Promise.resolve();
export function merge(incoming: Example[]) {
  const job = pending.then(async () => {
    const all = await entries(),
      seen = new Set(all.map(identity));
    const before = all.length;
    for (const e of incoming) {
      const id = identity(e);
      if (!seen.has(id)) {
        seen.add(id);
        all.push(e);
      }
    }
    if (all.length > before) await chrome.storage.local.set({ entries: all });
    return all.length - before;
  });
  pending = job.catch(() => {});
  return job;
}
