import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { recordAuditLog } from "@/lib/audit";
import { checkDbRateLimit, extractClientIp } from "@/lib/validation";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip = extractClientIp(request);
  const allowed = await checkDbRateLimit({
    action: "VOICE_TRANSCRIBE",
    userId: session.user.id,
    maxAttempts: 20,
    windowMinutes: 15,
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "Voice transcription rate limit reached. Please wait." },
      { status: 429 }
    );
  }

  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const cfToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!cfAccountId || !cfToken) {
    return NextResponse.json(
      { error: "Cloudflare Whisper is not configured." },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const audioFile = formData.get("audio");
    if (!(audioFile instanceof Blob)) {
      return NextResponse.json(
        { error: "Audio file is required." },
        { status: 400 }
      );
    }

    if (audioFile.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Audio file exceeds 5MB limit." },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await audioFile.arrayBuffer());
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/run/@cf/openai/whisper`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfToken}`,
          "Content-Type": "application/octet-stream",
        },
        body: buffer,
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!res.ok) {
      throw new Error(`Whisper upstream error (${res.status})`);
    }

    const data = await res.json();
    await recordAuditLog({
      userId: session.user.id,
      action: "VOICE_TRANSCRIBE",
      resource: "voice:whisper",
      status: "success",
      ipAddress: ip,
      metadata: { bytes: audioFile.size },
    });

    return NextResponse.json({
      text: typeof data?.result?.text === "string" ? data.result.text : "",
      provider: "cloudflare-whisper",
    });
  } catch (error) {
    console.error("[VoiceTranscribe] Error:", error);
    return NextResponse.json(
      { error: "Voice transcription failed. Please try again." },
      { status: 502 }
    );
  }
}
