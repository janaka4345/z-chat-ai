import { CANVAS_COLLAPSE_DEPTH } from "#/features/canvas/constants.ts";

export { CANVAS_COLLAPSE_DEPTH };

export type CollapseBranchNode = {
	id: number;
	path: string;
	parent_branch_id?: number | null;
};

export type SubtreeCollapseState = {
	collapsedBranchIds: ReadonlySet<number>;
	expandedBranchIds: ReadonlySet<number>;
};

export type CollapseStateInput = SubtreeCollapseState | ReadonlySet<number>;

const EMPTY_SET: ReadonlySet<number> = new Set<number>();

export function createInitialCollapseState(): SubtreeCollapseState {
	return {
		collapsedBranchIds: new Set<number>(),
		expandedBranchIds: new Set<number>(),
	};
}

function normalizeCollapseState(
	input: CollapseStateInput,
): SubtreeCollapseState {
	if ("collapsedBranchIds" in input) {
		return input;
	}
	return {
		collapsedBranchIds: EMPTY_SET,
		expandedBranchIds: input,
	};
}

export function branchDepth(path: string): number {
	return path.split(".").filter(Boolean).length;
}

function parentPathOf(path: string): string | null {
	const lastDot = path.lastIndexOf(".");
	if (lastDot <= 0) {
		return null;
	}
	return path.slice(0, lastDot);
}

function buildTreeIndex<T extends CollapseBranchNode>(branches: readonly T[]) {
	const byId = new Map<number, T>();
	const byPath = new Map<string, T>();
	for (const branch of branches) {
		byId.set(branch.id, branch);
		byPath.set(branch.path, branch);
	}

	const parentIdByBranchId = new Map<number, number | null>();
	const childrenByParentId = new Map<number, number[]>();

	for (const branch of branches) {
		let parentId: number | null;
		if (branch.parent_branch_id !== undefined) {
			parentId = branch.parent_branch_id;
		} else {
			const parentPath = parentPathOf(branch.path);
			parentId =
				parentPath !== null ? (byPath.get(parentPath)?.id ?? null) : null;
		}
		parentIdByBranchId.set(branch.id, parentId);
		if (parentId !== null) {
			const children = childrenByParentId.get(parentId) ?? [];
			children.push(branch.id);
			childrenByParentId.set(parentId, children);
		}
	}

	return { byId, parentIdByBranchId, childrenByParentId };
}

function collectAncestorIds(
	branchId: number,
	parentIdByBranchId: ReadonlyMap<number, number | null>,
): number[] {
	const ancestors: number[] = [];
	const visited = new Set<number>([branchId]);
	let current = parentIdByBranchId.get(branchId) ?? null;

	while (current !== null && !visited.has(current)) {
		visited.add(current);
		ancestors.push(current);
		current = parentIdByBranchId.get(current) ?? null;
	}

	return ancestors;
}

export function isAncestorOf<T extends { id: number; path: string }>(
	ancestorId: number,
	branch: T,
	branches: readonly T[],
): boolean {
	const byId = new Map(branches.map((item) => [item.id, item]));
	const ancestor = byId.get(ancestorId);
	if (ancestor === undefined) {
		return false;
	}
	if (ancestor.id === branch.id) {
		return false;
	}
	return (
		branch.path === ancestor.path || branch.path.startsWith(`${ancestor.path}.`)
	);
}

export function branchHasChildren<T extends CollapseBranchNode>(
	branch: T,
	allBranches: readonly T[],
): boolean {
	const { childrenByParentId } = buildTreeIndex(allBranches);
	return (childrenByParentId.get(branch.id)?.length ?? 0) > 0;
}

function isBranchCollapsedWithIndex<T extends CollapseBranchNode>(
	branch: T,
	childrenByParentId: ReadonlyMap<number, readonly number[]>,
	state: SubtreeCollapseState,
): boolean {
	const hasChildren = (childrenByParentId.get(branch.id)?.length ?? 0) > 0;
	if (!hasChildren) {
		return false;
	}
	if (state.collapsedBranchIds.has(branch.id)) {
		return true;
	}
	if (state.expandedBranchIds.has(branch.id)) {
		return false;
	}
	return branchDepth(branch.path) === CANVAS_COLLAPSE_DEPTH;
}

export function isBranchCollapsed<T extends CollapseBranchNode>(
	branch: T,
	allBranches: readonly T[],
	collapseState: CollapseStateInput,
): boolean {
	const state = normalizeCollapseState(collapseState);
	const { childrenByParentId } = buildTreeIndex(allBranches);
	return isBranchCollapsedWithIndex(branch, childrenByParentId, state);
}

export function countCollapsedDescendants<T extends CollapseBranchNode>(
	branch: T,
	allBranches: readonly T[],
	collapseState: CollapseStateInput,
): number {
	const state = normalizeCollapseState(collapseState);
	const { childrenByParentId } = buildTreeIndex(allBranches);
	if (!isBranchCollapsedWithIndex(branch, childrenByParentId, state)) {
		return 0;
	}

	let count = 0;
	const visited = new Set<number>([branch.id]);
	const queue = [...(childrenByParentId.get(branch.id) ?? [])];

	while (queue.length > 0) {
		const childId = queue.shift();
		if (childId === undefined || visited.has(childId)) {
			continue;
		}
		visited.add(childId);
		count += 1;
		const grandChildren = childrenByParentId.get(childId);
		if (grandChildren !== undefined) {
			for (const grandChildId of grandChildren) {
				if (!visited.has(grandChildId)) {
					queue.push(grandChildId);
				}
			}
		}
	}

	return count;
}

export function toggleBranchCollapse<T extends CollapseBranchNode>(
	branchId: number,
	allBranches: readonly T[],
	state: SubtreeCollapseState,
): SubtreeCollapseState {
	const { byId, childrenByParentId } = buildTreeIndex(allBranches);
	const branch = byId.get(branchId);
	if (branch === undefined) {
		return state;
	}
	if ((childrenByParentId.get(branchId)?.length ?? 0) === 0) {
		return state;
	}

	const collapsedBranchIds = new Set(state.collapsedBranchIds);
	const expandedBranchIds = new Set(state.expandedBranchIds);

	if (isBranchCollapsedWithIndex(branch, childrenByParentId, state)) {
		collapsedBranchIds.delete(branchId);
		expandedBranchIds.add(branchId);
	} else {
		expandedBranchIds.delete(branchId);
		collapsedBranchIds.add(branchId);
	}

	return { collapsedBranchIds, expandedBranchIds };
}

export function ensureBranchExpanded(
	branchId: number,
	state: SubtreeCollapseState,
): SubtreeCollapseState {
	if (
		!state.collapsedBranchIds.has(branchId) &&
		state.expandedBranchIds.has(branchId)
	) {
		return state;
	}
	const collapsedBranchIds = new Set(state.collapsedBranchIds);
	const expandedBranchIds = new Set(state.expandedBranchIds);
	collapsedBranchIds.delete(branchId);
	expandedBranchIds.add(branchId);
	return { collapsedBranchIds, expandedBranchIds };
}

export function ensureBranchAncestorsExpanded<T extends CollapseBranchNode>(
	branchId: number,
	allBranches: readonly T[],
	state: SubtreeCollapseState,
): SubtreeCollapseState {
	const { byId, parentIdByBranchId, childrenByParentId } =
		buildTreeIndex(allBranches);
	const ancestorIds = collectAncestorIds(branchId, parentIdByBranchId);
	if (ancestorIds.length === 0) {
		return state;
	}

	let changed = false;
	const collapsedBranchIds = new Set(state.collapsedBranchIds);
	const expandedBranchIds = new Set(state.expandedBranchIds);

	for (const ancestorId of ancestorIds) {
		const ancestor = byId.get(ancestorId);
		if (ancestor === undefined) {
			continue;
		}
		if (isBranchCollapsedWithIndex(ancestor, childrenByParentId, state)) {
			collapsedBranchIds.delete(ancestorId);
			expandedBranchIds.add(ancestorId);
			changed = true;
		}
	}

	return changed ? { collapsedBranchIds, expandedBranchIds } : state;
}

export function filterBranchesForCollapse<T extends CollapseBranchNode>(
	branches: readonly T[],
	collapseState: CollapseStateInput,
): T[] {
	const state = normalizeCollapseState(collapseState);
	const { parentIdByBranchId, childrenByParentId } = buildTreeIndex(branches);

	const collapsedIds = new Set<number>();
	for (const branch of branches) {
		if (isBranchCollapsedWithIndex(branch, childrenByParentId, state)) {
			collapsedIds.add(branch.id);
		}
	}

	return branches.filter((branch) => {
		const ancestors = collectAncestorIds(branch.id, parentIdByBranchId);
		if (ancestors.some((ancestorId) => collapsedIds.has(ancestorId))) {
			return false;
		}
		return true;
	});
}

export function branchHasCollapsedDescendants<
	T extends {
		id: number;
		path: string;
		parent_branch_id: number | null;
	},
>(
	branch: T,
	allBranches: readonly T[],
	collapseState: CollapseStateInput,
): boolean {
	return isBranchCollapsed(branch, allBranches, collapseState);
}
