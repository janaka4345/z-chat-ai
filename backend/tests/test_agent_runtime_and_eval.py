from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest

from app.services.agent_runtime import AgentRuntime, set_agent_runtime
from eval.summarization import __main__ as eval_main
from eval.summarization import runner as eval_runner


class _FakeDeepAgent:
    def __init__(self, *, stream_deltas: list[str], summary_text: str) -> None:
        self._stream_deltas = stream_deltas
        self._summary_text = summary_text
        self.stream_calls: list[dict[str, Any]] = []
        self.invoke_calls: list[dict[str, Any]] = []

    async def astream_events(self, payload: dict[str, Any], *, version: str = "v2"):
        self.stream_calls.append({"payload": payload, "version": version})
        yield {"event": "on_chain_start", "data": {}}
        for delta in self._stream_deltas:
            yield {
                "event": "on_chat_model_stream",
                "data": {"chunk": SimpleNamespace(content=delta)},
            }
        yield {"event": "on_chain_end", "data": {}}

    async def ainvoke(self, payload: dict[str, Any]) -> dict[str, Any]:
        self.invoke_calls.append(payload)
        return {"messages": [SimpleNamespace(content=self._summary_text)]}


async def test_agent_runtime_routes_stream_and_summarize_through_create_agent(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_agent = _FakeDeepAgent(
        stream_deltas=["Hello", ", ", "world!"],
        summary_text="Concise summary of prior context.",
    )
    create_calls = 0
    runtime = AgentRuntime()

    def _fake_create_agent() -> Any:
        nonlocal create_calls
        create_calls += 1
        return fake_agent

    monkeypatch.setattr(runtime, "create_agent", _fake_create_agent)

    tokens = [
        token
        async for token in runtime.stream_completion(
            [
                {"role": "system", "content": "Be helpful."},
                {"role": "user", "content": "Say hello"},
            ]
        )
    ]
    assert tokens == ["Hello", ", ", "world!"]
    assert len(fake_agent.stream_calls) == 1
    assert fake_agent.stream_calls[0]["version"] == "v2"
    assert len(fake_agent.stream_calls[0]["payload"]["messages"]) == 2

    summary = await runtime.summarize("User: Hello\nAssistant: Hi there!")
    assert summary == "Concise summary of prior context."
    assert len(fake_agent.invoke_calls) == 1
    assert create_calls == 2


def test_eval_cli_parser_default_and_live_flag() -> None:
    parser = eval_main.build_parser()
    assert parser.parse_args([]).live is False
    assert parser.parse_args(["--live"]).live is True


async def test_eval_runner_stub_and_live_wiring(
    tmp_path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    report_path = tmp_path / "summarization-report.json"
    monkeypatch.setattr(eval_runner, "REPORT_PATH", report_path)

    stub_report = await eval_runner.run_all(live=False)
    assert stub_report["mode"] == "stub"
    assert stub_report["overall_pass"] is True
    assert len(stub_report["fixtures"]) == 10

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
