import { createFileRoute } from "@tanstack/react-router";

import { NewUiPage } from "#/features/new-ui/new-ui-page.tsx";

export const Route = createFileRoute("/ui-new")({
  component: NewUiPage,
});
