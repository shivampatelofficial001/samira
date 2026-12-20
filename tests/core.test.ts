import test from "node:test";
import { createProviderHealthTracker } from "../src/lib/ai/provider-health.ts";
import assert from "node:assert/strict";
import {
  canRollbackAction,
  classifyActionRisk,
  isActionReversible,
  isOwnerOnlyAction,
} from "../src/lib/guardian/risk.ts";
import {
  cleanTextForSpeech,
  getSpeechLocale,
  isSpeechRecognitionSupported,
  parseVoiceCommand,
  splitIntoSpeechChunks,
} from "../src/lib/voice/engine.ts";
import {
  classifyBrainIntent,
  classifyPromptTier,
  planBrainExecution,
  selectOptimalProvider,
} from "../src/lib/brain/router.ts";
import { executeWorkflowSteps } from "../src/lib/workflows/runner.ts";
import { selectAgentForRequest } from "../src/lib/agents/selector.ts";
import { decomposeRequestIntoSubtasks } from "../src/lib/agents/planner.ts";
import { executeDelegatedPlan } from "../src/lib/agents/executor.ts";
import { isDuplicateMemoryContent, normalizeMemoryText } from "../src/lib/memory/dedup.ts";
import { shouldAllowEmbeddingFallback } from "../src/lib/memory/embeddings.ts";
import { buildProactiveRecommendations } from "../src/lib/proactive/signals.ts";
import {
  buildResearchBrief,
  evaluateSourceConfidence,
} from "../src/lib/research/engine.ts";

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

test("Agent selector enforces strict Personal vs Business workspace isolation", () => {
  const blockedPersonalInBiz = selectAgentForRequest({
    prompt: "test",
    workspaceType: "business",
    requestedAgentId: "personal_assistant",
  });
  assert.equal(blockedPersonalInBiz.status, "blocked");

  const blockedBizInPersonal = selectAgentForRequest({
    prompt: "test",
    workspaceType: "personal",
    requestedAgentId: "business_intelligence",
  });
  assert.equal(blockedBizInPersonal.status, "blocked");
});

test("Workflow runner executes sequential steps, retries transient errors, and stops on failure", async () => {
  let flakyAttempts = 0;
  let thirdStepRan = false;

  const successReport = await executeWorkflowSteps({
    steps: [
      { action: "create_task", detail: "Prepare sprint" },
      { action: "audit_checkpoint", detail: "Verify logs" },
    ],
    handlers: {
      create_task: async () => ({ output: "Task created" }),
      audit_checkpoint: async () => {
        flakyAttempts += 1;
        if (flakyAttempts === 1) throw new Error("Transient DB hiccup");
        return { output: "Audit logged" };
      },
    },
    defaultMaxRetries: 1,
  });

  assert.equal(successReport.status, "completed");
  assert.equal(successReport.stepResults.length, 2);
  assert.equal(successReport.stepResults[1].attempts, 2);

  const failReport = await executeWorkflowSteps({
    steps: [
      { action: "external_email", detail: "Send client email" },
      { action: "create_task", detail: "Should not run" },
    ],
    handlers: {
      create_task: async () => {
        thirdStepRan = true;
        return { output: "Should not run" };
      },
    },
  });

  assert.equal(failReport.status, "failed");
  assert.equal(thirdStepRan, false);
  assert.ok(failReport.errorMessage?.includes("No verified connector"));
});

test("Workflow runner enforces per-step timeout limits", async () => {
  const report = await executeWorkflowSteps({
    steps: [{ action: "create_task", timeoutMs: 100 }],
    handlers: {
      create_task: () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ output: "Late" }), 300)
        ),
    },
    defaultMaxRetries: 0,
  });

  assert.equal(report.status, "failed");
  assert.ok(report.errorMessage?.includes("timed out"));
});

test("Workflow runner reports completed_with_warnings when continueOnError step fails", async () => {
  const report = await executeWorkflowSteps({
    steps: [
      { action: "external_email", continueOnError: true },
      { action: "create_task", detail: "Fallback task" },
    ],
    handlers: {
      create_task: async () => ({ output: "Task created" }),
    },
  });
  assert.equal(report.status, "completed_with_warnings");
  assert.equal(report.stepResults.length, 2);
});

test("Voice engine resolves Indian locales and handles SSR safely", () => {
  assert.equal(getSpeechLocale("gu"), "gu-IN");
  assert.equal(getSpeechLocale("hi"), "hi-IN");
  assert.equal(getSpeechLocale("en"), "en-IN");
  assert.equal(isSpeechRecognitionSupported(), false);
  assert.deepEqual(parseVoiceCommand("switch to personal"), {
    type: "switch_workspace",
    workspace: "personal",
  });
});

test("Action Guardian enforces high risk for GitHub issue creation", () => {
  assert.equal(classifyActionRisk("create_github_issue"), "high");
});

test("Provider health circuit breaker opens cooldown after 3 failures and recovers", () => {
  const tracker = createProviderHealthTracker(3, 60_000);
  const t0 = 1_000_000;
  assert.equal(tracker.isHealthy("cloudflare", t0), true);
  tracker.recordFailure("cloudflare", t0);
  tracker.recordFailure("cloudflare", t0 + 100);
  assert.equal(tracker.isHealthy("cloudflare", t0 + 200), true);
  tracker.recordFailure("cloudflare", t0 + 300);
  assert.equal(tracker.isHealthy("cloudflare", t0 + 1000), false);
  assert.equal(tracker.isHealthy("cloudflare", t0 + 61_000), true);
  tracker.recordSuccess("cloudflare");
  assert.equal(tracker.isHealthy("cloudflare", t0 + 61_100), true);
});

test("classifyBrainIntent distinguishes conversation, question, research, and action in EN/GU/HI", () => {
  assert.equal(classifyBrainIntent("Hello"), "conversation");
  assert.equal(classifyBrainIntent("નમસ્તે"), "conversation");
  assert.equal(classifyBrainIntent("What is Next.js App Router?"), "question");
  assert.equal(classifyBrainIntent("શું આપણે pgvector વાપરી શકીએ?"), "question");
  assert.equal(classifyBrainIntent("Compare PostgreSQL vs SQLite for SaaS"), "research");
  assert.equal(classifyBrainIntent("અમારા પ્રોજેક્ટનું સુરક્ષા વિશ્લેષણ કરો"), "research");
  assert.equal(classifyBrainIntent("Send email to client with invoice"), "action");
  assert.equal(classifyBrainIntent("નવો ટાસ્ક બનાવો"), "action");
  assert.equal(classifyBrainIntent("ईमेल भेजो"), "action");
});

test("selectOptimalProvider respects user choice and routes by intent/tier", () => {
  assert.equal(
    selectOptimalProvider({
      intentType: "research",
      tier: "reasoning",
      availableProviders: ["cloudflare", "google", "groq"],
      requestedProvider: "groq",
    }),
    "groq"
  );
  assert.equal(
    selectOptimalProvider({
      intentType: "research",
      tier: "reasoning",
      availableProviders: ["cloudflare", "google", "groq"],
    }),
    "google"
  );
  assert.equal(
    selectOptimalProvider({
      intentType: "action",
      tier: "reasoning",
      availableProviders: ["cloudflare", "openai", "groq"],
    }),
    "openai"
  );
  assert.equal(
    selectOptimalProvider({
      intentType: "conversation",
      tier: "fast",
      availableProviders: ["google", "cloudflare", "groq"],
    }),
    "cloudflare"
  );
});

test("planBrainExecution attaches executionSteps, verification, and approval flags", () => {
  const actionPlan = planBrainExecution({
    prompt: "Create a GitHub issue for the login bug",
    workspaceType: "business",
    language: "en",
    availableProviders: ["cloudflare", "google"],
  });
  assert.equal(actionPlan.intentType, "action");
  assert.equal(actionPlan.tier, "reasoning");
  assert.equal(actionPlan.requiresVerification, true);
  assert.equal(actionPlan.requiresApprovalCheck, true);
  assert.ok(actionPlan.executionSteps.length >= 3);
  assert.equal(actionPlan.recommendedProvider, "google");

  const researchPlan = planBrainExecution({
    prompt: "Research and compare free-tier TTS options",
    workspaceType: "personal",
    language: "en",
    availableProviders: ["cloudflare", "groq"],
  });
  assert.equal(researchPlan.intentType, "research");
  assert.equal(researchPlan.requiresVerification, true);
  assert.equal(researchPlan.requiresApprovalCheck, false);
  assert.equal(researchPlan.contextNeeds.knowledge, true);
  assert.equal(researchPlan.contextNeeds.projects, true);
});

test("isDuplicateMemoryContent detects EN/GU duplicates and keeps distinct memories", () => {
  assert.equal(normalizeMemoryText("  Alphabet Infosystems!  "), "alphabet infosystems");
  assert.equal(
    isDuplicateMemoryContent(
      { title: "Preferred Language", content: "User prefers Gujarati" },
      { title: "preferred language!", content: "Always reply in Gujarati" }
    ),
    true
  );
  assert.equal(
    isDuplicateMemoryContent(
      { title: "Note A", content: "We deploy Samira on Vercel production" },
      { title: "Note B", content: "we deploy samira on vercel production." }
    ),
    true
  );
  assert.equal(
    isDuplicateMemoryContent(
      { title: "ERP Client", content: "Build billing dashboard" },
      { title: "SaaS Idea", content: "Research voice TTS providers" }
    ),
    false
  );
});

test("shouldAllowEmbeddingFallback prevents silent cross-provider vector mixing", () => {
  assert.equal(
    shouldAllowEmbeddingFallback({
      hasGoogleKey: true,
      allowCrossProviderFallback: false,
    }),
    false
  );
  assert.equal(
    shouldAllowEmbeddingFallback({
      hasGoogleKey: true,
      allowCrossProviderFallback: true,
    }),
    true
  );
  assert.equal(
    shouldAllowEmbeddingFallback({
      hasGoogleKey: false,
      allowCrossProviderFallback: false,
    }),
    true
  );
});

test("decomposeRequestIntoSubtasks selects unique agents, parallel/sequential modes, and enforces workspace isolation", () => {
  const parallelPlan = decomposeRequestIntoSubtasks({
    prompt: "Compare SaaS research options and analyze budget cost",
    workspaceType: "business",
  });
  assert.equal(parallelPlan.executionMode, "parallel");
  assert.equal(parallelPlan.requiresSynthesis, true);
  assert.equal(parallelPlan.hasBlockedSubtask, false);
  const ids = parallelPlan.subtasks.map((t) => t.agentId);
  assert.equal(new Set(ids).size, ids.length);

  const sequentialPlan = decomposeRequestIntoSubtasks({
    prompt: "Plan API code architecture and run security audit",
    workspaceType: "business",
  });
  assert.equal(sequentialPlan.executionMode, "sequential");
  const secTask = sequentialPlan.subtasks.find(
    (t) => t.agentId === "security_verification"
  );
  assert.ok(secTask);
  assert.equal(secTask.executionGroup, 1);

  const blockedPlan = decomposeRequestIntoSubtasks({
    prompt: "Check personal routine",
    workspaceType: "business",
    requestedAgentIds: ["personal_assistant", "research"],
  });
  assert.equal(blockedPlan.hasBlockedSubtask, true);
  assert.equal(blockedPlan.subtasks[0].status, "blocked");
  assert.equal(blockedPlan.subtasks[1].status, "pending");
});

test("executeDelegatedPlan verifies full completion, skips blocked agents, and reports partial/failed accurately", async () => {
  const order: string[] = [];
  const sequentialPlan = decomposeRequestIntoSubtasks({
    prompt: "Build API architecture and verify security",
    workspaceType: "business",
    requestedAgentIds: ["software_dev", "security_verification"],
  });

  const fullReport = await executeDelegatedPlan({
    plan: sequentialPlan,
    handlers: {
      software_dev: async () => {
        order.push("dev");
        return { output: "Architecture drafted" };
      },
      security_verification: async () => {
        order.push("sec");
        return { output: "Permissions verified" };
      },
    },
  });
  assert.equal(fullReport.overallStatus, "completed");
  assert.equal(fullReport.verifiedAllCompleted, true);
  assert.equal(fullReport.completedCount, 2);
  assert.deepEqual(order, ["dev", "sec"]);

  let blockedHandlerRan = false;
  const blockedPlan = decomposeRequestIntoSubtasks({
    prompt: "Mix personal and research",
    workspaceType: "business",
    requestedAgentIds: ["personal_assistant", "research"],
  });
  const partialReport = await executeDelegatedPlan({
    plan: blockedPlan,
    handlers: {
      personal_assistant: async () => {
        blockedHandlerRan = true;
        return { output: "Should never run" };
      },
      research: async () => ({ output: "Research complete" }),
    },
  });
  assert.equal(blockedHandlerRan, false);
  assert.equal(partialReport.overallStatus, "partial");
  assert.equal(partialReport.verifiedAllCompleted, false);
  assert.equal(partialReport.blockedCount, 1);
  assert.equal(partialReport.completedCount, 1);
});

test("Action Guardian policy enforces owner-only and rollback eligibility rules", () => {
  assert.equal(isOwnerOnlyAction("send_email"), true);
  assert.equal(isOwnerOnlyAction("create_github_issue"), true);
  assert.equal(isOwnerOnlyAction("create_task"), false);

  assert.equal(isActionReversible("create_task"), true);
  assert.equal(isActionReversible("send_email"), false);
  assert.equal(isActionReversible("create_github_issue"), false);

  assert.deepEqual(
    canRollbackAction({
      actionType: "create_task",
      executionStatus: "executed",
      rollbackData: { createdTaskId: "task-123" },
    }),
    { allowed: true, status: 200 }
  );

  assert.equal(
    canRollbackAction({
      actionType: "create_task",
      executionStatus: "queued",
      rollbackData: { createdTaskId: "task-123" },
    }).status,
    409
  );

  assert.equal(
    canRollbackAction({
      actionType: "send_email",
      executionStatus: "executed",
      rollbackData: {},
    }).status,
    422
  );

  assert.equal(
    canRollbackAction({
      actionType: "create_task",
      executionStatus: "executed",
      rollbackData: {},
    }).status,
    422
  );
});

test("Voice engine cleans markdown, chunks speech naturally, and parses Hindi commands", () => {
  const cleaned = cleanTextForSpeech(
    "Hello **Samira**! Check [docs](https://example.com) and `code`\n```js\nconst x = 1;\n```"
  );
  assert.equal(cleaned, "Hello Samira ! Check docs and code");

  const chunks = splitIntoSpeechChunks(
    "First sentence is concise. Second sentence explains more details for natural pacing. Third sentence wraps up nicely.",
    60
  );
  assert.ok(chunks.length >= 2);
  for (const c of chunks) {
    assert.ok(c.length <= 60);
  }

  assert.deepEqual(parseVoiceCommand("बिजनेस"), {
    type: "switch_workspace",
    workspace: "business",
  });
  assert.deepEqual(parseVoiceCommand("पर्सनल"), {
    type: "switch_workspace",
    workspace: "personal",
  });
  assert.deepEqual(parseVoiceCommand("start new chat"), {
    type: "new_chat",
  });
});

test("buildProactiveRecommendations prioritizes urgent signals, filters done tasks, and preserves task id", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const result = buildProactiveRecommendations({
    now,
    openTasks: [
      {
        id: "t-done",
        title: "Old finished task",
        status: "done",
        priority: "high",
        workspaceType: "business",
        dueAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "t-overdue",
        title: "Send invoice reminder",
        status: "pending",
        priority: "high",
        workspaceType: "business",
        dueAt: "2026-12-19T12:00:00Z",
      },
      {
        id: "t-soon",
        title: "Review PR",
        status: "pending",
        priority: "medium",
        workspaceType: "business",
        dueAt: "2026-12-21T12:00:00Z",
      },
    ],
    pendingApprovals: [{ actionType: "send_email" }],
    activeProjects: [
      {
        name: "Legacy ERP",
        status: "active",
        updatedAt: "2026-12-01T00:00:00Z",
      },
    ],
    tokenBudget: { usedToday: 85000, limit: 100000, warning80: true },
  });

  assert.equal(result.activeTasks.length, 2);
  assert.equal(result.activeTasks[0].id, "t-overdue");
  assert.equal(result.overdueCount, 1);
  assert.equal(result.dueSoonCount, 1);
  assert.equal(result.staleProjectsCount, 1);
  assert.equal(result.recommendations[0].severity, "urgent");
  assert.equal(result.recommendations[0].id, "pending-approvals");
  assert.equal(result.recommendations[1].id, "overdue-tasks");
  assert.ok(result.recommendations.some((r) => r.id === "due-soon-tasks"));
  assert.ok(result.recommendations.some((r) => r.id === "stale-projects"));
  assert.ok(result.recommendations.some((r) => r.id === "token-budget-80"));

  const clear = buildProactiveRecommendations({
    now,
    openTasks: [],
    pendingApprovals: [],
    activeProjects: [],
    tokenBudget: { usedToday: 1000, limit: 100000, warning80: false },
  });
  assert.equal(clear.recommendations.length, 1);
  assert.equal(clear.recommendations[0].id, "all-clear");
});

test("buildResearchBrief grounds citations honestly and flags missing or low-confidence sources", () => {
  const highBrief = buildResearchBrief({
    query: "pgvector HNSW indexing",
    docs: [
      {
        title: "Neon pgvector Setup",
        category: "technical",
        content: "Use HNSW cosine index on 768-dim vectors.",
        similarity: 0.84,
        url: "https://neon.tech/docs",
      },
      {
        title: "Samira Memory Schema",
        category: "project_note",
        content: "Stores embeddings in memories and knowledge_docs.",
        similarity: 0.62,
      },
    ],
  });
  assert.equal(highBrief.confidence, "high");
  assert.equal(highBrief.sources.length, 2);
  assert.equal(highBrief.sources[0].id, "S1");
  assert.ok(highBrief.citationMap[0].includes("[S1] Neon pgvector Setup"));
  assert.ok(highBrief.verifiedFactsPrompt.includes("Cite matching sources inline"));

  const emptyBrief = buildResearchBrief({
    query: "Unseen external market stat",
    docs: [],
  });
  assert.equal(emptyBrief.confidence, "insufficient");
  assert.equal(emptyBrief.sources.length, 0);
  assert.ok(emptyBrief.uncertainties.length >= 2);

  assert.equal(
    evaluateSourceConfidence([
      {
        id: "S1",
        title: "Weak note",
        category: "reference",
        excerpt: "Tangential mention",
        similarity: 0.42,
        verified: true,
      },
    ]),
    "low"
  );
});
