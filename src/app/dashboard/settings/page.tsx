import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
import { auth } from "@/auth";

async function SettingsContent() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
          <Settings className="h-3.5 w-3.5" /> System Settings
        </span>
        <h1 className="text-2xl font-semibold tracking-tight mt-1">
          Account &amp; Preferences
        </h1>
      </div>

      <div className="bg-white border border-neutral-200/80 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <span className="text-xs text-neutral-500">Owner Name</span>
          <span className="text-sm font-medium">{session.user.name ?? "—"}</span>
        </div>
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <span className="text-xs text-neutral-500">Email</span>
          <span className="text-sm font-medium">{session.user.email}</span>
        </div>
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <span className="text-xs text-neutral-500">Role</span>
          <span className="text-sm font-medium uppercase">{session.user.role}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-neutral-500">Supported Languages</span>
          <span className="text-sm font-medium">Gujarati • Hindi • English</span>
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 text-sm text-neutral-500 shadow-sm">
          Loading settings...
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
