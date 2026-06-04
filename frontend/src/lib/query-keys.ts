export const queryKeys = {
  threads: ['threads'] as const,
  branches: (threadId: string) => ['threads', threadId, 'branches'] as const,
  messages: (branchId: number) => ['branches', branchId, 'messages'] as const,
  mergeEvent: (id: number | 'idle') => ['merge-events', id] as const,
}
