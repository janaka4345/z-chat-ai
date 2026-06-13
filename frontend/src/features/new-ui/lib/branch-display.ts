import type { MockBranch, MockMessage } from "#/features/new-ui/mock-data.ts";

export type DisplaySegment =
  | { kind: "message"; message: MockMessage; inherited: boolean }
  | { kind: "fork-divider" };

export function forkHandleId(messageId: string): string {
  return `fork-${messageId}`;
}

export function getChildrenByForkMessage(
  branches: readonly MockBranch[],
): Map<string, number[]> {
  const map = new Map<string, number[]>();

  for (const branch of branches) {
    if (branch.forkSourceMessageId === null) {
      continue;
    }
    const list = map.get(branch.forkSourceMessageId) ?? [];
    list.push(branch.id);
    map.set(branch.forkSourceMessageId, list);
  }

  return map;
}

function getOwnMessages(
  branchId: number,
  messages: readonly MockMessage[],
): MockMessage[] {
  return messages.filter((message) => message.branchId === branchId);
}

/** Full flat message list shown inside a branch node (no divider). */
export function buildFullMessageList(
  branchId: number,
  branches: readonly MockBranch[],
  messages: readonly MockMessage[],
): MockMessage[] {
  const branch = branches.find((item) => item.id === branchId);
  if (branch === undefined) {
    return [];
  }

  if (branch.parentBranchId === null || branch.forkSourceMessageId === null) {
    return getOwnMessages(branchId, messages);
  }

  const parent = branches.find((item) => item.id === branch.parentBranchId);
  if (parent === undefined) {
    return getOwnMessages(branchId, messages);
  }

  const parentFull = buildFullMessageList(parent.id, branches, messages);
  const forkIndex = parentFull.findIndex(
    (message) => message.id === branch.forkSourceMessageId,
  );
  const prefix =
    forkIndex >= 0 ? parentFull.slice(0, forkIndex + 1) : parentFull;

  return [...prefix, ...getOwnMessages(branchId, messages)];
}

export function buildBranchDisplaySegments(
  branchId: number,
  branches: readonly MockBranch[],
  messages: readonly MockMessage[],
): DisplaySegment[] {
  const branch = branches.find((item) => item.id === branchId);
  if (branch === undefined) {
    return [];
  }

  const ownMessages = getOwnMessages(branchId, messages);

  if (branch.parentBranchId === null || branch.forkSourceMessageId === null) {
    return ownMessages.map((message) => ({
      kind: "message" as const,
      message,
      inherited: false,
    }));
  }

  const parent = branches.find((item) => item.id === branch.parentBranchId);
  if (parent === undefined) {
    return ownMessages.map((message) => ({
      kind: "message" as const,
      message,
      inherited: false,
    }));
  }

  const parentFull = buildFullMessageList(parent.id, branches, messages);
  const forkIndex = parentFull.findIndex(
    (message) => message.id === branch.forkSourceMessageId,
  );
  const prefix =
    forkIndex >= 0 ? parentFull.slice(0, forkIndex + 1) : parentFull;

  return [
    ...prefix.map((message) => ({
      kind: "message" as const,
      message,
      inherited: true,
    })),
    { kind: "fork-divider" as const },
    ...ownMessages.map((message) => ({
      kind: "message" as const,
      message,
      inherited: false,
    })),
  ];
}

export function getBranchTitle(
  branchId: number,
  branches: readonly MockBranch[],
): string {
  return branches.find((branch) => branch.id === branchId)?.title ?? "Branch";
}
