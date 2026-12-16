import { chunks } from "./local";
import type { Message } from "./i18n";
import { rpc, type Prefs } from "./common";
import { selectVoice } from "./voice";

export function createReader(
  preferences: () => Pick<Prefs, "speech" | "rate" | "voice" | "local">,
  t: (key: Message) => string,
) {
  let current = 0;
  let pause: HTMLButtonElement | undefined;
  let paused = false;
  let utter: SpeechSynthesisUtterance | undefined;
  let cloudAudio: AudioContext | undefined;
  let activeButton: HTMLButtonElement | undefined;
  function stopCloudAudio() {
    const ctx = cloudAudio;
    cloudAudio = undefined;

    if (ctx && ctx.state !== "closed") void ctx.close().catch(() => {});
  }
  function clearIndicator() {
    pause?.remove();
    pause = undefined;
    if (!activeButton) return;
    activeButton.title = activeButton.dataset.readLabel!;
    activeButton.setAttribute("aria-label", activeButton.title);
    activeButton.removeAttribute("data-playback");
    activeButton.removeAttribute("aria-busy");
    activeButton = undefined;
  }
  function stop() {
    current++;
    if (paused && utter) window.speechSynthesis?.resume();
    paused = false;
    clearIndicator();
    stopCloudAudio();
    if (utter) {
      utter = undefined;
      window.speechSynthesis?.cancel();
    }
  }
  function readButton(
    text: string,
    language: string,
    label: string,
    onError: (err: unknown) => void,
  ) {
    const read = document.createElement("button");
    read.type = "button";
    read.onclick = async (event) => {
      if (!event.isTrusted) return;
      const toggleOff = activeButton === read;
      stop();
      if (toggleOff) return;
      const ticket = current;
      activeButton = read;
      read.title = t("stopReading");
      read.setAttribute("aria-label", read.title);
      read.dataset.playback = "loading";
      read.setAttribute("aria-busy", "true");
      function playing() {
        if (pause) return;
        pause = document.createElement("button");
        pause.type = "button";
        pause.className = "pause";
        pause.textContent = t("pause");
        pause.onclick = async (e) => {
          if (!e.isTrusted || ticket !== current || !pause) return;
          if (cloudAudio) {
            if (paused) await cloudAudio.resume();
            else await cloudAudio.suspend();
          } else if (utter) {
            if (paused) window.speechSynthesis.resume();
            else window.speechSynthesis.pause();
          }
          if (ticket !== current || !pause) return;
          paused = !paused;
          pause.textContent = t(paused ? "resume" : "pause");
        };
        read.after(pause);
        read.dataset.playback = "playing";
        read.removeAttribute("aria-busy");
      }
      try {
        if (!preferences().local && preferences().speech === "openai") {
          const audio = new AudioContext();
          cloudAudio = audio;
          try {
            await audio.resume();
            if (cloudAudio !== audio) return;
            const data = await rpc<string>("speak", { source: text });
            if (cloudAudio !== audio) return;
            const buffer = await audio.decodeAudioData(
              Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
            );
            if (cloudAudio !== audio) return;
            const player = audio.createBufferSource();
            player.buffer = buffer;
            player.playbackRate.value = preferences().rate ?? 1;
            player.connect(audio.destination);
            player.onended = () => {
              if (cloudAudio === audio) stop();
            };
            player.start();
            playing();
          } catch (e) {
            if (cloudAudio === audio) {
              stop();
              onError(e);
            }
          }
          return;
        }
        const speech = window.speechSynthesis;
        if (!speech || speech.speaking || speech.pending || speech.paused)
          throw Error("voice");
        const lang = language || navigator.language;
        const match = () =>
          selectVoice(speech.getVoices(), lang, preferences().voice);
        if (!match()) {
          await new Promise<void>((resolve) => {
            const finish = () => {
              clearTimeout(timer);
              speech.removeEventListener("voiceschanged", changed);
              resolve();
            };
            const changed = () => {
              if (match()) finish();
            };
            const timer = setTimeout(finish, 1200);
            speech.addEventListener("voiceschanged", changed);
          });
        }
        if (ticket !== current) return;
        const voice = match();
        if (!voice) {
          stop();
          onError("localVoice");
          return;
        }
        const parts = chunks(text, 200, lang).filter((s) => s.trim());
        let index = 0;
        function next() {
          if (ticket !== current) return;
          if (index === parts.length) {
            clearIndicator();
            return;
          }
          const u = new SpeechSynthesisUtterance(parts[index++]);
          utter = u;
          u.lang = voice!.lang;
          u.voice = voice!;
          u.rate = preferences().rate ?? 1;
          u.onstart = () => {
            if (utter === u) playing();
          };
          u.onend = () => {
            if (utter !== u) return;
            utter = undefined;
            next();
          };
          u.onerror = (e) => {
            if (utter !== u) return;
            utter = undefined;
            clearIndicator();
            if (!["canceled", "interrupted"].includes(e.error))
              onError("voice");
          };
          try {
            speech.speak(u);
          } catch {
            utter = undefined;
            clearIndicator();
            onError("voice");
          }
        }
        next();
      } catch {
        stop();
        onError("voice");
      }
    };
    read.className = "read";
    read.dataset.readLabel = label;
    read.title = label;
    read.setAttribute("aria-label", read.title);
    const svgNS = "http://www.w3.org/2000/svg";
    const speaker = document.createElementNS(svgNS, "svg");
    speaker.setAttribute("viewBox", "0 0 24 24");
    speaker.setAttribute("width", "18");
    speaker.setAttribute("height", "18");
    speaker.setAttribute("aria-hidden", "true");
    speaker.setAttribute("fill", "none");
    speaker.setAttribute("stroke", "currentColor");
    speaker.setAttribute("stroke-width", "1.8");
    speaker.setAttribute("stroke-linecap", "round");
    speaker.setAttribute("stroke-linejoin", "round");
    for (const d of [
      "M3 10q0-1 1-1h2l4.5-4q1.5-1 1.5 1v12q0 2-1.5 1L6 15H4q-1 0-1-1z",
      "M16 8a6 6 0 0 1 0 8",
      "M19 5a10 10 0 0 1 0 14",
    ]) {
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute("d", d);
      speaker.append(path);
    }
    const square = document.createElementNS(svgNS, "rect");
    square.setAttribute("x", "5");
    square.setAttribute("y", "5");
    square.setAttribute("width", "14");
    square.setAttribute("height", "14");
    square.setAttribute("rx", "2");
    square.setAttribute("fill", "currentColor");
    square.setAttribute("stroke", "none");
    speaker.append(square);
    read.append(speaker);
    return read;
  }
  return { button: readButton, stop };
}
