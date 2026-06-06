import type { BranchSummary } from '#/lib/api-client.ts'

export type BreadcrumbSegment = {
  id: number
  label: string
  path: string
}

function branchTitle(path: string): string {
  const segments = path.split('.').filter(Boolean)
  const last = segments[segments.length - 1]
  return last !== undefined && last.length > 0 ? `Branch ${last}` : 'Root'
}

/** Root → active ancestry chain for breadcrumbs (D-08). */
export function buildBreadcrumbPath(
  branches: readonly BranchSummary[],
  activeId: number | undefined,
): BreadcrumbSegment[] {
  if (activeId === undefined) {
    return []
  }

  const byId = new Map(branches.map((branch) => [branch.id, branch]))
  const chain: BranchSummary[] = []
  let currentId: number | undefined = activeId

  while (currentId !== undefined) {
    const branch = byId.get(currentId)
    if (branch === undefined) {
      break
    }
    chain.push(branch)
    currentId = branch.parent_branch_id ?? undefined
  }

  chain.reverse()

  return chain.map((branch) => ({
    id: branch.id,
    label: branchTitle(branch.path),
    path: branch.path,
  }))
}
