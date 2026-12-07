import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	IDLE_BRANCH_STREAM_STATE,
	useBranchStreamManager,
} from "#/features/canvas/hooks/use-branch-stream-manager.ts";
import type { StreamEvent } from "#/lib/api-client.ts";

vi.mock("sonner", () => ({
	toast: {
		error: vi.fn(),
		success: vi.fn(),
	},
}));

type ControlledStream = {
	push: (event: StreamEvent) => void;
	finish: () => void;
	fail: (error: Error) => void;
	signal?: AbortSignal;
};

function createControlledStream(signal?: AbortSignal): {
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
			if (queue.length > 0) {
				yield queue.shift()!;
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

let activeQueryClient: QueryClient;

function QueryWrapper({ children }: { children: ReactNode }) {
	return (
		<QueryClientProvider client={activeQueryClient}>
			{children}
		</QueryClientProvider>
	);
}

describe("useBranchStreamManager", () => {
	let queryClient: QueryClient;
	let controlsByBranch: Map<number, ControlledStream[]>;

	beforeEach(async () => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: { retry: false },
				mutations: { retry: false },
			},
		});
		activeQueryClient = queryClient;
		controlsByBranch = new Map();

		const apiClient = await import("#/lib/api-client.ts");
		vi.spyOn(apiClient, "streamBranchMessage").mockImplementation(
			(
				branchId: number,
				_content: string,
				options?: { signal?: AbortSignal },
			) => {
				const { iterator, control } = createControlledStream(options?.signal);
				const list = controlsByBranch.get(branchId) ?? [];
				list.push(control);
				controlsByBranch.set(branchId, list);
				return iterator;
			},
		);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("streams two branches concurrently without aborting either and ignores duplicate sends on a streaming branch", async () => {
		const { result } = renderHook(() => useBranchStreamManager("thread-1"), {
			wrapper: QueryWrapper,
		});

		expect(result.current.getBranchStreamState(1)).toBe(
			IDLE_BRANCH_STREAM_STATE,
		);

		let send1Promise!: Promise<void>;
		let send2Promise!: Promise<void>;
		act(() => {
			send1Promise = result.current.sendBranchMessage(1, "Hello branch 1");
			send2Promise = result.current.sendBranchMessage(2, "Hello branch 2");
		});

		await waitFor(() => {
			expect(controlsByBranch.get(1)).toHaveLength(1);
			expect(controlsByBranch.get(2)).toHaveLength(1);
		});

		const stream1 = controlsByBranch.get(1)![0]!;
		const stream2 = controlsByBranch.get(2)![0]!;

		expect(stream1.signal?.aborted).toBe(false);
		expect(stream2.signal?.aborted).toBe(false);

		// Duplicate send on branch 1 must be ignored and must not abort stream 1
		await act(async () => {
			await result.current.sendBranchMessage(1, "Duplicate on branch 1");
		});
		expect(controlsByBranch.get(1)).toHaveLength(1);
		expect(stream1.signal?.aborted).toBe(false);

		// Stream tokens independently into each branch
		act(() => {
			stream1.push({ type: "token", delta: "Alpha " });
			stream2.push({ type: "token", delta: "Beta " });
		});

		await waitFor(() => {
			expect(result.current.getBranchStreamState(1).isStreaming).toBe(true);
			expect(result.current.getBranchStreamState(1).streamingText).toBe(
				"Alpha ",
			);
			expect(result.current.getBranchStreamState(2).isStreaming).toBe(true);
			expect(result.current.getBranchStreamState(2).streamingText).toBe(
				"Beta ",
			);
		});

		// Complete branch 1 with warning while branch 2 keeps streaming
		act(() => {
			stream1.push({
				type: "done",
				message_id: "m-1",
				warning: { message: "Context summarized for branch 1" },
			});
			stream1.finish();
		});

		await act(async () => {
			await send1Promise;
		});

		expect(result.current.getBranchStreamState(1).isStreaming).toBe(false);
		expect(result.current.getBranchStreamState(1).streamingText).toBe("");
		expect(result.current.getBranchStreamState(1).streamWarning).toBe(
			"Context summarized for branch 1",
		);
		expect(result.current.getBranchStreamState(2).isStreaming).toBe(true);
		expect(result.current.getBranchStreamState(2).streamingText).toBe("Beta ");
		expect(result.current.getBranchStreamState(2).streamWarning).toBeNull();

		// Complete branch 2 with error
		act(() => {
			stream2.push({
				type: "done",
				message_id: "m-2",
				error: { message: "Stream interrupted on branch 2" },
			});
			stream2.finish();
		});

		await act(async () => {
			await send2Promise;
		});

		expect(result.current.getBranchStreamState(2).isStreaming).toBe(false);
		expect(result.current.getBranchStreamState(2).streamError).toBe(
			"Stream interrupted on branch 2",
		);
		expect(result.current.getBranchStreamState(1).streamError).toBeNull();
	});

	it("aborts active streams on thread change and unmount", async () => {
		const { result, rerender, unmount } = renderHook(
			({ threadId }) => useBranchStreamManager(threadId),
			{
				initialProps: { threadId: "thread-1" as string | undefined },
				wrapper: QueryWrapper,
			},
		);

		act(() => {
			void result.current.sendBranchMessage(1, "First thread message");
		});

		await waitFor(() => {
			expect(controlsByBranch.get(1)).toHaveLength(1);
		});
		const stream1 = controlsByBranch.get(1)![0]!;
		expect(stream1.signal?.aborted).toBe(false);

		// Switching to a different thread aborts prior thread streams
		rerender({ threadId: "thread-2" });
		expect(stream1.signal?.aborted).toBe(true);
		expect(result.current.getBranchStreamState(1)).toBe(
			IDLE_BRANCH_STREAM_STATE,
		);

		// Start a new stream on thread-2, then unmount
		act(() => {
			void result.current.sendBranchMessage(2, "Second thread message");
		});
		await waitFor(() => {
			expect(controlsByBranch.get(2)).toHaveLength(1);
		});
		const stream2 = controlsByBranch.get(2)![0]!;
		expect(stream2.signal?.aborted).toBe(false);

		unmount();
		expect(stream2.signal?.aborted).toBe(true);
	});
});
