import { describe, expect, it } from "vitest";

import {
	branchDepth,
	branchHasChildren,
	CANVAS_COLLAPSE_DEPTH,
	countCollapsedDescendants,
	createInitialCollapseState,
	ensureBranchAncestorsExpanded,
	ensureBranchExpanded,
	filterBranchesForCollapse,
	isBranchCollapsed,
	toggleBranchCollapse,
} from "#/features/canvas/lib/depth-collapse.ts";
import { buildSyntheticBranchTree } from "#/features/canvas/test-fixtures.ts";

describe("branchDepth", () => {
	it("counts dot-separated path segments", () => {
		expect(branchDepth("1")).toBe(1);
		expect(branchDepth("1.2.3")).toBe(3);
		expect(branchDepth("root.child1.child2")).toBe(3);
	});
});

describe("filterBranchesForCollapse", () => {
	it("excludes branches deeper than CANVAS_COLLAPSE_DEPTH by default", () => {
		const branches = [
			{ id: 1, path: "1" },
			{ id: 2, path: "1.1" },
			{ id: 3, path: "1.1.1" },
			{ id: 4, path: "1.1.1.1" },
		];

		const visible = filterBranchesForCollapse(
			branches,
			createInitialCollapseState(),
		);

		expect(CANVAS_COLLAPSE_DEPTH).toBe(3);
		expect(visible.map((branch) => branch.id)).toEqual([1, 2, 3]);
	});

	it("includes deep branches when an ancestor is expanded", () => {
		const branches = [
			{ id: 1, path: "1" },
			{ id: 2, path: "1.1" },
			{ id: 3, path: "1.1.1" },
			{ id: 4, path: "1.1.1.1" },
		];

		const expandedState = ensureBranchExpanded(3, createInitialCollapseState());
		const visible = filterBranchesForCollapse(branches, expandedState);

		expect(visible.map((branch) => branch.id)).toEqual([1, 2, 3, 4]);
	});

	it("handles synthetic 120-node fixture without throwing", () => {
		const branches = buildSyntheticBranchTree(120);
		const visible = filterBranchesForCollapse(
			branches,
			createInitialCollapseState(),
		);

		expect(branches).toHaveLength(120);
		expect(visible.length).toBeGreaterThan(0);
		expect(visible.length).toBeLessThan(120);
	});
});

describe("two-way subtree collapse state", () => {
	const tree = [
		{ id: 1, path: "root", parent_branch_id: null },
		{ id: 2, path: "root.a", parent_branch_id: 1 },
		{ id: 3, path: "root.b", parent_branch_id: 1 },
		{ id: 4, path: "root.a.1", parent_branch_id: 2 },
		{ id: 5, path: "root.a.1.1", parent_branch_id: 4 },
		{ id: 6, path: "root.a.1.1.1", parent_branch_id: 5 },
	];

	it("auto-collapses branches past depth 3 initially and counts hidden descendants", () => {
		const initial = createInitialCollapseState();

		expect(filterBranchesForCollapse(tree, initial).map((b) => b.id)).toEqual([
			1, 2, 3, 4,
		]);
		expect(branchHasChildren(tree[0]!, tree)).toBe(true);
		expect(branchHasChildren(tree[2]!, tree)).toBe(false);
		expect(isBranchCollapsed(tree[0]!, tree, initial)).toBe(false);
		expect(isBranchCollapsed(tree[3]!, tree, initial)).toBe(true);
		expect(countCollapsedDescendants(tree[3]!, tree, initial)).toBe(2);
		expect(countCollapsedDescendants(tree[0]!, tree, initial)).toBe(0);
	});

	it("supports two-way toggle on shallow branches and hides entire descendant subtree", () => {
		const initial = createInitialCollapseState();

		// Collapse depth-2 branch 2 -> hides 4, 5, 6 (3 descendants)
		const collapsed2 = toggleBranchCollapse(2, tree, initial);
		expect(isBranchCollapsed(tree[1]!, tree, collapsed2)).toBe(true);
		expect(countCollapsedDescendants(tree[1]!, tree, collapsed2)).toBe(3);
		expect(
			filterBranchesForCollapse(tree, collapsed2).map((b) => b.id),
		).toEqual([1, 2, 3]);

		// Expand branch 2 back -> restores 4 (while 4 stays depth-3 auto-collapsed)
		const expanded2 = toggleBranchCollapse(2, tree, collapsed2);
		expect(isBranchCollapsed(tree[1]!, tree, expanded2)).toBe(false);
		expect(countCollapsedDescendants(tree[1]!, tree, expanded2)).toBe(0);
		expect(filterBranchesForCollapse(tree, expanded2).map((b) => b.id)).toEqual(
			[1, 2, 3, 4],
		);
	});

	it("supports single-level expansion (depth + 1) and two-way toggle on depth-3+ branches", () => {
		const initial = createInitialCollapseState();

		// Expand depth-3 branch 4 -> reveals ONLY direct child 5 (depth 4); 5 stays collapsed hiding 6
		const expanded4 = toggleBranchCollapse(4, tree, initial);
		expect(isBranchCollapsed(tree[3]!, tree, expanded4)).toBe(false);
		expect(isBranchCollapsed(tree[4]!, tree, expanded4)).toBe(true);
		expect(countCollapsedDescendants(tree[4]!, tree, expanded4)).toBe(1);
		expect(filterBranchesForCollapse(tree, expanded4).map((b) => b.id)).toEqual(
			[1, 2, 3, 4, 5],
		);

		// Expand depth-4 branch 5 -> now reveals 6
		const expanded5 = toggleBranchCollapse(5, tree, expanded4);
		expect(isBranchCollapsed(tree[4]!, tree, expanded5)).toBe(false);
		expect(filterBranchesForCollapse(tree, expanded5).map((b) => b.id)).toEqual(
			[1, 2, 3, 4, 5, 6],
		);

		// Re-collapse branch 4 -> hides 5 and 6 again
		const recollapsed4 = toggleBranchCollapse(4, tree, expanded5);
		expect(isBranchCollapsed(tree[3]!, tree, recollapsed4)).toBe(true);
		expect(countCollapsedDescendants(tree[3]!, tree, recollapsed4)).toBe(2);
		expect(
			filterBranchesForCollapse(tree, recollapsed4).map((b) => b.id),
		).toEqual([1, 2, 3, 4]);
	});

	it("ensures a collapsed branch or all ancestors of a target branch are expanded", () => {
		const collapsedRoot = toggleBranchCollapse(
			1,
			tree,
			createInitialCollapseState(),
		);
		expect(
			filterBranchesForCollapse(tree, collapsedRoot).map((b) => b.id),
		).toEqual([1]);

		const afterEnsure1 = ensureBranchExpanded(1, collapsedRoot);
		expect(
			filterBranchesForCollapse(tree, afterEnsure1).map((b) => b.id),
		).toEqual([1, 2, 3, 4]);

		const afterEnsureAncestors6 = ensureBranchAncestorsExpanded(
			6,
			tree,
			collapsedRoot,
		);
		expect(
			filterBranchesForCollapse(tree, afterEnsureAncestors6).map((b) => b.id),
		).toEqual([1, 2, 3, 4, 5, 6]);
	});
});
