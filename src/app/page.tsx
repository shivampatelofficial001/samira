import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#FBFBFD] text-neutral-900 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white border border-neutral-200/80 rounded-2xl p-7 shadow-sm text-center space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-600">
          Samira OS • v0.3
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            Personal &amp; Business AI Operating System
          </h1>
          <p className="text-sm text-neutral-500 leading-relaxed">
            Unified command center for Shivam Patel &amp; Alphabet Infosystems.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Link
            href="/dashboard"
            className="flex-1 rounded-lg bg-neutral-900 text-white py-2.5 px-4 text-sm font-medium hover:bg-neutral-800 transition"
          >
            Open Command Center
          </Link>
          <Link
            href="/login"
            className="flex-1 rounded-lg border border-neutral-300 bg-white text-neutral-800 py-2.5 px-4 text-sm font-medium hover:bg-neutral-50 transition"
          >
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
