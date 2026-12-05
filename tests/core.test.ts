import test from "node:test";
import assert from "node:assert/strict";
import { classifyActionRisk } from "../src/lib/guardian/risk.ts";
import { parseVoiceCommand } from "../src/lib/voice/engine.ts";

test("classifyActionRisk enforces fail-closed high risk for unknown/external actions", () => {
  assert.equal(classifyActionRisk("financial_transfer"), "critical");
  assert.equal(classifyActionRisk("email_send"), "high");
  assert.equal(classifyActionRisk("send_email"), "high");
  assert.equal(classifyActionRisk("unknown_external_op"), "high");
  assert.equal(classifyActionRisk("workflow_run"), "medium");
  assert.equal(classifyActionRisk("create_task"), "low");
});

test("parseVoiceCommand recognizes Gujarati, Hindi, and English commands", () => {
  assert.deepEqual(parseVoiceCommand("new chat"), { type: "new_chat" });
  assert.deepEqual(parseVoiceCommand("નવી વાત"), { type: "new_chat" });
  assert.deepEqual(parseVoiceCommand("બિઝનેસ"), {
    type: "switch_workspace",
    workspace: "business",
  });
  assert.deepEqual(parseVoiceCommand("Hello Samira"), { type: "none" });
});
