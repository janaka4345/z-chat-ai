from __future__ import annotations

from collections.abc import AsyncIterator, Awaitable, Callable
from typing import Any

from app.settings import Settings, get_settings

StreamFn = Callable[[list[dict[str, str]]], AsyncIterator[str]]
SummarizeFn = Callable[[str], Awaitable[str]]
TitleFn = Callable[[str, str], Awaitable[str]]

_runtime_override: AgentRuntime | None = None


def get_agent_runtime() -> AgentRuntime:
    if _runtime_override is not None:
        return _runtime_override
    return AgentRuntime()


def set_agent_runtime(runtime: AgentRuntime | None) -> None:
    global _runtime_override
    _runtime_override = runtime


def _extract_text_content(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text", "")))
        return "".join(parts)
    return str(content) if content is not None else ""


def _to_lc_messages(messages: list[dict[str, str]]) -> list[Any]:
    from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

    lc_messages: list[Any] = []
    for message in messages:
        role = message.get("role", "user")
        content = message.get("content", "")
        if role == "system":
            lc_messages.append(SystemMessage(content=content))
        elif role == "assistant":
            lc_messages.append(AIMessage(content=content))
        else:
            lc_messages.append(HumanMessage(content=content))
    return lc_messages


class AgentRuntime:
    """OpenAI streaming and summarization routed through deepagents; injectable for tests."""

    def __init__(
        self,
        *,
        settings: Settings | None = None,
        stream_fn: StreamFn | None = None,
        summarize_fn: SummarizeFn | None = None,
        title_fn: TitleFn | None = None,
    ) -> None:
        self._settings = settings or get_settings()
        self._stream_fn = stream_fn
        self._summarize_fn = summarize_fn
        self._title_fn = title_fn
        self._agent: Any = None

    def create_agent(self) -> Any:
        """Build (and cache) the deepagents LangGraph runnable."""
        if self._agent is not None:
            return self._agent

        from deepagents import create_deep_agent
        from langchain_openai import ChatOpenAI

        model = ChatOpenAI(
            model=self._settings.openai_model,
            api_key=self._settings.openai_api_key,
        )
        self._agent = create_deep_agent(model=model, tools=[])
        return self._agent

    async def stream_completion(
        self,
        messages: list[dict[str, str]],
    ) -> AsyncIterator[str]:
        if self._stream_fn is not None:
            async for token in self._stream_fn(messages):
                yield token
            return

        agent = self.create_agent()
        lc_messages = _to_lc_messages(messages)

        async for event in agent.astream_events(
            {"messages": lc_messages},
            version="v2",
        ):
            if event.get("event") != "on_chat_model_stream":
                continue
            chunk = event.get("data", {}).get("chunk")
            if chunk is None:
                continue
            delta = _extract_text_content(getattr(chunk, "content", None))
            if delta:
                yield delta

    async def summarize(self, text: str) -> str:
        if self._summarize_fn is not None:
            return await self._summarize_fn(text)

        from langchain_core.messages import HumanMessage

        agent = self.create_agent()
        prompt = (
            "Summarize the following conversation excerpt concisely "
            "for use as prior context:\n\n"
            f"{text}"
        )
        result = await agent.ainvoke({"messages": [HumanMessage(content=prompt)]})
        if isinstance(result, dict) and result.get("messages"):
            last_message = result["messages"][-1]
            return _extract_text_content(getattr(last_message, "content", last_message))
        return _extract_text_content(getattr(result, "content", result))

    async def generate_title(self, user_content: str, assistant_content: str) -> str:
        if self._title_fn is not None:
            return await self._title_fn(user_content, assistant_content)

        from langchain_core.messages import HumanMessage

        agent = self.create_agent()
        excerpt = f"User: {user_content[:500]}"
        if assistant_content.strip():
            excerpt += f"\nAssistant: {assistant_content[:500]}"
        prompt = (
            "Write a short, descriptive title (3 to 6 words) for this conversation. "
            "Return only the plain title text with no quotes, markdown, or trailing punctuation.\n\n"
            f"{excerpt}"
        )
        result = await agent.ainvoke({"messages": [HumanMessage(content=prompt)]})
        if isinstance(result, dict) and result.get("messages"):
            last_message = result["messages"][-1]
            return _extract_text_content(getattr(last_message, "content", last_message))
        return _extract_text_content(getattr(result, "content", result))
