"""Ordered list of Gemini models with fallback (decision of 2026-10-29: "model động").

`ModelPool.generate` tries the models in order. A model that answers 429 (quota) is left out
until its quota should be back (the delay Gemini sends, or a default); a model that does not
exist or is overloaded is left out for a while too. When every model is left out the caller gets
`AllModelsBusy` with the shortest wait, and the worker puts the job back in the queue for then
(`RetryLater`, no attempt used). The pool lives as long as the worker, so it remembers which
models are over quota across pages and jobs.

Errors carry codes and short messages of our own, never the prompt or the reply.
"""

from __future__ import annotations

import time
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass, field
from typing import Any

# How long a model is left out when Gemini does not say.
DEFAULT_QUOTA_COOLDOWN = 60.0
UNAVAILABLE_COOLDOWN = 30.0  # 5xx, timeout: overloaded for a moment
MISSING_MODEL_COOLDOWN = 3600.0  # 404: wrong name in GEMINI_VLM_MODELS, or retired


@dataclass(frozen=True)
class ImagePart:
    """An image sent to the model."""

    data: bytes
    mime_type: str


class VlmError(Exception):
    """Base error of a VLM call. `code` goes to job logs and page warnings."""

    code = "vlm_error"

    def __init__(self, message: str = "") -> None:
        super().__init__(message or self.code)
        self.message = message or self.code


class VlmAuthError(VlmError):
    """The API key is missing, invalid or not allowed: no model will work."""

    code = "gemini_auth"


class VlmQuotaExceeded(VlmError):
    """429 / RESOURCE_EXHAUSTED for this model."""

    code = "gemini_quota"

    def __init__(self, message: str = "", retry_after: float | None = None) -> None:
        super().__init__(message)
        self.retry_after = retry_after


class VlmModelUnavailable(VlmError):
    """This model cannot answer now (404 unknown model, 5xx, timeout): try the next one."""

    code = "gemini_unavailable"

    def __init__(self, message: str = "", *, missing: bool = False) -> None:
        super().__init__(message)
        self.missing = missing


class VlmRejected(VlmError):
    """The request for this input was refused (400, safety block, empty reply).

    Trying another model rarely helps; the page is marked failed and the reviewer sees it.
    """

    code = "gemini_rejected"


class AllModelsBusy(VlmError):
    """Every model rests for now (quota, overload): the job waits `retry_after` seconds."""

    code = "gemini_quota"

    def __init__(
        self,
        retry_after: float,
        switches: Sequence[Switch] = (),
        reasons: Sequence[str] = (),
    ) -> None:
        super().__init__("Mọi model Gemini đang hết hạn mức hoặc quá tải.")
        self.retry_after = retry_after
        self.switches = tuple(switches)
        # Why each model rests ("quota" / "unavailable" / "missing"), for the job log.
        self.reasons = tuple(reasons)


class NoUsableModel(VlmError):
    """Every model of GEMINI_VLM_MODELS answered 404 (wrong name, or retired for this key).

    A configuration error: waiting does not help, the list has to be changed.
    """

    code = "gemini_models_unavailable"

    def __init__(self, models: Sequence[str], switches: Sequence[Switch] = ()) -> None:
        super().__init__(
            "Không model nào trong GEMINI_VLM_MODELS dùng được với khóa API này "
            f"({', '.join(models)}): sai tên hoặc model đã ngừng."
        )
        self.models = tuple(models)
        self.switches = tuple(switches)


@dataclass(frozen=True)
class Switch:
    """A model that was skipped during a call, for the job log."""

    model: str
    reason: str  # "quota" | "unavailable" | "missing"


@dataclass(frozen=True)
class PoolReply:
    text: Any
    model: str
    switches: tuple[Switch, ...] = ()


@dataclass
class ModelPool:
    models: Sequence[str]
    clock: Callable[[], float] = time.monotonic
    _resting_until: dict[str, float] = field(default_factory=dict)
    _rest_reason: dict[str, str] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if not self.models:
            raise ValueError("GEMINI_VLM_MODELS is empty")

    def available(self) -> list[str]:
        now = self.clock()
        return [m for m in self.models if self._resting_until.get(m, 0.0) <= now]

    def _rest(self, model: str, seconds: float, reason: str) -> None:
        self._resting_until[model] = self.clock() + max(seconds, 1.0)
        self._rest_reason[model] = reason

    async def generate(self, call: Callable[[str], Awaitable[Any]]) -> PoolReply:
        """Run `call(model)` on the first model that answers.

        Raises NoUsableModel when every model answered 404, AllModelsBusy when every model rests
        for another reason, VlmAuthError / VlmRejected as they come.
        """
        switches: list[Switch] = []
        for model in self.available():
            try:
                text = await call(model)
            except VlmQuotaExceeded as exc:
                self._rest(model, exc.retry_after or DEFAULT_QUOTA_COOLDOWN, "quota")
                switches.append(Switch(model, "quota"))
                continue
            except VlmModelUnavailable as exc:
                reason = "missing" if exc.missing else "unavailable"
                self._rest(
                    model, MISSING_MODEL_COOLDOWN if exc.missing else UNAVAILABLE_COOLDOWN, reason
                )
                switches.append(Switch(model, reason))
                continue
            return PoolReply(text, model, tuple(switches))
        reasons = [self._rest_reason.get(m, "unavailable") for m in self.models]
        if all(reason == "missing" for reason in reasons):
            raise NoUsableModel(self.models, switches)
        # Models that do not exist are left out of the wait: they will not come back.
        now = self.clock()
        waits = [
            self._resting_until.get(m, now) - now
            for m, reason in zip(self.models, reasons, strict=True)
            if reason != "missing"
        ]
        raise AllModelsBusy(max(min(waits), 1.0), switches, reasons)
