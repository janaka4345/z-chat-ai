import type {
	BranchSummary,
	MessageSummary,
	StreamEvent,
} from "#/lib/api-client.ts";

const FIXTURE_THREAD_ID = "00000000-0000-4000-8000-000000000099";

export function makeChatTestBranch(
	id: number,
	parent_branch_id: number | null,
	path: string,
	fork_source_message_id: string | null = null,
	layout?: {
		pos_x?: number | null;
		pos_y?: number | null;
		width?: number | null;
		height?: number | null;
	},
): BranchSummary {
	return {
		id,
		thread_id: FIXTURE_THREAD_ID,
		parent_branch_id,
		path,
		created_at: "2026-06-03T00:00:00.000Z",
		is_streaming: false,
		stream_started_at: null,
		fork_source_message_id,
		pos_x: layout?.pos_x ?? null,
		pos_y: layout?.pos_y ?? null,
		width: layout?.width ?? null,
		height: layout?.height ?? null,
	};
}

export const CHAT_TEST_BRANCHES: readonly BranchSummary[] = [
	makeChatTestBranch(1, null, "root"),
	makeChatTestBranch(2, 1, "root.a", "1-2"),
	makeChatTestBranch(3, 1, "root.b", "1-2"),
	makeChatTestBranch(4, 2, "root.a.1", "2-2"),
	makeChatTestBranch(5, 1, "root.c", "1-4"),
];

export function makeChatTestMessage(
	id: string,
	branch_id: number,
	role: "user" | "assistant",
	content: string,
): MessageSummary {
	return {
		id,
		branch_id,
		role,
		content,
		kind: "message",
		metadata_json: null,
		created_at: "2026-06-03T00:00:00.000Z",
	};
}

export const CHAT_TEST_MESSAGES: readonly MessageSummary[] = [
	makeChatTestMessage("1-1", 1, "user", "Rephrase the chatbot value prop"),
	makeChatTestMessage(
		"1-2",
		1,
		"assistant",
		"This AI chatbot optimizes communication and simplifies workflows.",
	),
	makeChatTestMessage("1-3", 1, "user", "Thank you :)"),
	makeChatTestMessage(
		"1-4",
		1,
		"assistant",
		"Happy to help! Fork any assistant reply to explore a tangent.",
	),
	makeChatTestMessage("2-1", 2, "user", "What about optimizers?"),
	makeChatTestMessage(
		"2-2",
		2,
		"assistant",
		"Adam combines momentum and per-parameter scaling.",
	),
	makeChatTestMessage("3-1", 3, "user", "Summarize the root thread."),
	makeChatTestMessage(
		"3-2",
		3,
		"assistant",
		"You asked for a clearer rewrite, then thanked the assistant.",
	),
	makeChatTestMessage("4-1", 4, "user", "Explain gradient descent."),
	makeChatTestMessage(
		"4-2",
		4,
		"assistant",
		"Gradient descent nudges weights opposite the loss gradient.",
	),
	makeChatTestMessage("5-1", 5, "user", "List sibling forks."),
	makeChatTestMessage(
		"5-2",
		5,
		"assistant",
		"Fork A and Fork B share the same root reply.",
	),
];

export type ControlledStream = {
	push: (event: StreamEvent) => void;
	finish: () => void;
	fail: (error: Error) => void;
	signal?: AbortSignal;
};

export function createControlledStream(signal?: AbortSignal): {
	iterator: AsyncGenerator<StreamEvent, void, void>;
	control: ControlledStream;
} {
	const queue: StreamEvent[] = [];
	let resolver: (() => void) | null = null;
	let done = false;
	let failure: Error | null = null;

	const wake = () => {
		const fn = resolver;
		resolver = null;
		fn?.();
	};

	const control: ControlledStream = {
		signal,
		push(event) {
			queue.push(event);
			wake();
		},
		finish() {
			done = true;
			wake();
		},
		fail(error) {
			failure = error;
			wake();
		},
	};

	async function* generator(): AsyncGenerator<StreamEvent, void, void> {
		while (true) {
			const next = queue.shift();
			if (next !== undefined) {
				yield next;
				continue;
			}
			if (failure !== null) {
				throw failure;
			}
			if (done) {
				return;
			}
			await new Promise<void>((resolve) => {
				resolver = resolve;
			});
		}
	}

	return { iterator: generator(), control };
}
