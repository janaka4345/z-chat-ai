import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { NewUiPage } from "#/features/new-ui/new-ui-page.tsx";

const newUiSearchSchema = z.object({
  branch: z.coerce.number().optional(),
});

export const Route = createFileRoute("/ui-new")({
  validateSearch: newUiSearchSchema,
  component: NewUiPage,
});
