import { describe, expect, it } from "vitest";

import {
	buildBranchDisplaySegments,
	buildFullMessageList,
	getChildrenByForkMessage,
	getForkOriginInfo,
} from "#/features/canvas/chat/lib/branch-display.ts";
import {
	CHAT_TEST_BRANCHES,
	CHAT_TEST_MESSAGES,
	makeChatTestMessage,
} from "#/features/canvas/chat/lib/test-fixtures.ts";

describe("getChildrenByForkMessage", () => {
	it("groups siblings by fork_source_message_id", () => {
		const map = getChildrenByForkMessage(CHAT_TEST_BRANCHES);

		expect(map.get("1-2")).toEqual(expect.arrayContaining([2, 3]));
		expect(map.get("2-2")).toEqual([4]);
		expect(map.get("1-4")).toEqual([5]);
	});
});

describe("buildBranchDisplaySegments", () => {
	it("returns only own messages for child branches without inherited messages or fork divider", () => {
		const segments = buildBranchDisplaySegments(
			2,
			CHAT_TEST_BRANCHES,
			CHAT_TEST_MESSAGES,
		);

		const messageIds = segments.map((segment) => segment.message.id);

		expect(messageIds).toEqual(["2-1", "2-2"]);
		expect(
			segments.every(
				(segment) => segment.kind === "message" && segment.inherited === false,
			),
		).toBe(true);
	});

	it("shows only own messages on root without divider", () => {
		const segments = buildBranchDisplaySegments(
			1,
			CHAT_TEST_BRANCHES,
			CHAT_TEST_MESSAGES,
		);

		expect(segments.every((segment) => segment.kind === "message")).toBe(true);
		expect(
			segments.every(
				(segment) => segment.kind === "message" && segment.inherited === false,
			),
		).toBe(true);
	});

	it("passes merge_block messages through in the local segment list", () => {
		const mergeMessage = makeChatTestMessage(
			"2-merge",
			2,
			"assistant",
			"Merged insight from sibling branch",
		);
		mergeMessage.kind = "merge_block";

		const segments = buildBranchDisplaySegments(2, CHAT_TEST_BRANCHES, [
			...CHAT_TEST_MESSAGES,
			mergeMessage,
		]);

		expect(segments.at(-1)).toMatchObject({
			kind: "message",
			inherited: false,
			message: { id: "2-merge", kind: "merge_block" },
		});
	});
});

describe("getForkOriginInfo", () => {
	it("returns null for root branches", () => {
		expect(
			getForkOriginInfo(1, CHAT_TEST_BRANCHES, CHAT_TEST_MESSAGES),
		).toBeNull();
	});

	it("returns parent title and source message snippet for child branches", () => {
		const info = getForkOriginInfo(4, CHAT_TEST_BRANCHES, CHAT_TEST_MESSAGES);

		expect(info).toEqual({
			parentBranchId: 2,
			parentTitle: "New branch",
			sourceMessageId: "2-2",
			sourceSnippet: "Adam combines momentum and per-parameter scaling.",
		});
	});

	it("truncates long parent source messages into a compact single-line snippet", () => {
		const longMessage = makeChatTestMessage(
			"1-2",
			1,
			"assistant",
			"First line with lots of detail that keeps going well past sixty characters so it should truncate cleanly\nsecond line",
		);
		const info = getForkOriginInfo(2, CHAT_TEST_BRANCHES, [longMessage]);

		expect(info?.sourceSnippet).toBe(
			"First line with lots of detail that keeps going well past si…",
		);
	});

	it("returns null sourceSnippet when parent message is not yet loaded", () => {
		const info = getForkOriginInfo(2, CHAT_TEST_BRANCHES, []);

		expect(info).toEqual({
			parentBranchId: 1,
			parentTitle: "New thread",
			sourceMessageId: "1-2",
			sourceSnippet: null,
		});
	});

	it("uses persisted parent branch title when available", () => {
		const titledBranches = CHAT_TEST_BRANCHES.map((branch) =>
			branch.id === 1
				? { ...branch, title: "Chatbot Value Proposition" }
				: branch,
		);
		const info = getForkOriginInfo(2, titledBranches, []);

		expect(info?.parentTitle).toBe("Chatbot Value Proposition");
	});
});

describe("buildFullMessageList", () => {
	it("flattens inherited and own messages for nested branches", () => {
		const full = buildFullMessageList(
			4,
			CHAT_TEST_BRANCHES,
			CHAT_TEST_MESSAGES,
		);
		const ids = full.map((message) => message.id);

		expect(ids).toContain("1-2");
		expect(ids).toContain("2-2");
		expect(ids).toContain("4-1");
	});
});
