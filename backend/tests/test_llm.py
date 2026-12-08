from unittest.mock import MagicMock

from app.ai.llm import FakeProvider, OllamaProvider, OpenAICompatibleProvider, get_provider
from app.core.config import settings
from app.core.database import _normalize_db_url


def test_normalize_db_url_converts_postgres_schemes():
    assert _normalize_db_url("postgres://u:p@host/db") == "postgresql+psycopg://u:p@host/db"
    assert _normalize_db_url("postgresql://u:p@host/db") == "postgresql+psycopg://u:p@host/db"
    assert _normalize_db_url("postgresql+psycopg://u:p@host/db") == "postgresql+psycopg://u:p@host/db"
    assert _normalize_db_url("sqlite:///./copilot.db") == "sqlite:///./copilot.db"


def test_get_provider_selects_configured_provider(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "fake")
    assert isinstance(get_provider(), FakeProvider)

    monkeypatch.setattr(settings, "llm_provider", "openai")
    assert isinstance(get_provider(), OpenAICompatibleProvider)

    monkeypatch.setattr(settings, "llm_provider", "ollama")
    assert isinstance(get_provider(), OllamaProvider)


def test_openai_compatible_provider_complete(monkeypatch):
    captured = {}
    mock_resp = MagicMock()
    mock_resp.json.return_value = {"choices": [{"message": {"content": '{"sql": "SELECT 1"}'}}]}

    def fake_post(url, headers, json, timeout):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        return mock_resp

    monkeypatch.setattr("app.ai.llm.httpx.post", fake_post)
    provider = OpenAICompatibleProvider(
        base_url="https://api.groq.com/openai/v1/",
        api_key="test-key",
        model="llama-3.3-70b-versatile",
    )
    out = provider.complete("sys prompt", "user prompt")

    assert out == '{"sql": "SELECT 1"}'
    assert captured["url"] == "https://api.groq.com/openai/v1/chat/completions"
    assert captured["headers"]["Authorization"] == "Bearer test-key"
    assert captured["json"]["model"] == "llama-3.3-70b-versatile"
    assert captured["json"]["messages"] == [
        {"role": "system", "content": "sys prompt"},
        {"role": "user", "content": "user prompt"},
    ]
