import type { BranchSummary } from "#/lib/api-client.ts";

export type BreadcrumbSegment = {
	id: number;
	label: string;
	path: string;
};

export function formatThreadTitle(title?: string | null): string {
	const trimmed = title?.trim();
	return trimmed && trimmed.length > 0 ? trimmed : "New thread";
}

export function formatBranchTitle(
	path: string,
	title?: string | null,
): string {
	const trimmed = title?.trim();
	if (trimmed && trimmed.length > 0) {
		return trimmed;
	}
	return path === "root" ? "New thread" : "New branch";
}

export function formatBranchPathSubheader(path: string): string {
	return `(${path})`;
}

/** Root → active ancestry chain for breadcrumbs (D-08). */
export function buildBreadcrumbPath(
	branches: readonly BranchSummary[],
	activeId: number | undefined,
): BreadcrumbSegment[] {
	if (activeId === undefined) {
		return [];
	}

	const byId = new Map(branches.map((branch) => [branch.id, branch]));
	const chain: BranchSummary[] = [];
	let currentId: number | undefined = activeId;

	while (currentId !== undefined) {
		const branch = byId.get(currentId);
		if (branch === undefined) {
			break;
		}
		chain.push(branch);
		currentId = branch.parent_branch_id ?? undefined;
	}

	chain.reverse();

	return chain.map((branch) => ({
		id: branch.id,
		label: formatBranchTitle(branch.path, branch.title),
		path: branch.path,
	}));
}
