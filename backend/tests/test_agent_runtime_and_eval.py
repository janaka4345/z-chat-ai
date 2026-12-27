from __future__ import annotations

from typing import Any

import langchain_openai
import pytest
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

from app.services.agent_runtime import AgentRuntime, set_agent_runtime
from app.settings import Settings
from eval.summarization import __main__ as eval_main
from eval.summarization import runner as eval_runner


class _ToolAwareFakeChatModel(GenericFakeChatModel):
    """Fake LangChain chat model compatible with deepagents' bind_tools() call."""

    def bind_tools(self, tools: Any, **kwargs: Any) -> _ToolAwareFakeChatModel:
        return self


async def test_agent_runtime_routes_stream_and_summarize_through_deepagents(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    model_init_calls: list[dict[str, Any]] = []
    fake_model = _ToolAwareFakeChatModel(
        messages=iter(
            [
                AIMessage(content="Hello, world!"),
                AIMessage(content="Concise summary of prior context."),
            ]
        )
    )

    def _fake_chat_openai(**kwargs: Any) -> _ToolAwareFakeChatModel:
        model_init_calls.append(kwargs)
        return fake_model

    monkeypatch.setattr(langchain_openai, "ChatOpenAI", _fake_chat_openai)

    settings = Settings.model_construct(
        openai_model="gpt-4o-mini",
        openai_api_key="test-key",
    )
    runtime = AgentRuntime(settings=settings)

    tokens = [
        token
        async for token in runtime.stream_completion(
            [
                {"role": "system", "content": "Be helpful."},
                {"role": "user", "content": "Say hello"},
            ]
        )
    ]
    assert "".join(tokens) == "Hello, world!"
    assert len(tokens) > 1

    summary = await runtime.summarize("User: Hello\nAssistant: Hi there!")
    assert summary == "Concise summary of prior context."

    # create_agent() should instantiate and cache the deepagents runnable once.
    assert len(model_init_calls) == 1
    assert model_init_calls[0] == {
        "model": "gpt-4o-mini",
        "api_key": "test-key",
    }


def test_eval_cli_parser_default_and_live_flag() -> None:
    parser = eval_main.build_parser()
    assert parser.parse_args([]).live is False
    assert parser.parse_args(["--live"]).live is True


async def test_eval_runner_stub_and_live_wiring(
    tmp_path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    baseline_report_path = tmp_path / "summarization-baseline.json"
    live_report_path = tmp_path / "summarization-live.json"
    monkeypatch.setattr(eval_runner, "REPORT_PATH", baseline_report_path)
    monkeypatch.setattr(eval_runner, "LIVE_REPORT_PATH", live_report_path)

    stub_report = await eval_runner.run_all(live=False)
    assert stub_report["mode"] == "stub"
    assert stub_report["overall_pass"] is True
    assert len(stub_report["fixtures"]) == 10
    assert baseline_report_path.exists()
    assert not live_report_path.exists()

    live_calls: list[str] = []

    async def _recording_live_summarize(text: str) -> str:
        live_calls.append(text)
        return await eval_runner.stub_summarize(text)

    set_agent_runtime(AgentRuntime(summarize_fn=_recording_live_summarize))
    try:
        live_report = await eval_runner.run_all(live=True)
    finally:
        set_agent_runtime(None)

    assert live_report["mode"] == "live"
    assert live_report["overall_pass"] is True
    assert len(live_calls) == 10
    assert live_report_path.exists()
