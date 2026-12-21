import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { checkAtomicRateLimit, parseJsonBody } from "@/lib/validation";

const speakSchema = z.object({
  text: z.string().trim().min(1).max(2500),
  lang: z.enum(["gu", "hi", "en"]).default("en"),
});

const DEFAULT_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";
const DEFAULT_MODEL_ID = "eleven_multilingual_v2";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rateOk = await checkAtomicRateLimit({
    key: `voice_speak:${session.user.id}`,
    maxAttempts: 30,
    windowSeconds: 300,
  });
  if (!rateOk) {
    return NextResponse.json(
      { fallback: true, error: "Voice synthesis rate limit reached. Please wait." },
      { status: 429 }
    );
  }

  const parsed = await parseJsonBody(request, speakSchema);
  if ("errorResponse" in parsed) {
    return parsed.errorResponse;
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { fallback: true, error: "ElevenLabs is not configured." },
      { status: 503 }
    );
  }

  const rawVoiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_VOICE_ID;
  const voiceId = /^[a-zA-Z0-9_-]{8,64}$/.test(rawVoiceId)
    ? rawVoiceId
    : DEFAULT_VOICE_ID;

  const rawModelId = process.env.ELEVENLABS_MODEL_ID?.trim() || DEFAULT_MODEL_ID;
  const modelId = /^[a-zA-Z0-9_-]{4,64}$/.test(rawModelId)
    ? rawModelId
    : DEFAULT_MODEL_ID;

  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          text: parsed.data.text,
          model_id: modelId,
          voice_settings: {
            stability: parsed.data.lang === "en" ? 0.5 : 0.45,
            similarity_boost: 0.78,
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { fallback: true, error: `ElevenLabs error (${res.status})` },
        { status: 502 }
      );
    }

    const headers = {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store",
      "X-Samira-Voice-Provider": "elevenlabs",
      "X-Samira-Voice-Model": modelId,
    };

    if (res.body) {
      return new NextResponse(res.body, { status: 200, headers });
    }

    const audioBuffer = await res.arrayBuffer();
    return new NextResponse(audioBuffer, { status: 200, headers });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Voice synthesis failed.";
    return NextResponse.json({ fallback: true, error: message }, { status: 502 });
  }
}
