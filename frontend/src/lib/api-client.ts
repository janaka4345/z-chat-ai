import { env } from '#/env.ts'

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
