import test from "node:test";
import assert from "node:assert/strict";
import { classifyActionRisk } from "../src/lib/guardian/risk.ts";
import { parseVoiceCommand } from "../src/lib/voice/engine.ts";
import { classifyPromptTier, planBrainExecution } from "../src/lib/brain/router.ts";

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

test("SAMIRA Brain routes simple greetings to fast tier and bypasses heavy context", () => {
  assert.equal(classifyPromptTier("નમસ્તે"), "fast");
  assert.equal(classifyPromptTier("Hello"), "fast");
  const plan = planBrainExecution({
    prompt: "કેમ છો",
    workspaceType: "personal",
    language: "gu",
  });
  assert.equal(plan.tier, "fast");
  assert.equal(plan.contextNeeds.memory, false);
});

test("SAMIRA Brain routes coding and business strategy prompts to reasoning tier", () => {
  const plan = planBrainExecution({
    prompt: "Analyze our Alphabet Infosystems SaaS architecture and debug the SQL query",
    workspaceType: "business",
    language: "en",
  });
  assert.equal(plan.tier, "reasoning");
  assert.equal(plan.contextNeeds.memory, true);
  assert.equal(plan.contextNeeds.projects, true);
});
