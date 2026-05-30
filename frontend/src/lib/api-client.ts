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
