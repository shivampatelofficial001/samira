export interface WorkflowStepInput {
  action?: string;
  type?: string;
  name?: string;
  detail?: string;
  retries?: number;
  timeoutMs?: number;
  continueOnError?: boolean;
  [key: string]: unknown;
}

export interface WorkflowStepResult {
  stepIndex: number;
  name: string;
  type: string;
  status: "completed" | "failed" | "skipped";
  attempts: number;
  durationMs: number;
  output?: string;
  error?: string;
}

export interface WorkflowExecutionReport {
  status: "completed" | "completed_with_warnings" | "failed" | "cancelled";
  stepResults: WorkflowStepResult[];
  logs: string[];
  errorMessage: string | null;
}

export type StepHandler = (
  step: WorkflowStepInput,
  stepIndex: number,
  signal: AbortSignal
) => Promise<{ output: string }>;

function normalizeStepType(step: WorkflowStepInput): string {
  const raw = (step.type ?? step.action ?? "unknown").trim().toLowerCase();
  if (raw.includes("task")) return "create_task";
  if (raw.includes("memory") || raw.includes("note")) return "save_memory";
  if (raw.includes("brief") || raw.includes("digest")) return "generate_briefing";
  if (raw.includes("audit") || raw.includes("check") || raw.includes("log")) {
    return "audit_checkpoint";
  }
  if (raw.includes("email") || raw.includes("mail")) return "external_email";
  if (raw.includes("webhook") || raw.includes("http")) return "external_webhook";
  return raw;
}

async function runWithAbortTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      fn(controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`Step "${label}" timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function executeWorkflowSteps(params: {
  steps: WorkflowStepInput[];
  handlers: Record<string, StepHandler>;
  defaultTimeoutMs?: number;
  defaultMaxRetries?: number;
  shouldCancel?: () => Promise<boolean>;
  onStepProgress?: (stepResults: WorkflowStepResult[], logs: string[]) => Promise<void>;
}): Promise<WorkflowExecutionReport> {
  const logs: string[] = [];
  const stepResults: WorkflowStepResult[] = [];
  let hasWarnings = false;
  const defaultTimeout = Math.max(100, Math.min(30000, params.defaultTimeoutMs ?? 8000));
  const defaultRetries = Math.max(0, Math.min(3, params.defaultMaxRetries ?? 1));

  if (!Array.isArray(params.steps) || params.steps.length === 0) {
    return {
      status: "failed",
      stepResults: [],
      logs: ["Workflow aborted: no executable steps defined."],
      errorMessage: "Workflow has no executable steps.",
    };
  }

  for (let i = 0; i < params.steps.length; i++) {
    if (params.shouldCancel && (await params.shouldCancel())) {
      logs.push(`[Step ${i + 1}] Workflow cancelled before execution.`);
      return {
        status: "cancelled",
        stepResults,
        logs,
        errorMessage: "Workflow run was cancelled.",
      };
    }

    const step = params.steps[i] ?? {};
    const stepType = normalizeStepType(step);
    const stepName =
      (typeof step.name === "string" && step.name.trim()) ||
      (typeof step.action === "string" && step.action.trim()) ||
      `Step ${i + 1}`;
    const timeoutMs =
      typeof step.timeoutMs === "number" && step.timeoutMs > 0
        ? Math.min(30000, step.timeoutMs)
        : defaultTimeout;
    const maxAttempts =
      1 +
      (typeof step.retries === "number" && step.retries >= 0
        ? Math.min(3, Math.floor(step.retries))
        : defaultRetries);

    const handler = params.handlers[stepType];
    if (!handler) {
      const errorMsg = `No verified connector or handler configured for step type "${stepType}".`;
      logs.push(`[Step ${i + 1}] FAILED (${stepName}): ${errorMsg}`);
      stepResults.push({
        stepIndex: i,
        name: stepName,
        type: stepType,
        status: "failed",
        attempts: 1,
        durationMs: 0,
        error: errorMsg,
      });
      if (params.onStepProgress) {
        await params.onStepProgress([...stepResults], [...logs]);
      }
      if (!step.continueOnError) {
        return {
          status: "failed",
          stepResults,
          logs,
          errorMessage: errorMsg,
        };
      }
      hasWarnings = true;
      continue;
    }

    const startedAt = Date.now();
    let lastError = "Unknown step error";
    let succeeded = false;
    let outputText = "";
    let attemptsUsed = 0;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      attemptsUsed = attempt;
      try {
        const res = await runWithAbortTimeout(
          (signal) => handler(step, i, signal),
          timeoutMs,
          stepName
        );
        outputText = res.output;
        succeeded = true;
        break;
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Step execution error";
        logs.push(
          `[Step ${i + 1}] Attempt ${attempt}/${maxAttempts} failed (${stepName}): ${lastError}`
        );
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 120 * Math.pow(2, attempt - 1)));
        }
      }
    }

    const durationMs = Date.now() - startedAt;

    if (succeeded) {
      logs.push(
        `[Step ${i + 1}] COMPLETED (${stepName}) in ${durationMs}ms: ${outputText}`
      );
      stepResults.push({
        stepIndex: i,
        name: stepName,
        type: stepType,
        status: "completed",
        attempts: attemptsUsed,
        durationMs,
        output: outputText,
      });
    } else {
      stepResults.push({
        stepIndex: i,
        name: stepName,
        type: stepType,
        status: "failed",
        attempts: attemptsUsed,
        durationMs,
        error: lastError,
      });
      if (params.onStepProgress) {
        await params.onStepProgress([...stepResults], [...logs]);
      }
      if (!step.continueOnError) {
        return {
          status: "failed",
          stepResults,
          logs,
          errorMessage: `Step ${i + 1} (${stepName}) failed: ${lastError}`,
        };
      }
      hasWarnings = true;
    }

    if (params.onStepProgress) {
      await params.onStepProgress([...stepResults], [...logs]);
    }
  }

  return {
    status: hasWarnings ? "completed_with_warnings" : "completed",
    stepResults,
    logs,
    errorMessage: null,
  };
}
