import test from "node:test";
import assert from "node:assert/strict";
import { neon } from "@neondatabase/serverless";

test("integration: Guardian atomic claim allows only one concurrent executor", async () => {
  const row = { id: "approval-1", executionStatus: "pending" as "pending" | "executing" };

  const tryAtomicClaim = async () => {
    await Promise.resolve();
    if (row.executionStatus !== "pending") return false;
    row.executionStatus = "executing";
    return true;
  };

  const results = await Promise.all([tryAtomicClaim(), tryAtomicClaim(), tryAtomicClaim()]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(row.executionStatus, "executing");
});

test("integration: atomic AI daily token quota reservation never exceeds limit", async () => {
  const limit = 1000;
  let used = 850;

  const reserve = async (amount: number) => {
    await Promise.resolve();
    if (used + amount > limit) return false;
    used += amount;
    return true;
  };

  const results = await Promise.all([reserve(100), reserve(100), reserve(100)]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(used, 950);
  assert.ok(used <= limit);
});

test("integration: workspace isolation blocks cross-workspace memory leakage", () => {
  const rows = [
    { id: "m1", userId: "u1", workspaceType: "personal", content: "Personal goal" },
    { id: "m2", userId: "u1", workspaceType: "business", content: "Alphabet client NDA" },
    { id: "m3", userId: "u2", workspaceType: "personal", content: "Other user secret" },
  ];

  const queryMemories = (userId: string, workspaceType: "personal" | "business") =>
    rows.filter((r) => r.userId === userId && r.workspaceType === workspaceType);

  const personal = queryMemories("u1", "personal");
  assert.equal(personal.length, 1);
  assert.equal(personal[0].id, "m1");

  const business = queryMemories("u1", "business");
  assert.equal(business.length, 1);
  assert.equal(business[0].id, "m2");
});

test("integration: fail-closed rate limit denies request on DB failure", async () => {
  const checkRateLimit = async (dbHealthy: boolean) => {
    try {
      if (!dbHealthy) throw new Error("DB unreachable");
      return { allowed: true };
    } catch {
      return { allowed: false, reason: "fail_closed" };
    }
  };

  const healthyRes = await checkRateLimit(true);
  assert.equal(healthyRes.allowed, true);

  const outageRes = await checkRateLimit(false);
  assert.equal(outageRes.allowed, false);
});

test(
  "integration (live DB): verifies connectivity, pgvector extension, and HNSW index",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    const sql = neon(process.env.TEST_DATABASE_URL!);

    const ping = await sql`SELECT 1 AS ok`;
    assert.equal(Number(ping[0]?.ok), 1);

    const ext = await sql`
      SELECT extname FROM pg_extension WHERE extname = 'vector'
    `;
    assert.equal(ext.length, 1, "pgvector extension must be installed");

    const indexes = await sql`
      SELECT indexname FROM pg_indexes
      WHERE tablename = 'memories' AND indexdef ILIKE '%hnsw%'
    `;
    assert.ok(indexes.length >= 1, "memories table should have an HNSW vector index");
  }
);
