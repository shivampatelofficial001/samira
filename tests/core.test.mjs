import test from "node:test";
import assert from "node:assert/strict";

test("UUID format validation", () => {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  assert.equal(uuidRegex.test("6e905b7e-319c-4c48-8362-a2c6b3726fa6"), true);
  assert.equal(uuidRegex.test("not-a-uuid"), false);
});

test("Action risk classification rules", () => {
  const classify = (actionType) => {
    const n = actionType.toLowerCase();
    if (n.includes("financial") || n.includes("payment")) return "critical";
    if (n.includes("send_email") || n.includes("delete") || n.includes("github_push")) return "high";
    if (n.includes("workflow") || n.includes("update")) return "medium";
    return "low";
  };

  assert.equal(classify("financial_transfer"), "critical");
  assert.equal(classify("send_email_draft"), "high");
  assert.equal(classify("workflow_run"), "medium");
  assert.equal(classify("create_task"), "low");
});

test("IST day start offset calculation", () => {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const sampleUtc = Date.UTC(2026, 11, 4, 20, 0, 0); // 20:00 UTC = 01:30 IST next day
  const nowIst = new Date(sampleUtc + IST_OFFSET_MS);
  assert.equal(nowIst.getUTCDate(), 5);
});
