export type BranchFixture = {
  id: number
  thread_id: string
  parent_branch_id: number | null
  path: string
  created_at: string
  is_streaming: boolean
  stream_started_at: string | null
  fork_source_message_id: string | null
}

const FIXTURE_THREAD_ID = '00000000-0000-4000-8000-000000000099'

function makeBranch(
  id: number,
  parent_branch_id: number | null,
  path: string,
): BranchFixture {
  return {
    id,
    thread_id: FIXTURE_THREAD_ID,
    parent_branch_id,
    path,
    created_at: '2026-06-03T00:00:00.000Z',
    is_streaming: false,
    stream_started_at: null,
    fork_source_message_id: null,
  }
}

/** Synthetic branch tree for CAN-04 render-count and collapse tests. */
export function buildSyntheticBranchTree(count: number): BranchFixture[] {
  if (count < 1) {
    throw new Error('count must be >= 1')
  }

  const branches: BranchFixture[] = [makeBranch(1, null, '1')]
  let nextId = 2

  while (branches.length < count) {
    const parent = branches[branches.length - 1]!
    const path = `${parent.path}.1`

    branches.push(makeBranch(nextId, parent.id, path))
    nextId += 1
  }

  return branches
}
