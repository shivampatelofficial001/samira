import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";

export async function GET() {
  const session = await auth();
  const startedAt = Date.now();

  try {
    await db.execute(sql`SELECT 1`);
    const latencyMs = Date.now() - startedAt;

    if (!session?.user?.id) {
      return NextResponse.json({ status: "ok" });
    }

    return NextResponse.json({
      status: "ok",
      app: "Samira OS",
      database: "connected",
      latencyMs,
      timestamp: new Date().toISOString(),
    });
  } catch {
    if (!session?.user?.id) {
      return NextResponse.json({ status: "degraded" }, { status: 503 });
    }
    return NextResponse.json(
      {
        status: "error",
        database: "unreachable",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
