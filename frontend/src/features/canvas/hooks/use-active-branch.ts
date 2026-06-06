import { Route } from '#/routes/index.tsx'

export type ActiveBranchSearch = {
  thread?: string
  branch?: number
}

export function useActiveBranch() {
  const { thread: threadId, branch: activeBranchId } = Route.useSearch()
  const navigate = Route.useNavigate()

  const mergeSearch = (patch: ActiveBranchSearch) => {
    navigate({
      search: (prev: ActiveBranchSearch) => {
        const next: ActiveBranchSearch = { ...prev }
        if ('thread' in patch) {
          if (patch.thread === undefined) {
            delete next.thread
          } else {
            next.thread = patch.thread
          }
        }
        if ('branch' in patch) {
          if (patch.branch === undefined) {
            delete next.branch
          } else {
            next.branch = patch.branch
          }
        }
        return next
      },
    })
  }

  const setThreadId = (id: string | undefined) => {
    mergeSearch({ thread: id })
  }

  const setActiveBranchId = (id: number | undefined) => {
    mergeSearch({ branch: id })
  }

  const setActiveBranch = (thread: string, branch: number) => {
    navigate({
      search: { thread, branch },
    })
  }

  return {
    threadId,
    activeBranchId,
    setThreadId,
    setActiveBranchId,
    setActiveBranch,
  }
}
