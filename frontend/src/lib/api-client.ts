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
