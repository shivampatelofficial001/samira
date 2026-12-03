import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export type AuditStatus = "success" | "denied" | "error";

interface AuditLogInput {
  userId?: string | null;
  workspaceType?: "personal" | "business" | null;
  action: string;
  resource?: string | null;
  status: AuditStatus;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: input.userId ?? null,
      workspaceType: input.workspaceType ?? null,
      action: input.action,
      resource: input.resource ?? null,
      status: input.status,
      metadata: input.metadata ?? {},
      ipAddress: input.ipAddress ?? null,
    });
  } catch (error) {
    console.error("[AuditLog] Failed to record audit entry:", error);
  }
}
