/** Canvas fitView callback registered by the active React Flow host (ChatBranchCanvas). */
export type FitViewToBranchFn = (branchId: number) => void

let registeredFitView: FitViewToBranchFn | null = null

export function registerCanvasFitView(fn: FitViewToBranchFn): () => void {
  registeredFitView = fn
  return () => {
    if (registeredFitView === fn) {
      registeredFitView = null
    }
  }
}

export function requestFitViewToBranch(branchId: number): void {
  registeredFitView?.(branchId)
}

/** Unified navigation: URL branch param + canvas fitView (D-07, CAN5B-09). */
export function navigateToBranch(
  setActiveBranchId: (id: number) => void,
  branchId: number,
): void {
  setActiveBranchId(branchId)
  requestFitViewToBranch(branchId)
}

/** Shared handlers for canvas, minimap, breadcrumb, history, and fork ports (D-05). */
export function createBranchNavigationHandlers(
  setActiveBranchId: (id: number) => void,
) {
  const selectBranch = (branchId: number) =>
    navigateToBranch(setActiveBranchId, branchId)

  return {
    onCanvasNodeClick: selectBranch,
    onMinimapClick: selectBranch,
    onBreadcrumbClick: selectBranch,
    onHistoryBranchClick: selectBranch,
    onForkPortNavigate: selectBranch,
  }
}
