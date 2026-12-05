import { NextResponse } from "next/server";
import { auth } from "@/auth";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
      return NextResponse.json({ error: "Audio file exceeds 5MB limit." }, { status: 413 });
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
      }
    );

    if (!res.ok) {
      throw new Error(`Whisper failed (${res.status})`);
    }

    const data = await res.json();
    return NextResponse.json({
      text: data?.result?.text ?? "",
      provider: "cloudflare-whisper",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Transcription failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
