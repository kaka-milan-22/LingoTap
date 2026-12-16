import { languages, identity, wordKey, parseSenses, type Example } from "./common";
export function parseBackup(value: unknown): Example[] {
  const b = value as { version?: number; entries?: unknown[] } | null;
  if (b?.version !== 1 || !Array.isArray(b.entries)) throw Error("backup");
  return b.entries.map(parseExample);
}
export function parseExample(x: any): Example {
  if (
    !x ||
    ![x.term, x.meaning, x.source, x.translation].every((s) => typeof s === "string" && s.trim())
  )
    throw Error("backup");
  return {
    ...(x.mastered === true && { mastered: true }),
    ...(typeof x.target === "string" && (x.target === "zh-TW" || Object.hasOwn(languages, x.target)) && { target: x.target }),
    ...(typeof x.sourceLanguage === "string" && { sourceLanguage: x.sourceLanguage }),
    ...(typeof x.ipa === "string" && { ipa: x.ipa }),
    ...(x.senses !== undefined && { senses: parseSenses(x.senses, "backup") }),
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
      seen = new Map(all.map((e) => [identity(e), e]));
    let updated = false;
    const before = all.length;
    for (const e of incoming) {
      const id = identity(e);
      const existing = seen.get(id);
      if (!existing) {
        seen.set(id, e);
        all.push(e);
      } else if (!existing.senses && e.senses) {
        existing.senses = e.senses;
        if (!existing.ipa && e.ipa) existing.ipa = e.ipa;
        if (!existing.sourceLanguage && e.sourceLanguage)
          existing.sourceLanguage = e.sourceLanguage;
        updated = true;
      }
    }
    if (updated || all.length > before) await chrome.storage.local.set({ entries: all });
    return all.length - before;
  });
  pending = job.catch(() => {});
  return job;
}

// Serialize deletions with imports and saves so stale reads cannot replace newer entries.
export function removeWord(term: string) {
  const job = pending.then(async () => {
    const all = await entries();
    const key = wordKey(term);
    const remaining = all.filter((e) => wordKey(e.term) !== key);
    if (remaining.length !== all.length) await chrome.storage.local.set({ entries: remaining });
  });
  pending = job.catch(() => {});
  return job;
}

export const studyKey = (term: string, language?: string) =>
  JSON.stringify([language?.split("-")[0] ?? "", term.trim().normalize("NFC").toLowerCase()]);

export function markMastered(term: string, language: string | undefined, mastered: boolean) {
  const job = pending.then(async () => {
    const all = await entries();
    const key = studyKey(term, language);
    for (const row of all) {
      if (studyKey(row.term, row.sourceLanguage) !== key) continue;
      if (mastered) row.mastered = true;
      else delete row.mastered;
    }
    await chrome.storage.local.set({ entries: all });
  });
  pending = job.catch(() => {});
  return job;
}
