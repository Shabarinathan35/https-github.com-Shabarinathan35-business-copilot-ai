"""LLM provider interface. Default: Ollama running an open-weights model locally."""
import json
import re
from typing import Protocol

import httpx

from app.core.config import settings


class LLMProvider(Protocol):
    name: str
    model: str

    def complete(self, system: str, user: str) -> str: ...


class OllamaProvider:
    name = "ollama"

    def __init__(self, url: str | None = None, model: str | None = None):
        self.url = (url or settings.ollama_url).rstrip("/")
        self.model = model or settings.ollama_model

    def complete(self, system: str, user: str) -> str:
        r = httpx.post(
            f"{self.url}/api/chat",
            json={
                "model": self.model,
                "stream": False,
                "options": {"temperature": 0.1},
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
            },
            timeout=180,
        )
        r.raise_for_status()
        return r.json()["message"]["content"]


class FakeProvider:
    """Deterministic provider for tests and offline demos."""
    name = "fake"
    model = "fake-1"

    def __init__(self, sql: str = "SELECT SUM(amount) AS total FROM orders", answer: str | None = None):
        self.sql, self.answer = sql, answer

    def complete(self, system: str, user: str) -> str:
        if "Return ONLY JSON" in system:
            return json.dumps({"sql": self.sql})
        return self.answer or "Based on the data: " + user[-200:]


def get_provider() -> LLMProvider:
    if settings.llm_provider == "fake":
        return FakeProvider()
    return OllamaProvider()


def extract_json(text: str) -> dict:
    m = re.search(r"\{.*\}", text, re.S)
    if not m:
        raise ValueError("No JSON in model output")
    return json.loads(m.group(0))
