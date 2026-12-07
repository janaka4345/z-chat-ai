import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { CanvasHome } from "#/features/canvas/canvas-home.tsx";

export const canvasSearchSchema = z.object({
	thread: z.string().uuid().optional(),
	branch: z.coerce.number().optional(),
});

export const Route = createFileRoute("/canvas")({
	validateSearch: canvasSearchSchema,
	component: CanvasHome,
});
