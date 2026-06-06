import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { filterBranchesForCollapse } from '#/features/canvas/lib/depth-collapse.ts'
import { layoutVisibleBranchGraph } from '#/features/canvas/lib/graph-layout.ts'
import { listThreadBranches, type BranchSummary } from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'

function topologyKey(
  branches: readonly BranchSummary[],
  expandedBranchIds: ReadonlySet<number>,
): string {
  const ids = branches.map((branch) => branch.id).sort((a, b) => a - b).join(',')
  const expanded = [...expandedBranchIds].sort((a, b) => a - b).join(',')
  return `${ids}|${expanded}`
}

export function useBranchGraph(
  threadId: string | undefined,
  expandedBranchIds: ReadonlySet<number>,
  options?: { branchesOverride?: readonly BranchSummary[] },
) {
  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(threadId ?? ''),
    queryFn: () => listThreadBranches(threadId!),
    enabled: threadId !== undefined && options?.branchesOverride === undefined,
  })

  const allBranches =
    options?.branchesOverride ?? branchesQuery.data ?? []

  const layoutKey = useMemo(
    () => topologyKey(allBranches, expandedBranchIds),
    [allBranches, expandedBranchIds],
  )

  const { nodes, edges } = useMemo(() => {
    if (allBranches.length === 0) {
      return { nodes: [], edges: [] }
    }
    const visible = filterBranchesForCollapse(allBranches, expandedBranchIds)
    return layoutVisibleBranchGraph(allBranches, visible, expandedBranchIds)
  }, [layoutKey, allBranches, expandedBranchIds])

  return {
    nodes,
    edges,
    allBranches,
    isLoading: options?.branchesOverride === undefined && branchesQuery.isLoading,
    isError: options?.branchesOverride === undefined && branchesQuery.isError,
    refetch: branchesQuery.refetch,
  }
}
