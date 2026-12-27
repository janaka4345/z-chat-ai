import { describe, expect, it } from "vitest";

import { buildChatFlowElements } from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import {
	createInitialCollapseState,
	filterBranchesForCollapse,
	toggleBranchCollapse,
} from "#/features/canvas/lib/depth-collapse.ts";
import type { BranchSummary } from "#/lib/api-client.ts";

const TIERS = [
	{ count: 30, maxLayoutMs: 150, maxToggleMs: 75 },
	{ count: 100, maxLayoutMs: 300, maxToggleMs: 150 },
	{ count: 300, maxLayoutMs: 750, maxToggleMs: 350 },
] as const;

/**
 * Deterministically generate a realistic branching tree (fan-out 2–3, depth 1–6)
 * for 30 / 100 / 300 branch performance regression benchmarks.
 */
function buildRealisticBranchTree(totalCount: number): BranchSummary[] {
	const threadId = "00000000-0000-4000-8000-000000000300";
	const branches: BranchSummary[] = [
		{
			id: 1,
			thread_id: threadId,
			parent_branch_id: null,
			path: "root",
			created_at: "2026-01-01T00:00:00.000Z",
			is_streaming: false,
			stream_started_at: null,
			fork_source_message_id: null,
		},
	];

	const queue: { id: number; path: string; depth: number }[] = [
		{ id: 1, path: "root", depth: 1 },
	];
	let nextId = 2;

	while (branches.length < totalCount && queue.length > 0) {
		const parent = queue.shift();
		if (parent === undefined) {
			break;
		}
		const fanOut = parent.depth < 3 ? 3 : 2;
		for (let c = 1; c <= fanOut && branches.length < totalCount; c += 1) {
			const id = nextId++;
			const path = `${parent.path}.c${c}`;
			branches.push({
				id,
				thread_id: threadId,
				parent_branch_id: parent.id,
				path,
				created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, id)).toISOString(),
				is_streaming: false,
				stream_started_at: null,
				fork_source_message_id: `msg-${parent.id}-${c}`,
			});
			if (parent.depth < 7) {
				queue.push({ id, path, depth: parent.depth + 1 });
			}
		}
	}

	return branches;
}

describe("30 / 100 / 300 branch synthetic load harness", () => {
	for (const tier of TIERS) {
		it(`layouts and depth-collapses ${tier.count} branches within latency budgets`, () => {
			const allBranches = buildRealisticBranchTree(tier.count);
			expect(allBranches).toHaveLength(tier.count);

			const initial = createInitialCollapseState();

			const t0 = performance.now();
			const visible = filterBranchesForCollapse(allBranches, initial);
			const { nodes, edges } = buildChatFlowElements(visible, {
				allBranches,
				collapseState: initial,
			});
			const layoutMs = performance.now() - t0;

			expect(visible.length).toBeGreaterThan(0);
			expect(visible.length).toBeLessThan(tier.count);
			expect(nodes).toHaveLength(visible.length);
			expect(edges.length).toBe(Math.max(0, visible.length - 1));
			expect(layoutMs).toBeLessThan(tier.maxLayoutMs);

			// Exercise single-level expand + re-collapse on a depth-3 branch
			const depth3WithChildren = visible.find(
				(b) => b.path.split(".").length === 3,
			);
			expect(depth3WithChildren).toBeDefined();
			if (depth3WithChildren === undefined) {
				return;
			}

			const t1 = performance.now();
			const expanded = toggleBranchCollapse(
				depth3WithChildren.id,
				allBranches,
				initial,
			);
			const visibleExpanded = filterBranchesForCollapse(allBranches, expanded);
			const recollapsed = toggleBranchCollapse(
				depth3WithChildren.id,
				allBranches,
				expanded,
			);
			const visibleRecollapsed = filterBranchesForCollapse(
				allBranches,
				recollapsed,
			);
			const toggleMs = performance.now() - t1;

			expect(visibleExpanded.length).toBeGreaterThan(visible.length);
			expect(visibleRecollapsed.length).toBe(visible.length);
			expect(toggleMs).toBeLessThan(tier.maxToggleMs);
		});
	}
});
