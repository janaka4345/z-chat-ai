import { env } from "#/env.ts";

export type ThreadSummary = {
	id: string;
	owner_id: string | null;
	title?: string | null;
	created_at: string;
};

export type BranchSummary = {
	id: number;
	thread_id: string;
	parent_branch_id: number | null;
	path: string;
	title?: string | null;
	created_at: string;
	is_streaming: boolean;
	stream_started_at: string | null;
	fork_source_message_id: string | null;
	pos_x?: number | null;
	pos_y?: number | null;
	width?: number | null;
	height?: number | null;
};

export type BranchLayoutUpdateItem = {
	branch_id: number;
	pos_x: number;
	pos_y: number;
	width?: number | null;
	height?: number | null;
};

export type CreateThreadResult = {
	thread: ThreadSummary;
	root_branch: BranchSummary;
};

export type MessageSummary = {
	id: string;
	branch_id: number;
	role: string;
	content: string | null;
	kind: string;
	metadata_json: Record<string, unknown> | null;
	created_at: string;
};

export type StreamTokenEvent = {
	type: "token";
	delta: string;
};

export type StreamDoneEvent = {
	type: "done";
	message_id: string;
	warning?: Record<string, unknown> | null;
	error?: Record<string, unknown> | null;
	branch_title?: string | null;
	thread_title?: string | null;
};

export type StreamEvent = StreamTokenEvent | StreamDoneEvent;

export type ForkRequestBody = {
	source_message_id: string;
	client_request_id: string;
};

export type ForkResult = {
	branch: BranchSummary;
	existing: boolean;
};

export type MergeRequestBody = {
	idempotency_key: string;
	summary?: string | null;
};

export type MergeResponse = {
	merge_event_id: number;
	existing: boolean;
	status: string;
};

export type MergeEventItem = {
	id: number;
	target_branch_id: number;
	source_branch_id: number | null;
	status: string;
	attempt_count: number;
	last_error: string | null;
	next_retry_at: string | null;
	dlq_at: string | null;
	created_at: string;
};

export class ApiClientError extends Error {
	readonly status: number;
	readonly body: unknown;

	constructor(message: string, status: number, body: unknown = null) {
		super(message);
		this.name = "ApiClientError";
		this.status = status;
		this.body = body;
	}
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
	const text = await response.text();
	let body: unknown = null;
	let parsedJson = false;
	if (text.length > 0) {
		try {
			body = JSON.parse(text) as unknown;
			parsedJson = true;
		} catch {
			body = text;
		}
	}

	if (!response.ok) {
		const message =
			typeof body === "object" &&
			body !== null &&
			"message" in body &&
			typeof (body as { message: unknown }).message === "string"
				? (body as { message: string }).message
				: response.statusText || `Request failed (${response.status})`;
		throw new ApiClientError(message, response.status, body);
	}

	if (text.length > 0 && !parsedJson) {
		throw new ApiClientError(
			`Expected JSON response from API (status ${response.status})`,
			response.status,
			body,
		);
	}

	return body as T;
}

function resolveBaseUrl(): string {
	if (typeof window !== "undefined") {
		return window.location.origin;
	}
	return env.SERVER_URL ?? "http://127.0.0.1:8000";
}

export async function apiFetch(
	path: string,
	init: RequestInit = {},
): Promise<Response> {
	const headers = new Headers(init.headers);
	const apiAuthToken = env.VITE_API_AUTH_TOKEN;
	const devUserId = env.VITE_DEV_USER_ID;

	if (apiAuthToken !== undefined) {
		if (!headers.has("Authorization")) {
			headers.set("Authorization", `Bearer ${apiAuthToken}`);
		}
	} else if (devUserId !== undefined && !headers.has("X-User-Id")) {
		headers.set("X-User-Id", devUserId);
	}

	const url = `${resolveBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
	return fetch(url, {
		...init,
		headers,
	});
}

const LIST_PAGE_LIMIT = 50;

type KeysetCursor = {
	after_created_at: string;
	after_id: string;
};

function appendKeysetParams(
	params: URLSearchParams,
	cursor: KeysetCursor | undefined,
): void {
	if (cursor === undefined) {
		return;
	}
	params.set("after_created_at", cursor.after_created_at);
	params.set("after_id", cursor.after_id);
}

async function fetchAllKeysetPages<
	T extends { created_at: string; id: string | number },
>(path: string): Promise<T[]> {
	const all: T[] = [];
	let cursor: KeysetCursor | undefined;

	for (;;) {
		const params = new URLSearchParams({ limit: String(LIST_PAGE_LIMIT) });
		appendKeysetParams(params, cursor);
		const response = await apiFetch(`${path}?${params.toString()}`);
		const page = await parseJsonResponse<T[]>(response);
		if (!Array.isArray(page)) {
			throw new ApiClientError(
				"Expected array response for paginated list",
				response.status,
				page,
			);
		}
		all.push(...page);
		if (page.length < LIST_PAGE_LIMIT) {
			break;
		}
		const last = page[page.length - 1];
		if (last === undefined) {
			break;
		}
		cursor = {
			after_created_at: last.created_at,
			after_id: String(last.id),
		};
	}

	return all;
}

export async function listThreads(): Promise<ThreadSummary[]> {
	return fetchAllKeysetPages<ThreadSummary>("/api/v1/threads");
}

export async function createThread(): Promise<CreateThreadResult> {
	const response = await apiFetch("/api/v1/threads", { method: "POST" });
	return parseJsonResponse<CreateThreadResult>(response);
}

export async function listThreadBranches(
	threadId: string,
): Promise<BranchSummary[]> {
	return fetchAllKeysetPages<BranchSummary>(
		`/api/v1/threads/${threadId}/branches`,
	);
}

export async function updateThreadBranchesLayout(
	threadId: string,
	updates: readonly BranchLayoutUpdateItem[],
): Promise<BranchSummary[]> {
	const response = await apiFetch(
		`/api/v1/threads/${threadId}/branches/layout`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ updates }),
		},
	);
	return parseJsonResponse<BranchSummary[]>(response);
}

export const MESSAGE_PAGE_LIMIT = 50;

export type MessagePageCursor = {
	before_created_at: string;
	before_id: string;
};

export type MessagePage = {
	messages: MessageSummary[];
	nextCursor: MessagePageCursor | undefined;
};

export async function listBranchMessagesPage(
	branchId: number,
	options: { limit?: number; cursor?: MessagePageCursor } = {},
): Promise<MessagePage> {
	const limit = options.limit ?? MESSAGE_PAGE_LIMIT;
	const params = new URLSearchParams({
		limit: String(limit),
		order: "desc",
	});
	if (options.cursor !== undefined) {
		params.set("before_created_at", options.cursor.before_created_at);
		params.set("before_id", options.cursor.before_id);
	}
	const response = await apiFetch(
		`/api/v1/branches/${branchId}/messages?${params.toString()}`,
	);
	const page = await parseJsonResponse<MessageSummary[]>(response);
	if (!Array.isArray(page)) {
		throw new ApiClientError(
			"Expected array response for paginated list",
			response.status,
			page,
		);
	}

	let nextCursor: MessagePageCursor | undefined;
	if (page.length >= limit) {
		const oldest = [...page].sort((a, b) => {
			const cmp = a.created_at.localeCompare(b.created_at);
			return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
		})[0];
		if (oldest !== undefined) {
			nextCursor = {
				before_created_at: oldest.created_at,
				before_id: oldest.id,
			};
		}
	}

	return { messages: page, nextCursor };
}

export async function listBranchMessages(
	branchId: number,
): Promise<MessageSummary[]> {
	return fetchAllKeysetPages<MessageSummary>(
		`/api/v1/branches/${branchId}/messages`,
	);
}

export async function forkBranch(
	branchId: number,
	body: ForkRequestBody,
): Promise<ForkResult> {
	const response = await apiFetch(`/api/v1/branches/${branchId}/fork`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	return parseJsonResponse<ForkResult>(response);
}

export async function mergeBranch(
	childBranchId: number,
	body: MergeRequestBody,
): Promise<MergeResponse> {
	const response = await apiFetch(`/api/v1/branches/${childBranchId}/merge`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	return parseJsonResponse<MergeResponse>(response);
}

export async function getMergeEvent(
	mergeEventId: number,
): Promise<MergeEventItem> {
	const response = await apiFetch(`/api/v1/merge-events/${mergeEventId}`);
	return parseJsonResponse<MergeEventItem>(response);
}

function parseStreamEvent(raw: Record<string, unknown>): StreamEvent | null {
	if (raw.type === "token" && typeof raw.delta === "string") {
		return { type: "token", delta: raw.delta };
	}
	if (raw.type === "done" && raw.message_id !== undefined) {
		return {
			type: "done",
			message_id: String(raw.message_id),
			warning:
				typeof raw.warning === "object" && raw.warning !== null
					? (raw.warning as Record<string, unknown>)
					: null,
			error:
				typeof raw.error === "object" && raw.error !== null
					? (raw.error as Record<string, unknown>)
					: null,
			branch_title:
				typeof raw.branch_title === "string" ? raw.branch_title : null,
			thread_title:
				typeof raw.thread_title === "string" ? raw.thread_title : null,
		};
	}
	return null;
}

/** POST user message and consume SSE token/done frames from the unified messages endpoint. */
export async function* streamBranchMessage(
	branchId: number,
	content: string,
	options: { signal?: AbortSignal } = {},
): AsyncGenerator<StreamEvent> {
	const response = await apiFetch(`/api/v1/branches/${branchId}/messages`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ content }),
		signal: options.signal,
	});

	if (!response.ok) {
		await parseJsonResponse(response);
	}

	for await (const raw of readSseJson(response)) {
		const event = parseStreamEvent(raw);
		if (event !== null) {
			yield event;
		} else if (import.meta.env.DEV) {
			console.warn("[stream] dropped unrecognized SSE frame:", raw);
		}
	}
}

function parseSseDataLines(block: string): Record<string, unknown>[] {
	const events: Record<string, unknown>[] = [];
	for (const line of block.split("\n")) {
		if (!line.startsWith("data: ")) {
			continue;
		}
		try {
			events.push(JSON.parse(line.slice(6)) as Record<string, unknown>);
		} catch {}
	}
	return events;
}

/** Parse SSE ``data: {...}\\n\\n`` frames from a fetch Response body. */
export async function* readSseJson(
	response: Response,
): AsyncGenerator<Record<string, unknown>> {
	if (response.body === null) {
		return;
	}

	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";

	while (true) {
		const { done, value } = await reader.read();
		if (done) {
			break;
		}
		buffer += decoder.decode(value, { stream: true });
		while (buffer.includes("\n\n")) {
			const splitIndex = buffer.indexOf("\n\n");
			const block = buffer.slice(0, splitIndex);
			buffer = buffer.slice(splitIndex + 2);
			for (const event of parseSseDataLines(block)) {
				yield event;
			}
		}
	}

	const trailing = buffer.trim();
	if (trailing.length > 0) {
		for (const event of parseSseDataLines(trailing)) {
			yield event;
		}
	}
}
