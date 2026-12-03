import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { CanvasHome } from "#/features/canvas/canvas-home.tsx";

const homeSearchSchema = z.object({
	thread: z.string().uuid().optional(),
	branch: z.coerce.number().optional(),
});

export const Route = createFileRoute("/")({
	validateSearch: homeSearchSchema,
	component: CanvasHome,
});
