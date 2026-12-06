import type { BranchSummary, MessageSummary } from "#/lib/api-client.ts";

export const FORK_DIVIDER_LABEL = "Continued from fork";

const FORK_ORIGIN_SNIPPET_MAX_CHARS = 60;

export type ForkOriginInfo = {
	parentBranchId: number;
	parentTitle: string;
	sourceMessageId: string;
	sourceSnippet: string | null;
};

export type DisplaySegment =
	| { kind: "message"; message: MessageSummary; inherited: boolean }
	| { kind: "fork-divider" };

export function forkHandleId(messageId: string): string {
	return `fork-${messageId}`;
}

export function getChildrenByForkMessage(
	branches: readonly BranchSummary[],
): Map<string, number[]> {
	const map = new Map<string, number[]>();

	for (const branch of branches) {
		if (branch.fork_source_message_id === null) {
			continue;
		}
		const list = map.get(branch.fork_source_message_id) ?? [];
		list.push(branch.id);
		map.set(branch.fork_source_message_id, list);
	}

	return map;
}

function getOwnMessages(
	branchId: number,
	messages: readonly MessageSummary[],
): MessageSummary[] {
	return messages.filter((message) => message.branch_id === branchId);
}

/** Full flat message list shown inside a branch node (no divider). */
export function buildFullMessageList(
	branchId: number,
	branches: readonly BranchSummary[],
	messages: readonly MessageSummary[],
): MessageSummary[] {
	const branch = branches.find((item) => item.id === branchId);
	if (branch === undefined) {
		return [];
	}

	if (
		branch.parent_branch_id === null ||
		branch.fork_source_message_id === null
	) {
		return getOwnMessages(branchId, messages);
	}

	const parent = branches.find((item) => item.id === branch.parent_branch_id);
	if (parent === undefined) {
		return getOwnMessages(branchId, messages);
	}

	const parentFull = buildFullMessageList(parent.id, branches, messages);
	const forkIndex = parentFull.findIndex(
		(message) => message.id === branch.fork_source_message_id,
	);
	const prefix =
		forkIndex >= 0 ? parentFull.slice(0, forkIndex + 1) : parentFull;

	return [...prefix, ...getOwnMessages(branchId, messages)];
}

export function buildBranchDisplaySegments(
	branchId: number,
	branches: readonly BranchSummary[],
	messages: readonly MessageSummary[],
): DisplaySegment[] {
	const branch = branches.find((item) => item.id === branchId);
	if (branch === undefined) {
		return [];
	}

	return getOwnMessages(branchId, messages).map((message) => ({
		kind: "message" as const,
		message,
		inherited: false,
	}));
}

function formatForkOriginSnippet(content: string | null): string | null {
	if (content === null) {
		return null;
	}
	const collapsed = content.replace(/\s+/g, " ").trim();
	if (collapsed.length === 0) {
		return null;
	}
	if (collapsed.length <= FORK_ORIGIN_SNIPPET_MAX_CHARS) {
		return collapsed;
	}
	return `${collapsed.slice(0, FORK_ORIGIN_SNIPPET_MAX_CHARS)}…`;
}

export function getForkOriginInfo(
	branchId: number,
	branches: readonly BranchSummary[],
	parentMessages: readonly MessageSummary[],
): ForkOriginInfo | null {
	const branch = branches.find((item) => item.id === branchId);
	if (
		branch === undefined ||
		branch.parent_branch_id === null ||
		branch.fork_source_message_id === null
	) {
		return null;
	}

	const sourceMessage = parentMessages.find(
		(message) => message.id === branch.fork_source_message_id,
	);

	return {
		parentBranchId: branch.parent_branch_id,
		parentTitle: getBranchTitle(branch.parent_branch_id, branches),
		sourceMessageId: branch.fork_source_message_id,
		sourceSnippet: formatForkOriginSnippet(sourceMessage?.content ?? null),
	};
}

export function getBranchTitle(
	branchId: number,
	branches: readonly BranchSummary[],
): string {
	const branch = branches.find((item) => item.id === branchId);
	if (branch === undefined) {
		return "Branch";
	}
	const segments = branch.path.split(".").filter(Boolean);
	const last = segments[segments.length - 1];
	return last !== undefined && last.length > 0 ? `Branch ${last}` : "Root";
}
