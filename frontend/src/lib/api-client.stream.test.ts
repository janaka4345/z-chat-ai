import { describe, expect, it } from 'vitest'

import { readSseJson } from '#/lib/api-client.ts'

function sseResponse(chunks: string[]): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(new TextEncoder().encode(chunk))
      }
      controller.close()
    },
  })

  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream' },
  })
}

describe('readSseJson', () => {
  it('yields token and done events from chunked SSE stream', async () => {
    const response = sseResponse([
      'data: {"type":"token","delta":"hi"}\n\n',
      'data: {"type":"done","message_id":"00000000-0000-4000-8000-000000000001"}\n\n',
    ])

    const events: Record<string, unknown>[] = []
    for await (const event of readSseJson(response)) {
      events.push(event)
    }

    expect(events).toEqual([
      { type: 'token', delta: 'hi' },
      {
        type: 'done',
        message_id: '00000000-0000-4000-8000-000000000001',
      },
    ])
  })

  it('parses events split across chunk boundaries', async () => {
    const response = sseResponse([
      'data: {"type":"token","delta":"he',
      'llo"}\n\ndata: {"type":"done","message_id":"abc"}\n\n',
    ])

    const events: Record<string, unknown>[] = []
    for await (const event of readSseJson(response)) {
      events.push(event)
    }

    expect(events).toHaveLength(2)
    expect(events[0]).toEqual({ type: 'token', delta: 'hello' })
  })
})
