export type VoiceLang = "gu" | "hi" | "en";

const LOCALE_MAP: Record<VoiceLang, string> = {
  gu: "gu-IN",
  hi: "hi-IN",
  en: "en-IN",
};

export function getSpeechLocale(lang: VoiceLang): string {
  return LOCALE_MAP[lang] ?? "en-IN";
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

let activeSpeechRun = 0;
let activeAudio: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeFetchController: AbortController | null = null;

function cleanupActiveAudio(): void {
  if (activeFetchController) {
    activeFetchController.abort();
    activeFetchController = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = "";
    activeAudio = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/\`\`\`[\s\S]*?\`\`\`/g, " ")
    .replace(/\`([^\`]+)\`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_~#>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitIntoSpeechChunks(text: string, maxLen = 180): string[] {
  const parts = text
    .split(/(?<=[।.?!\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = "";
  for (const part of parts) {
    if (current.length + part.length + 1 <= maxLen) {
      current = current ? `${current} ${part}` : part;
    } else {
      if (current) chunks.push(current);
      if (part.length <= maxLen) {
        current = part;
      } else {
        const words = part.split(" ");
        let buf = "";
        for (const w of words) {
          if (buf.length + w.length + 1 <= maxLen) {
            buf = buf ? `${buf} ${w}` : w;
          } else {
            if (buf) chunks.push(buf);
            buf = w;
          }
        }
        current = buf;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function loadSpeechVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      resolve(voices);
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener("voiceschanged", finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener("voiceschanged", finish);
    setTimeout(finish, 350);
  });
}

function pickBestFemaleVoice(
  voices: SpeechSynthesisVoice[],
  locale: string
): SpeechSynthesisVoice | null {
  const langPrefix = locale.split("-")[0].toLowerCase();
  const matching = voices.filter(
    (v) =>
      v.lang.toLowerCase() === locale.toLowerCase() ||
      v.lang.toLowerCase().startsWith(langPrefix)
  );
  const pool = matching.length > 0 ? matching : voices;
  if (pool.length === 0) return null;

  const femaleHints =
    /female|woman|girl|dhwani|neerja|swara|heera|kalpana|lekha|aditi|raveena|ananya|shreya|aria|jenny|sara|samantha|victoria|karen|veena|tessa|natural|neural|google/i;
  const maleHints =
    /\bmale\b|\bman\b|prabhat|niranjan|madhur|hemant|rishi|daniel|alex|david|mark|aaron|fred/i;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -999;

  for (const v of pool) {
    let score = 0;
    const name = `${v.name} ${v.voiceURI}`;
    if (v.lang.toLowerCase() === locale.toLowerCase()) score += 20;
    else if (v.lang.toLowerCase().startsWith(langPrefix)) score += 10;
    if (femaleHints.test(name)) score += 30;
    if (/google|natural|neural/i.test(name)) score += 15;
    if (!v.localService) score += 8;
    if (maleHints.test(name)) score -= 40;
    if (score > bestScore) {
      bestScore = score;
      best = v;
    }
  }
  return best;
}

export function speakText(text: string, lang: VoiceLang): void {
  if (typeof window === "undefined" || !text.trim()) return;
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return;

  const runId = ++activeSpeechRun;
  cleanupActiveAudio();
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }

  const controller = new AbortController();
  activeFetchController = controller;

  void (async () => {
    try {
      const res = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleaned.slice(0, 2000), lang }),
        signal: controller.signal,
      });
      if (activeFetchController === controller) {
        activeFetchController = null;
      }
      if (runId !== activeSpeechRun) return;
      if (res.ok && res.headers.get("content-type")?.includes("audio")) {
        const blob = await res.blob();
        if (runId !== activeSpeechRun) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        activeAudio = audio;
        activeAudioUrl = url;
        audio.onended = () => {
          if (activeAudio === audio) cleanupActiveAudio();
        };
        audio.onerror = () => {
          if (activeAudio === audio) cleanupActiveAudio();
        };
        await audio.play();
        return;
      }
    } catch {
      if (activeFetchController === controller) {
        activeFetchController = null;
      }
      if (runId !== activeSpeechRun) return;
      // Fall back to browser speech synthesis below
    }

    if (runId !== activeSpeechRun || !isSpeechSynthesisSupported()) return;
    const locale = getSpeechLocale(lang);
    const chunks = splitIntoSpeechChunks(cleaned);
    const voices = await loadSpeechVoices();
    if (runId !== activeSpeechRun) return;
    const preferredVoice = pickBestFemaleVoice(voices, locale);

    let index = 0;
    const speakNext = () => {
      if (runId !== activeSpeechRun || index >= chunks.length) return;
      const utterance = new SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = preferredVoice?.lang || locale;
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.pitch = 1.06;
      utterance.rate = 0.96;
      utterance.onend = () => {
        index += 1;
        speakNext();
      };
      utterance.onerror = () => {
        activeSpeechRun += 1;
      };
      window.speechSynthesis.speak(utterance);
    };
    speakNext();
  })();
}

export function stopSpeaking(): void {
  activeSpeechRun += 1;
  cleanupActiveAudio();
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}

export type VoiceCommandAction =
  | { type: "new_chat" }
  | { type: "switch_workspace"; workspace: "personal" | "business" }
  | { type: "none" };

export function parseVoiceCommand(transcript: string): VoiceCommandAction {
  const lower = transcript.trim().toLowerCase();
  if (
    lower === "new chat" ||
    lower === "start new chat" ||
    lower === "નવી વાત" ||
    lower === "नई चैट"
  ) {
    return { type: "new_chat" };
  }
  if (
    lower === "switch to business" ||
    lower === "business workspace" ||
    lower === "બિઝનેસ" ||
    lower === "बिजनेस" ||
    lower === "बिज़नेस"
  ) {
    return { type: "switch_workspace", workspace: "business" };
  }
  if (
    lower === "switch to personal" ||
    lower === "personal workspace" ||
    lower === "પર્સનલ" ||
    lower === "पर्सनल"
  ) {
    return { type: "switch_workspace", workspace: "personal" };
  }
  return { type: "none" };
}

export interface RecognitionController {
  stop: () => void;
}

export function startListening(params: {
  lang: VoiceLang;
  onResult: (transcript: string, isFinal: boolean) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): RecognitionController | null {
  // Natural barge-in: stop speaking immediately when user starts listening
  stopSpeaking();
  if (!isSpeechRecognitionSupported()) {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      params.onError("Speech recognition is not supported in this browser.");
      return null;
    }

    let recorder: MediaRecorder | null = null;
    let stream: MediaStream | null = null;
    let stopped = false;

    const cleanup = () => {
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    };

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((mediaStream) => {
        if (stopped) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        const chunks: BlobPart[] = [];
        recorder = new MediaRecorder(mediaStream);
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = async () => {
          cleanup();
          try {
            const blob = new Blob(chunks, { type: "audio/webm" });
            const fd = new FormData();
            fd.append("audio", blob, "voice.webm");
            const res = await fetch("/api/voice/transcribe", {
              method: "POST",
              body: fd,
            });
            const data = await res.json();
            if (!res.ok) {
              params.onError(data?.error ?? "Whisper transcription failed.");
            } else if (data?.text) {
              params.onResult(String(data.text), true);
            }
          } catch {
            params.onError("Failed to transcribe voice audio.");
          } finally {
            params.onEnd();
          }
        };
        recorder.start();
        setTimeout(() => {
          if (recorder && recorder.state === "recording") {
            recorder.stop();
          }
        }, 15000);
      })
      .catch(() => {
        cleanup();
        params.onError("Microphone permission denied.");
        params.onEnd();
      });

    return {
      stop: () => {
        stopped = true;
        if (recorder && recorder.state === "recording") {
          recorder.stop();
        } else {
          cleanup();
          params.onEnd();
        }
      },
    };
  }

  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!SpeechRec) return null;

  const recognition = new SpeechRec();
  recognition.lang = getSpeechLocale(params.lang);
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    let transcript = "";
    let isFinal = false;
    for (let i = event.resultIndex; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        isFinal = true;
      }
    }
    params.onResult(transcript, isFinal);
  };

  recognition.onerror = (event) => {
    params.onError(
      event.error === "not-allowed"
        ? "Microphone permission denied."
        : `Voice error: ${event.error}`
    );
  };

  recognition.onend = () => {
    params.onEnd();
  };

  recognition.start();
  return {
    stop: () => recognition.stop(),
  };
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
