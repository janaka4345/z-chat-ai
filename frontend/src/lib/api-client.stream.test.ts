import { describe, expect, it, vi } from "vitest";

import { readSseJson, streamBranchMessage } from "#/lib/api-client.ts";

function sseResponse(chunks: string[]): Response {
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			for (const chunk of chunks) {
				controller.enqueue(new TextEncoder().encode(chunk));
			}
			controller.close();
		},
	});

	return new Response(stream, {
		headers: { "Content-Type": "text/event-stream" },
	});
}

describe("readSseJson", () => {
	it("yields token and done events from chunked SSE stream", async () => {
		const response = sseResponse([
			'data: {"type":"token","delta":"hi"}\n\n',
			'data: {"type":"done","message_id":"00000000-0000-4000-8000-000000000001"}\n\n',
		]);

		const events: Record<string, unknown>[] = [];
		for await (const event of readSseJson(response)) {
			events.push(event);
		}

		expect(events).toEqual([
			{ type: "token", delta: "hi" },
			{
				type: "done",
				message_id: "00000000-0000-4000-8000-000000000001",
			},
		]);
	});

	it("parses events split across chunk boundaries", async () => {
		const response = sseResponse([
			'data: {"type":"token","delta":"he',
			'llo"}\n\ndata: {"type":"done","message_id":"abc"}\n\n',
		]);

		const events: Record<string, unknown>[] = [];
		for await (const event of readSseJson(response)) {
			events.push(event);
		}

		expect(events).toHaveLength(2);
		expect(events[0]).toEqual({ type: "token", delta: "hello" });
	});
});

describe("streamBranchMessage", () => {
	it("yields typed token and done events from POST response", async () => {
		const response = sseResponse([
			'data: {"type":"token","delta":"Hi"}\n\n',
			'data: {"type":"done","message_id":"00000000-0000-4000-8000-000000000099"}\n\n',
		]);

		const originalFetch = globalThis.fetch;
		globalThis.fetch = vi.fn().mockResolvedValue(response) as typeof fetch;

		try {
			const events = [];
			for await (const event of streamBranchMessage(42, "hello")) {
				events.push(event);
			}
			expect(events).toEqual([
				{ type: "token", delta: "Hi" },
				{
					type: "done",
					message_id: "00000000-0000-4000-8000-000000000099",
					warning: null,
					error: null,
					branch_title: null,
					thread_title: null,
				},
			]);
		} finally {
			globalThis.fetch = originalFetch;
		}
	});

	it("parses branch_title and thread_title from done events", async () => {
		const response = sseResponse([
			'data: {"type":"done","message_id":"00000000-0000-4000-8000-000000000100","branch_title":"Canvas Zoom Fix","thread_title":"Canvas Zoom Fix"}\n\n',
		]);

		const originalFetch = globalThis.fetch;
		globalThis.fetch = vi.fn().mockResolvedValue(response) as typeof fetch;

		try {
			const events = [];
			for await (const event of streamBranchMessage(42, "hello")) {
				events.push(event);
			}
			expect(events).toEqual([
				{
					type: "done",
					message_id: "00000000-0000-4000-8000-000000000100",
					warning: null,
					error: null,
					branch_title: "Canvas Zoom Fix",
					thread_title: "Canvas Zoom Fix",
				},
			]);
		} finally {
			globalThis.fetch = originalFetch;
		}
	});
});
