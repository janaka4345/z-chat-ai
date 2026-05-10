export function Home() {
  return (
    <div
      className="min-h-screen font-sans text-[15px] leading-normal text-[#0F1419]"
      style={{ backgroundColor: '#F4F5F7' }}
    >
      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-6 py-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] lg:gap-6 lg:px-8">
        <nav
          aria-label="History"
          className="rounded-[10px] border border-[#E2E5EA] bg-white p-4 shadow-sm"
        >
          <h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419]">
            History
          </h2>
          <p className="mt-2 text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
            Threads appear in Phase 2+
          </p>
        </nav>

        <main className="order-first flex min-h-[320px] flex-col rounded-[10px] border border-[#E2E5EA] bg-white p-6 shadow-sm lg:order-none">
          <h1 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419]">
            Canvas preview
          </h1>
          <p className="mt-3 max-w-prose text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
            Branch nodes and zoom ship later. Confirm spacing, fonts, and teal accent match the design
            contract here.
          </p>
          <p className="mt-8">
            <a
              href="#local-development"
              className="font-semibold text-[#0D9488] underline decoration-[#0D9488] underline-offset-4 outline-none ring-offset-2 hover:text-[#0F766E] focus-visible:ring-2 focus-visible:ring-[#0D9488]"
            >
              Open local setup guide
            </a>
          </p>
        </main>

        <aside
          aria-label="Transcript"
          className="rounded-[10px] border border-[#E2E5EA] bg-white p-4 shadow-sm"
        >
          <h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419]">
            Transcript
          </h2>
          <p className="mt-2 text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
            Messages render here after chat lands
          </p>
        </aside>
      </div>

      <footer
        id="local-development"
        className="mx-auto max-w-[1400px] px-6 pb-10 pt-2 text-[15px] text-[#5C6B7A] lg:px-8"
        tabIndex={-1}
      >
        <p className="font-mono text-[15px]">
          Full setup: see repository <span className="text-[#0F1419]">README.md</span> (clone root).
        </p>
      </footer>
    </div>
  )
}
