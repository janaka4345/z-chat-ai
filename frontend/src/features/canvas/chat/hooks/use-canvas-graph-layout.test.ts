import { renderHook } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { useCanvasGraphLayout } from "#/features/canvas/chat/hooks/use-canvas-graph-layout.ts";
import {
	createInitialCollapseState,
	type SubtreeCollapseState,
	toggleBranchCollapse,
} from "#/features/canvas/lib/depth-collapse.ts";
import type { BranchSummary } from "#/lib/api-client.ts";

beforeAll(() => {
	Object.defineProperty(window, "matchMedia", {
		writable: true,
		value: vi.fn().mockImplementation((query: string) => ({
			matches: false,
			media: query,
			onchange: null,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn(),
		})),
	});
});

const branches: BranchSummary[] = [
	{
		id: 1,
		thread_id: "10",
		parent_branch_id: null,
		fork_source_message_id: null,
		path: "0",
		is_streaming: false,
		stream_started_at: null,
		created_at: "2026-01-01T00:00:00Z",
	},
	{
		id: 2,
		thread_id: "10",
		parent_branch_id: 1,
		fork_source_message_id: "m1",
		path: "0.1",
		is_streaming: false,
		stream_started_at: null,
		created_at: "2026-01-01T00:01:00Z",
	},
	{
		id: 3,
		thread_id: "10",
		parent_branch_id: 2,
		fork_source_message_id: "m2",
		path: "0.1.2",
		is_streaming: false,
		stream_started_at: null,
		created_at: "2026-01-01T00:02:00Z",
	},
	{
		id: 4,
		thread_id: "10",
		parent_branch_id: 3,
		fork_source_message_id: "m3",
		path: "0.1.2.3",
		is_streaming: false,
		stream_started_at: null,
		created_at: "2026-01-01T00:03:00Z",
	},
];

describe("useCanvasGraphLayout", () => {
	it("filters collapsed depth-2 branches and lays out visible nodes", () => {
		const initial = createInitialCollapseState();
		const { result, rerender } = renderHook(
			({ collapseState }: { collapseState: SubtreeCollapseState }) =>
				useCanvasGraphLayout(branches, 1, collapseState),
			{ initialProps: { collapseState: initial } },
		);

		expect(result.current.nodes.map((n) => n.id)).toEqual(["1", "2", "3"]);
		expect(result.current.edges).toHaveLength(2);

		rerender({ collapseState: toggleBranchCollapse(3, branches, initial) });

		expect(result.current.nodes.map((n) => n.id)).toEqual(["1", "2", "3", "4"]);
		expect(result.current.edges).toHaveLength(3);
	});

	it("exposes two-way collapse metadata and fallback positions for collapsed descendants", () => {
		const initial = createInitialCollapseState();
		const { result, rerender } = renderHook(
			({ collapseState }: { collapseState: SubtreeCollapseState }) =>
				useCanvasGraphLayout(branches, 1, collapseState),
			{ initialProps: { collapseState: initial } },
		);

		// Initially branch 3 (depth 3) is auto-collapsed with 1 hidden descendant (4)
		const node3Initial = result.current.nodes.find((n) => n.id === "3");
		expect(node3Initial?.data.hasChildren).toBe(true);
		expect(node3Initial?.data.hasCollapsedChildren).toBe(true);
		expect(node3Initial?.data.collapsedDescendantCount).toBe(1);

		// Collapsed branch 4 still has a fallback position for drag translation
		expect(result.current.allBranchFallbackPositions.get(4)).toBeDefined();

		// Collapsing branch 1 hides 2, 3, and 4 (count = 3)
		const collapsedRoot = toggleBranchCollapse(1, branches, initial);
		rerender({ collapseState: collapsedRoot });

		expect(result.current.nodes.map((n) => n.id)).toEqual(["1"]);
		expect(result.current.edges).toHaveLength(0);
		expect(result.current.nodes[0]?.data).toMatchObject({
			hasChildren: true,
			hasCollapsedChildren: true,
			collapsedDescendantCount: 3,
		});
		expect(result.current.allBranchFallbackPositions.get(2)).toBeDefined();
		expect(result.current.allBranchFallbackPositions.get(3)).toBeDefined();
		expect(result.current.allBranchFallbackPositions.get(4)).toBeDefined();
	});
});
