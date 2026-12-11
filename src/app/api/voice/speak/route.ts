import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { parseJsonBody } from "@/lib/validation";

const speakSchema = z.object({
  text: z.string().trim().min(1).max(2500),
  lang: z.enum(["gu", "hi", "en"]).default("en"),
});

const DEFAULT_VOICE_ID = "EXAVITQu4vr4xnSDxMaL"; // Sarah (Multilingual female)

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          text: parsed.data.text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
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

    const audioBuffer = await res.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Voice synthesis failed.";
    return NextResponse.json({ fallback: true, error: message }, { status: 502 });
  }
}
