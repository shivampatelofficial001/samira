import { Suspense } from "react";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { Cpu, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/db";
import { agentExecutions } from "@/db/schema";
import { listAllAgents } from "@/lib/agents/registry";

async function AgentsContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const agents = listAllAgents();
  const executions = await db
    .select()
    .from(agentExecutions)
    .where(eq(agentExecutions.userId, session.user.id))
    .orderBy(desc(agentExecutions.createdAt))
    .limit(15);

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
          <Cpu className="h-3.5 w-3.5" /> Multi-Agent Orchestrator
        </span>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-950 mt-0.5">
          Samira Agent Mesh
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          8 specialized agents with least-privilege permissions and workspace
          isolation.
        </p>
      </div>

      <section className="grid gap-3.5 sm:grid-cols-2">
        {agents.map((agent) => (
          <div
            key={agent.id}
            className="bg-white rounded-2xl p-4 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-neutral-950">
                {agent.name}
              </h2>
              <div className="flex gap-1">
                {agent.allowedWorkspaces.map((ws) => (
                  <span
                    key={ws}
                    className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium uppercase text-neutral-700"
                  >
                    {ws}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-xs text-neutral-500 mt-1.5 leading-relaxed">
              {agent.responsibility}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {agent.permissions.map((perm) => (
                <span
                  key={perm}
                  className="rounded-md bg-emerald-50/70 border border-emerald-200/60 px-2 py-0.5 text-[10px] font-mono text-emerald-700"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="bg-white rounded-2xl p-5 ring-1 ring-black/[0.05] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold">Recent Agent Executions</h2>
        </div>

        {executions.length === 0 ? (
          <p className="text-xs text-neutral-500">
            No agent executions yet. Send a message in Samira Chat to trigger
            the orchestrator.
          </p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {executions.map((ex) => (
              <div
                key={ex.id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-neutral-900 truncate">
                    {ex.agentName}
                  </p>
                  <p className="text-[11px] font-mono text-neutral-400 truncate">
                    {ex.workspaceType} • {ex.intent}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-mono text-neutral-400 tabular-nums">
                    {ex.durationMs}ms
                  </span>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                    {ex.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function AgentsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl bg-white p-6 text-sm text-neutral-500 ring-1 ring-black/[0.05]">
          Loading agent mesh...
        </div>
      }
    >
      <AgentsContent />
    </Suspense>
  );
}
