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

export function speakText(text: string, lang: VoiceLang): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = getSpeechLocale(lang);
  utterance.rate = 1.0;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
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
    lower === "નવી વાત" ||
    lower === "नई चैट"
  ) {
    return { type: "new_chat" };
  }
  if (
    lower === "switch to business" ||
    lower === "business workspace" ||
    lower === "બિઝનેસ"
  ) {
    return { type: "switch_workspace", workspace: "business" };
  }
  if (
    lower === "switch to personal" ||
    lower === "personal workspace" ||
    lower === "પર્સનલ"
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
  if (!isSpeechRecognitionSupported()) {
    params.onError("Speech recognition is not supported in this browser.");
    return null;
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
