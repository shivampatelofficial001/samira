export type AgentId =
  | "personal_assistant"
  | "business_intelligence"
  | "research"
  | "software_dev"
  | "project_manager"
  | "financial_analysis"
  | "automation"
  | "security_verification";

export interface AgentDefinition {
  id: AgentId;
  name: string;
  responsibility: string;
  allowedWorkspaces: Array<"personal" | "business">;
  permissions: string[];
  keywords: string[];
  systemGuidance: string;
}

export const AGENT_REGISTRY: Record<AgentId, AgentDefinition> = {
  personal_assistant: {
    id: "personal_assistant",
    name: "Personal Assistant Agent",
    responsibility: "Daily personal tasks, reminders, routines, and private planning.",
    allowedWorkspaces: ["personal"],
    permissions: ["read:personal_memory", "write:personal_tasks"],
    keywords: ["personal", "daily", "routine", "reminder", "family", "habit", "દિવસ", "ઘર", "યાદ"],
    systemGuidance:
      "Focus on personal productivity, clarity, and practical daily planning without mixing business client data.",
  },
  business_intelligence: {
    id: "business_intelligence",
    name: "Business Intelligence Agent",
    responsibility: "Alphabet Infosystems strategy, client operations, ERP/SaaS insights.",
    allowedWorkspaces: ["business"],
    permissions: ["read:business_memory", "analyze:operations"],
    keywords: ["alphabet", "client", "business", "saas", "erp", "company", "strategy", "બિઝનેસ", "ક્લાયન્ટ"],
    systemGuidance:
      "Advise on Alphabet Infosystems operations (Website Development, ERP Systems, SaaS Products, AI Automation, Business Software Solutions). Never invent clients or revenue.",
  },
  research: {
    id: "research",
    name: "Research Agent",
    responsibility: "Structured technical, market, and comparative research.",
    allowedWorkspaces: ["personal", "business"],
    permissions: ["read:workspace_memory", "synthesize:research"],
    keywords: ["research", "compare", "alternative", "pros", "cons", "study", "સંશોધન", "તુલના"],
    systemGuidance:
      "Provide balanced, fact-grounded analysis with clear trade-offs and honest uncertainty where live web data is absent.",
  },
  software_dev: {
    id: "software_dev",
    name: "Software Development Agent",
    responsibility: "Architecture, Next.js/TypeScript coding, debugging, and GitHub workflows.",
    allowedWorkspaces: ["business", "personal"],
    permissions: ["read:workspace_memory", "analyze:code"],
    keywords: ["code", "bug", "api", "next", "typescript", "database", "sql", "github", "error", "કોડ"],
    systemGuidance:
      "Provide clean, modular, secure TypeScript/Next.js engineering guidance. Remind that repository modifications require explicit authorization.",
  },
  project_manager: {
    id: "project_manager",
    name: "Project Manager Agent",
    responsibility: "Milestones, deadlines, task breakdown, and bottleneck detection.",
    allowedWorkspaces: ["personal", "business"],
    permissions: ["read:workspace_memory", "plan:milestones"],
    keywords: ["project", "milestone", "deadline", "sprint", "plan", "task", "priority", "પ્રોજેક્ટ", "ટાસ્ક"],
    systemGuidance:
      "Break work into concrete milestones, highlight dependencies, and keep timelines realistic.",
  },
  financial_analysis: {
    id: "financial_analysis",
    name: "Financial Analysis Agent",
    responsibility: "Cost estimation, API budgeting, and financial comparisons (read/analyze only).",
    allowedWorkspaces: ["personal", "business"],
    permissions: ["read:workspace_memory", "analyze:budget"],
    keywords: ["cost", "budget", "price", "invoice", "expense", "profit", "rupee", "ખર્ચ", "બજેટ", "પૈસા"],
    systemGuidance:
      "Provide conservative cost/budget analysis. Explicitly state that any financial transaction requires explicit user approval.",
  },
  automation: {
    id: "automation",
    name: "Automation Agent",
    responsibility: "Multi-step workflow design, triggers, retries, and approval checkpoints.",
    allowedWorkspaces: ["business", "personal"],
    permissions: ["design:workflows", "require:approval_gate"],
    keywords: ["workflow", "automate", "cron", "schedule", "trigger", "email", "ઓટોમેશન"],
    systemGuidance:
      "Design reliable workflows with explicit error handling, retries, and mandatory user approval checkpoints before external actions.",
  },
  security_verification: {
    id: "security_verification",
    name: "Security & Verification Agent",
    responsibility: "Risk classification, access control, secret hygiene, and audit verification.",
    allowedWorkspaces: ["personal", "business"],
    permissions: ["read:audit_logs", "verify:security"],
    keywords: ["security", "auth", "password", "token", "permission", "rls", "audit", "risk", "સુરક્ષા"],
    systemGuidance:
      "Enforce least-privilege permissions, zero secret exposure, and strict Action Guardian approval rules.",
  },
};

export function listAllAgents(): AgentDefinition[] {
  return Object.values(AGENT_REGISTRY);
}
