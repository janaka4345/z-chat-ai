export const queryKeys = {
  threads: ['threads'] as const,
  branches: (threadId: string) => ['threads', threadId, 'branches'] as const,
  messages: (branchId: number) => ['branches', branchId, 'messages'] as const,
  mergeEvent: (id: number) => ['merge-events', id] as const,
}
