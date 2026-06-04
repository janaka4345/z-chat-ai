import { CANVAS_COLLAPSE_DEPTH } from '#/features/canvas/constants.ts'

export { CANVAS_COLLAPSE_DEPTH }

export function branchDepth(path: string): number {
  return path.split('.').filter(Boolean).length
}

export function isAncestorOf<T extends { id: number; path: string }>(
  ancestorId: number,
  branch: T,
  branches: readonly T[],
): boolean {
  const byId = new Map(branches.map((item) => [item.id, item]))
  const ancestor = byId.get(ancestorId)
  if (ancestor === undefined) {
    return false
  }
  if (ancestor.id === branch.id) {
    return false
  }
  return (
    branch.path === ancestor.path ||
    branch.path.startsWith(`${ancestor.path}.`)
  )
}

export function filterBranchesForCollapse<T extends { id: number; path: string }>(
  branches: readonly T[],
  expandedBranchIds: ReadonlySet<number>,
): T[] {
  return branches.filter((branch) => {
    const depth = branchDepth(branch.path)
    if (depth <= CANVAS_COLLAPSE_DEPTH) {
      return true
    }
    return [...expandedBranchIds].some((id) =>
      isAncestorOf(id, branch, branches),
    )
  })
}

export function branchHasCollapsedDescendants<T extends {
  id: number
  path: string
  parent_branch_id: number | null
}>(
  branch: T,
  allBranches: readonly T[],
  expandedBranchIds: ReadonlySet<number>,
): boolean {
  const hasChild = allBranches.some(
    (item) => item.parent_branch_id === branch.id,
  )
  if (!hasChild) {
    return false
  }
  const visibleIds = new Set(
    filterBranchesForCollapse(allBranches, expandedBranchIds).map(
      (item) => item.id,
    ),
  )
  return allBranches.some(
    (item) =>
      item.parent_branch_id === branch.id && !visibleIds.has(item.id),
  )
}
