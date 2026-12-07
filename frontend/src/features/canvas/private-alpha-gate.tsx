/** Full-page gate when FF_PRIVATE_ALPHA is off (D-20). No canvas shell or API fetches. */
export function PrivateAlphaGate() {
	return (
		<div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F7] px-6 font-sans text-[15px] text-[#0F1419] dark:bg-[#12151A] dark:text-[#E8EAEF]">
			<div className="max-w-md text-center">
				<h1 className="font-serif text-[2rem] font-semibold leading-[1.2] text-[#0F1419] dark:text-[#E8EAEF]">
					Private alpha not enabled
				</h1>
				<p className="mt-4 text-[15px] leading-[1.5] text-[#5C6B7A] dark:text-[#94A3B8]">
					This deployment has not enabled private alpha access yet.
				</p>
				<p className="mt-6 font-mono text-sm leading-[1.5] text-[#5C6B7A] dark:text-[#94A3B8]">
					Operators: set{" "}
					<code className="rounded-md border border-[#E2E5EA] bg-white px-2 py-1 text-[#0F1419] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#E8EAEF]">
						FF_PRIVATE_ALPHA=1
					</code>{" "}
					on the backend and restart.
				</p>
			</div>
		</div>
	);
}
