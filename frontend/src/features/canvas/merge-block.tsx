import {
  Message,
  MessageContent,
  MessageResponse,
} from '#/components/ai-elements/message.tsx'
import type { MessageSummary } from '#/lib/api-client.ts'
import { cn } from '#/lib/utils.ts'

function formatMergeMetadata(metadata: Record<string, unknown> | null): string {
  if (metadata === null) {
    return ''
  }
  const parts: string[] = []
  if (typeof metadata.source_branch_id === 'number') {
    parts.push(`branch ${metadata.source_branch_id}`)
  }
  if (typeof metadata.source_branch_path === 'string') {
    parts.push(metadata.source_branch_path)
  }
  if (typeof metadata.merge_event_id === 'number') {
    parts.push(`event ${metadata.merge_event_id}`)
  }
  return parts.join(' · ')
}

export type MergeBlockMessageProps = {
  message: MessageSummary
}

export function MergeBlockMessage({ message }: MergeBlockMessageProps) {
  const metadataLine = formatMergeMetadata(message.metadata_json)

  return (
    <Message
      from="assistant"
      className={cn('relative max-w-full border-l-4 border-[#CA8A04] pl-3')}
    >
      <p className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#CA8A04]">
        Merged from branch
      </p>
      {metadataLine.length > 0 ? (
        <p className="mb-2 font-mono text-[15px] font-normal tabular-nums leading-[1.5] text-[#5C6B7A]">
          {metadataLine}
        </p>
      ) : null}
      <MessageContent>
        <MessageResponse>{message.content ?? ''}</MessageResponse>
      </MessageContent>
    </Message>
  )
}
