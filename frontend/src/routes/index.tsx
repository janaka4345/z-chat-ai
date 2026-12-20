import { createFileRoute, redirect } from "@tanstack/react-router";

import { RouteErrorBoundary } from "#/components/route-error-boundary.tsx";
import { LandingPage } from "#/features/landing/landing-page.tsx";
import { canvasSearchSchema } from "#/routes/canvas.tsx";

export const Route = createFileRoute("/")({
	validateSearch: canvasSearchSchema,
	beforeLoad: ({ search }) => {
		if (search.thread !== undefined || search.branch !== undefined) {
			throw redirect({
				to: "/canvas",
				search: {
					...(search.thread !== undefined ? { thread: search.thread } : {}),
					...(search.branch !== undefined ? { branch: search.branch } : {}),
				},
			});
		}
	},
	component: LandingPage,
	errorComponent: RouteErrorBoundary,
});
