import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CanvasHome } from "#/features/canvas/canvas-home.tsx";
import { ApiClientError } from "#/lib/api-client.ts";

vi.mock("#/features/canvas/app-shell.tsx", () => ({
	AppShell: () => <div data-testid="app-shell">App shell</div>,
}));

vi.mock("#/lib/api-client.ts", async (importOriginal) => {
	const actual = await importOriginal<typeof import("#/lib/api-client.ts")>();
	return {
		...actual,
		listThreads: vi.fn(),
	};
});

const { listThreads } = await import("#/lib/api-client.ts");

function renderCanvasHome() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});

	return render(
		<QueryClientProvider client={queryClient}>
			<CanvasHome />
		</QueryClientProvider>,
	);
}

describe("PrivateAlphaGate bootstrap", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("renders gate page on 404 from thread list and not AppShell", async () => {
		vi.mocked(listThreads).mockRejectedValue(
			new ApiClientError("Not found", 404, {
				code: "NOT_FOUND",
				message: "Not found",
			}),
		);

		renderCanvasHome();

		expect(
			await screen.findByRole("heading", {
				name: /private alpha not enabled/i,
			}),
		).toBeTruthy();
		expect(screen.getByText(/FF_PRIVATE_ALPHA=1/)).toBeTruthy();
		expect(screen.queryByTestId("app-shell")).toBeNull();
	});

	it("renders AppShell when thread list succeeds", async () => {
		vi.mocked(listThreads).mockResolvedValue([]);

		renderCanvasHome();

		await waitFor(() => {
			expect(screen.getByTestId("app-shell")).toBeTruthy();
		});
		expect(
			screen.queryByRole("heading", { name: /private alpha not enabled/i }),
		).toBeNull();
	});
});
