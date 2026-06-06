/** Implementation spec: ./SPEC.md — canvas chat nodes prototype for /ui-new */
import { Link } from "@tanstack/react-router";

export function NewUiPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#F4F5F7] px-6 py-12 text-[#0F1419]">
      <div className="max-w-md rounded-[14px] border border-[#E2E5EA] bg-white p-8 text-center shadow-sm">
        <p className="font-mono text-xs uppercase tracking-wide text-[#5C6B7A]">
          Dummy route
        </p>
        <h1 className="mt-2 font-serif text-2xl font-semibold">UI New</h1>
        <p className="mt-3 text-sm text-[#5C6B7A]">
          Placeholder page for upcoming UI work.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-[6px] bg-[#0D9488] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F766E]"
        >
          Back to canvas
        </Link>
      </div>
    </main>
  );
}
