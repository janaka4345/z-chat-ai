import { QueryClient } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { routeTree } from "#/routeTree.gen.ts";

vi.mock("#/features/canvas/canvas-home.tsx", () => ({
	CanvasHome: () => <div data-testid="canvas-home-mock">Canvas Workspace</div>,
}));

vi.mock("@tanstack/react-devtools", () => ({
	TanStackDevtools: () => null,
}));

function renderAtPath(initialEntry: string) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	const history = createMemoryHistory({
		initialEntries: [initialEntry],
	});
	const router = createRouter({
		routeTree,
		history,
		context: { queryClient },
	});

	return {
		router,
		...render(<RouterProvider router={router} />),
	};
}

describe("Landing and Canvas route split", () => {
	beforeEach(() => {
		document.documentElement.classList.remove("dark", "light");
		window.localStorage.clear();
		window.matchMedia = vi.fn().mockImplementation((query: string) => ({
			matches: false,
			media: query,
			onchange: null,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			addListener: vi.fn(),
			removeListener: vi.fn(),
			dispatchEvent: vi.fn(),
		})) as typeof window.matchMedia;
	});

	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
	});

	it("renders the landing page at / when no thread or branch search params are present", async () => {
		renderAtPath("/");

		expect(
			await screen.findByRole("heading", { name: /z chat ai/i }),
		).toBeTruthy();
		expect(screen.queryByTestId("canvas-home-mock")).toBeNull();
	});

	it("redirects /?thread=...&branch=... to /canvas with search params preserved", async () => {
		const threadId = "550e8400-e29b-41d4-a716-446655440000";
		const { router } = renderAtPath(`/?thread=${threadId}&branch=2`);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/canvas");
			expect(router.state.location.search).toEqual({
				thread: threadId,
				branch: 2,
			});
		});

		expect(await screen.findByTestId("canvas-home-mock")).toBeTruthy();
	});

	it("renders CanvasHome directly at /canvas", async () => {
		renderAtPath("/canvas");

		expect(await screen.findByTestId("canvas-home-mock")).toBeTruthy();
	});

	it("toggles between light and dark themes from the header control", async () => {
		renderAtPath("/");

		const toggleButton = await screen.findByRole("button", {
			name: /switch to dark mode/i,
		});
		expect(document.documentElement.classList.contains("dark")).toBe(false);

		fireEvent.click(toggleButton);

		await waitFor(() => {
			expect(document.documentElement.classList.contains("dark")).toBe(true);
		});

		const lightButton = screen.getByRole("button", {
			name: /switch to light mode/i,
		});
		fireEvent.click(lightButton);

		await waitFor(() => {
			expect(document.documentElement.classList.contains("dark")).toBe(false);
		});
	});

	it("renders all six landing sections, Open Canvas links to /canvas, and workflow video fallback", async () => {
		const { container } = renderAtPath("/");

		// Top navigation anchors & Open Canvas links
		const nav = await screen.findByRole("navigation", {
			name: /landing sections/i,
		});
		expect(
			within(nav)
				.getByRole("link", { name: /why branching/i })
				.getAttribute("href"),
		).toBe("#why-branching");
		expect(
			within(nav)
				.getByRole("link", { name: /^workflow$/i })
				.getAttribute("href"),
		).toBe("#workflow");
		expect(
			within(nav)
				.getByRole("link", { name: /capabilities/i })
				.getAttribute("href"),
		).toBe("#capabilities");

		const openCanvasLinks = screen.getAllByRole("link", {
			name: /open canvas/i,
		});
		expect(openCanvasLinks.length).toBeGreaterThanOrEqual(3);
		for (const link of openCanvasLinks) {
			expect(link.getAttribute("href")).toBe("/canvas");
		}

		// Hero secondary link & interactive mini-canvas
		expect(
			screen
				.getByRole("link", { name: /see how it works/i })
				.getAttribute("href"),
		).toBe("#workflow");

		const miniCanvas = screen.getByRole("region", {
			name: /interactive branching canvas preview/i,
		});
		expect(miniCanvas).toBeTruthy();

		// Fork spawns Transit?, Merge back appends merge block to Main, Collapse/Expand toggles child, Reset restores
		fireEvent.click(
			within(miniCanvas).getByRole("button", { name: /^fork$/i }),
		);
		expect(
			within(miniCanvas).getByText(/subway or uber from jfk/i),
		).toBeTruthy();
		expect(within(miniCanvas).getByText(/2 branches · 0 merged/i)).toBeTruthy();

		fireEvent.click(
			within(miniCanvas).getByRole("button", { name: /merge back/i }),
		);
		expect(within(miniCanvas).getByText(/2 branches · 1 merged/i)).toBeTruthy();
		expect(
			within(miniCanvas).getByText(/merged from branch · transit\?/i),
		).toBeTruthy();

		fireEvent.click(
			within(miniCanvas).getByRole("button", { name: /collapse/i }),
		);
		expect(
			within(miniCanvas).getByText(/1 branch collapsed/i),
		).toBeTruthy();

		fireEvent.click(
			within(miniCanvas).getByRole("button", { name: /^expand \(/i }),
		);
		expect(
			within(miniCanvas).getByText(/subway or uber from jfk/i),
		).toBeTruthy();

		fireEvent.click(
			within(miniCanvas).getByRole("button", {
				name: /reset interactive preview/i,
			}),
		);
		expect(within(miniCanvas).getByText(/1 branch · 0 merged/i)).toBeTruthy();

		// Problem section: 3 simple cards
		expect(screen.getByText(/messy threads/i)).toBeTruthy();
		expect(screen.getByText(/lost context/i)).toBeTruthy();
		expect(screen.getByText(/endless scrolling/i)).toBeTruthy();

		// Workflow section: video pointing to /demo-workflow.mp4 + poster while loading + error fallback + 3 steps
		const video = container.querySelector("video");
		expect(video).toBeTruthy();
		const source = video?.querySelector("source");
		expect(source?.getAttribute("src")).toBe("/demo-workflow.mp4");

		// Poster placeholder is visible immediately while video is loading/missing
		expect(screen.getByText(/walkthrough recording/i)).toBeTruthy();

		// Hides poster once video data loads, and restores it if source errors
		if (video && source) {
			fireEvent.loadedData(video);
			expect(screen.queryByText(/walkthrough recording/i)).toBeNull();
			fireEvent.error(source);
		}
		expect(screen.getByText(/walkthrough recording/i)).toBeTruthy();

		expect(
			screen.getByRole("heading", { name: /how a trip-planning chat unfolds/i }),
		).toBeTruthy();
		expect(
			screen.getByRole("heading", { name: /start on main/i }),
		).toBeTruthy();
		expect(
			screen.getByRole("heading", { name: /fork a side question/i }),
		).toBeTruthy();
		expect(
			screen.getByRole("heading", { name: /merge the answer back/i }),
		).toBeTruthy();

		// Core capabilities: 5 cards
		expect(screen.getByText(/branch from any reply/i)).toBeTruthy();
		expect(screen.getByText(/run branches side by side/i)).toBeTruthy();
		expect(screen.getByText(/hide finished branches/i)).toBeTruthy();
		expect(screen.getByText(/minimap & breadcrumbs/i)).toBeTruthy();
		expect(screen.getByText(/merge takeaways back/i)).toBeTruthy();

		// Footer
		expect(screen.getByRole("contentinfo")).toBeTruthy();
	});
});
