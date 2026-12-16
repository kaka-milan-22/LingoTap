// The Web Speech API provides names and locale tags, but no voice-quality field.
const characterVoice = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Eddy|Flo|Fred|Good News|Grandma|Grandpa|Hysterical|Jester|Junior|Kathy|Organ|Princess|Ralph|Reed|Rocko|Sandy|Shelley|Superstar|Trinoids|Whisper|Wobble|Zarvox)(?:$|\s*\()/i;
const standardVoice = /^(Samantha|Daniel|Karen|Tingting|Meijia|Sinji|Kyoko|Yuna|Thomas|Amélie|Paulina|Mónica|Alice)(?:$|\s*\()/i;

export function selectVoice(voices: SpeechSynthesisVoice[], language: string, preferred?: string) {
  const target = new Intl.Locale(language);
  const region = target.maximize().region;
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;
  for (const voice of voices) {
    if (voice.localService !== true) continue;
    let locale: Intl.Locale;
    try {
      locale = new Intl.Locale(voice.lang.replace(/_/g, "-"));
    } catch {
      continue;
    }
    if (locale.language !== target.language) continue;
    if (preferred && preferred === voice.voiceURI) return voice;
    if (characterVoice.test(voice.name)) continue;
    const candidateRegion = locale.maximize().region;
    // Preserve an explicit regional accent. Prefer the usual region for bare tags.
    let score = candidateRegion === region ? (target.region || target.script ? 100 : 8) : 0;
    const quality = voice.name + " " + voice.voiceURI;
    if (/premium|neural|natural|siri|优质|優質|自然/i.test(quality)) score += 50;
    else if (/enhanced|增强|增強/i.test(quality)) score += 40;
    else if (standardVoice.test(voice.name)) score += 12;
    if (voice.default) score += 2;
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }
  return best;
}
