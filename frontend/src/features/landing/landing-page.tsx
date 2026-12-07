import { LandingHeader } from "#/features/landing/landing-header.tsx";
import { LandingHero } from "#/features/landing/landing-hero.tsx";
import {
	LandingCapabilitiesSection,
	LandingFooterSection,
	LandingProblemSection,
} from "#/features/landing/landing-sections.tsx";
import { LandingWorkflowSection } from "#/features/landing/landing-workflow.tsx";

export function LandingPage() {
	return (
		<div
			id="top"
			className="min-h-dvh bg-[#F4F5F7] font-sans text-[#0F1419] antialiased dark:bg-[#12151A] dark:text-[#E8EAEF]"
		>
			<LandingHeader />
			<main>
				<LandingHero />
				<LandingProblemSection />
				<LandingWorkflowSection />
				<LandingCapabilitiesSection />
			</main>
			<LandingFooterSection />
		</div>
	);
}
