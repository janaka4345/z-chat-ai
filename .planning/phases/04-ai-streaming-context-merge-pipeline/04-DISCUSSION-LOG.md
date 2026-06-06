# Phase 4 Discussion Log

**Phase:** 4 - AI Streaming, Context & Merge Pipeline  
**Date:** 2026-06-01

## Areas Discussed

### Area 1: Chat + SSE API shape
1. Primary send/stream endpoint  
   - Selected: **Unified send + SSE endpoint** (recommended)
2. Phase 3 stream start/end routes  
   - Selected: **Internal-only support routes** (recommended)
3. SSE event payload shape  
   - Selected: **Minimal JSON token/done events** (recommended)
4. Mid-stream failure behavior  
   - Selected: **Persist partial assistant output + structured completion warning/error** (recommended)

### Area 2: Ancestor context assembly
1. Inherited history scope  
   - Selected: **Path-only ancestry + child turns** (recommended)
2. Included roles  
   - Selected: **System + user + assistant** (recommended)
3. Summarization boundary behavior  
   - Selected: **Summarize oldest prefix only** (recommended)
4. Fallback warning surface  
   - Selected: **Completion warning field + persisted warning metadata** (recommended)

### Area 3: Merge block payload
- User instruction: **Use recommended options for this and all remaining sections.**
- Applied recommended defaults for all Area 3 questions.

### Area 4: Out-of-order merge ordering
- Applied recommended defaults for deterministic canonical ordering and test coverage.

### Area 5: Queue + worker topology
- Applied recommended defaults for durable queue + retry + DLQ visibility.

### Area 6: Agent surface for v1
- Applied recommended defaults for minimal v1 surface through `deepagents` + `langchain-openai`.

## Deferred Ideas
None.
