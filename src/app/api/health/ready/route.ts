import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { isOwnerSession } from "@/lib/validation";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isOwnerSession(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({ status: "ready", database: true });
  } catch {
    return NextResponse.json({ status: "degraded", database: false }, { status: 503 });
  }
}
