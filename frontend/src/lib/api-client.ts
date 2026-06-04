import { env } from '#/env.ts'

export type ThreadSummary = {
  id: string
  owner_id: string | null
  created_at: string
}

export type BranchSummary = {
  id: number
  thread_id: string
  parent_branch_id: number | null
  path: string
  created_at: string
  is_streaming: boolean
  stream_started_at: string | null
}

export type CreateThreadResult = {
  thread: ThreadSummary
  root_branch: BranchSummary
}

export type MessageSummary = {
  id: string
  branch_id: number
  role: string
  content: string | null
  kind: string
  metadata_json: Record<string, unknown> | null
  created_at: string
}

export type StreamTokenEvent = {
  type: 'token'
  delta: string
}

export type StreamDoneEvent = {
  type: 'done'
  message_id: string
  warning?: Record<string, unknown> | null
  error?: Record<string, unknown> | null
}

export type StreamEvent = StreamTokenEvent | StreamDoneEvent

export type ForkRequestBody = {
  source_message_id: string
  client_request_id: string
}

export type ForkResult = {
  branch: BranchSummary
  existing: boolean
}

export type MergeRequestBody = {
  idempotency_key: string
  summary?: string | null
}

export type MergeResponse = {
  merge_event_id: number
  existing: boolean
  status: string
}

export type MergeEventItem = {
  id: number
  target_branch_id: number
  source_branch_id: number | null
  status: string
  attempt_count: number
  last_error: string | null
  next_retry_at: string | null
  dlq_at: string | null
  created_at: string
}

export class ApiClientError extends Error {
  readonly status: number
  readonly body: unknown

  constructor(message: string, status: number, body: unknown = null) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.body = body
  }
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const text = await response.text()
  let body: unknown = null
  if (text.length > 0) {
    try {
      body = JSON.parse(text) as unknown
    } catch {
      body = text
    }
  }

  if (!response.ok) {
    const message =
      typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      typeof (body as { message: unknown }).message === 'string'
        ? (body as { message: string }).message
        : response.statusText || `Request failed (${response.status})`
    throw new ApiClientError(message, response.status, body)
  }

  return body as T
}

function resolveBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return window.location.origin
  }
  return env.SERVER_URL ?? 'http://127.0.0.1:8000'
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers)
  const devUserId = env.VITE_DEV_USER_ID
  if (devUserId !== undefined) {
    headers.set('X-User-Id', devUserId)
  }

  const url = `${resolveBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  return fetch(url, {
    ...init,
    headers,
  })
}

export async function listThreads(): Promise<ThreadSummary[]> {
  const response = await apiFetch('/api/v1/threads')
  return parseJsonResponse<ThreadSummary[]>(response)
}

export async function createThread(): Promise<CreateThreadResult> {
  const response = await apiFetch('/api/v1/threads', { method: 'POST' })
  return parseJsonResponse<CreateThreadResult>(response)
}

export async function listThreadBranches(
  threadId: string,
): Promise<BranchSummary[]> {
  const response = await apiFetch(`/api/v1/threads/${threadId}/branches`)
  return parseJsonResponse<BranchSummary[]>(response)
}

export async function listBranchMessages(
  branchId: number,
): Promise<MessageSummary[]> {
  const response = await apiFetch(`/api/v1/branches/${branchId}/messages`)
  return parseJsonResponse<MessageSummary[]>(response)
}

export async function forkBranch(
  branchId: number,
  body: ForkRequestBody,
): Promise<ForkResult> {
  const response = await apiFetch(`/api/v1/branches/${branchId}/fork`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return parseJsonResponse<ForkResult>(response)
}

export async function mergeBranch(
  childBranchId: number,
  body: MergeRequestBody,
): Promise<MergeResponse> {
  const response = await apiFetch(`/api/v1/branches/${childBranchId}/merge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return parseJsonResponse<MergeResponse>(response)
}

export async function getMergeEvent(mergeEventId: number): Promise<MergeEventItem> {
  const response = await apiFetch(`/api/v1/merge-events/${mergeEventId}`)
  return parseJsonResponse<MergeEventItem>(response)
}

function parseStreamEvent(raw: Record<string, unknown>): StreamEvent | null {
  if (raw.type === 'token' && typeof raw.delta === 'string') {
    return { type: 'token', delta: raw.delta }
  }
  if (raw.type === 'done' && raw.message_id !== undefined) {
    return {
      type: 'done',
      message_id: String(raw.message_id),
      warning:
        typeof raw.warning === 'object' && raw.warning !== null
          ? (raw.warning as Record<string, unknown>)
          : null,
      error:
        typeof raw.error === 'object' && raw.error !== null
          ? (raw.error as Record<string, unknown>)
          : null,
    }
  }
  return null
}

/** POST user message and consume SSE token/done frames from the unified messages endpoint. */
export async function* streamBranchMessage(
  branchId: number,
  content: string,
): AsyncGenerator<StreamEvent> {
  const response = await apiFetch(`/api/v1/branches/${branchId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  })

  if (!response.ok) {
    await parseJsonResponse(response)
  }

  for await (const raw of readSseJson(response)) {
    const event = parseStreamEvent(raw)
    if (event !== null) {
      yield event
    }
  }
}

/** Parse SSE ``data: {...}\\n\\n`` frames from a fetch Response body. */
export async function* readSseJson(
  response: Response,
): AsyncGenerator<Record<string, unknown>> {
  if (response.body === null) {
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    buffer += decoder.decode(value, { stream: true })
    while (buffer.includes('\n\n')) {
      const splitIndex = buffer.indexOf('\n\n')
      const block = buffer.slice(0, splitIndex)
      buffer = buffer.slice(splitIndex + 2)
      for (const line of block.split('\n')) {
        if (line.startsWith('data: ')) {
          yield JSON.parse(line.slice(6)) as Record<string, unknown>
        }
      }
    }
  }
}
