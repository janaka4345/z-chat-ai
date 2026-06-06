from __future__ import annotations

from collections.abc import AsyncIterator, Awaitable, Callable
from typing import Any

from app.settings import Settings, get_settings

StreamFn = Callable[[list[dict[str, str]]], AsyncIterator[str]]
SummarizeFn = Callable[[str], Awaitable[str]]

_runtime_override: AgentRuntime | None = None


def get_agent_runtime() -> AgentRuntime:
    if _runtime_override is not None:
        return _runtime_override
    return AgentRuntime()


def set_agent_runtime(runtime: AgentRuntime | None) -> None:
    global _runtime_override
    _runtime_override = runtime


class AgentRuntime:
    """OpenAI streaming via deepagents/langchain-openai; injectable for tests."""

    def __init__(
        self,
        *,
        settings: Settings | None = None,
        stream_fn: StreamFn | None = None,
        summarize_fn: SummarizeFn | None = None,
    ) -> None:
        self._settings = settings or get_settings()
        self._stream_fn = stream_fn
        self._summarize_fn = summarize_fn
        self._agent: Any = None

    def create_agent(self) -> Any:
        """Build the deepagents graph (lazy — not needed for ChatOpenAI streaming)."""
        if self._agent is not None:
            return self._agent

        from deepagents import create_deep_agent

        model_name = self._settings.openai_model
        if not model_name.startswith("openai:"):
            model_name = f"openai:{model_name}"
        self._agent = create_deep_agent(model=model_name, tools=[])
        return self._agent

    async def stream_completion(
        self,
        messages: list[dict[str, str]],
    ) -> AsyncIterator[str]:
        if self._stream_fn is not None:
            async for token in self._stream_fn(messages):
                yield token
            return

        from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
        from langchain_openai import ChatOpenAI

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

        model = ChatOpenAI(
            model=self._settings.openai_model,
            api_key=self._settings.openai_api_key,
        )
        async for chunk in model.astream(lc_messages):
            if chunk.content:
                yield str(chunk.content)

    async def summarize(self, text: str) -> str:
        if self._summarize_fn is not None:
            return await self._summarize_fn(text)

        from langchain_core.messages import HumanMessage
        from langchain_openai import ChatOpenAI

        model = ChatOpenAI(
            model=self._settings.openai_model,
            api_key=self._settings.openai_api_key,
        )
        response = await model.ainvoke(
            [
                HumanMessage(
                    content=(
                        "Summarize the following conversation excerpt concisely "
                        "for use as prior context:\n\n"
                        f"{text}"
                    )
                )
            ]
        )
        return str(response.content)
