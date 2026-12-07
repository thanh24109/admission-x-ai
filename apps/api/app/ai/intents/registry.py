"""Loads and checks the intent catalogue (registry.yaml) and the glossary (glossary.yaml).

Both files are runtime configuration, like docs/ai/phase-1/rulebase-v1.yaml: a malformed file
raises `IntentRegistryError` on load instead of misrouting questions later.
"""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from app.ai.intents.frame import OUT_OF_SCOPE, SYSTEM_GROUP, UNCLEAR, IntentKind

HERE = Path(__file__).resolve().parent
REGISTRY_PATH = HERE / "registry.yaml"
GLOSSARY_PATH = HERE / "glossary.yaml"

INTENT_ID = re.compile(r"^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$")
SLOT_NAME = re.compile(r"^[a-z][a-z0-9_]*$")
PROFILE_FIELDS = ("academic_year", "department", "class_name")


class IntentRegistryError(Exception):
    """The intent catalogue or glossary is missing or malformed."""


class SlotSpec(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    type: Literal["number", "integer", "string"]
    label: str = Field(min_length=1)
    min: float | None = None
    max: float | None = None
    from_profile: Literal["academic_year", "department", "class_name"] | None = None


class IntentSpec(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str
    name: str = Field(min_length=1)
    description: str = Field(min_length=1)
    examples: tuple[str, ...] = Field(min_length=1)
    keywords: tuple[str, ...] = ()
    categories: tuple[str, ...] = ()
    slots: tuple[str, ...] = ()
    required_slots: dict[IntentKind, tuple[str, ...]] = Field(default_factory=dict)
    clarify: str | None = None
    handover: Literal["never", "on_no_evidence", "always"] = "on_no_evidence"
    sensitive: bool = False

    @field_validator("id")
    @classmethod
    def _id(cls, value: str) -> str:
        if not INTENT_ID.match(value):
            raise ValueError(f"mã ý định phải có dạng nhom.ten (chữ thường, số, _): {value!r}")
        return value

    @property
    def group(self) -> str:
        return self.id.split(".", 1)[0]


class _RegistryFile(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: int
    slots: dict[str, SlotSpec]
    groups: dict[str, str]
    intents: list[IntentSpec] = Field(min_length=1)


class _GlossaryTerm(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    student: tuple[str, ...] = Field(min_length=1)
    official: str = Field(min_length=1)


class _GlossaryFile(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: int
    terms: list[_GlossaryTerm]


class IntentRegistry:
    """The checked catalogue: intents by id, the shared slots and the glossary."""

    def __init__(
        self,
        intents: list[IntentSpec],
        slots: dict[str, SlotSpec],
        groups: dict[str, str],
        glossary: list[tuple[tuple[str, ...], str]],
    ) -> None:
        self.intents: dict[str, IntentSpec] = {intent.id: intent for intent in intents}
        self.slots = slots
        self.groups = groups
        # (student phrasings, official term)
        self.glossary = glossary

    def ids(self) -> list[str]:
        return list(self.intents)

    def get(self, intent_id: str) -> IntentSpec | None:
        return self.intents.get(intent_id)

    def name(self, intent_id: str) -> str:
        spec = self.intents.get(intent_id)
        return spec.name if spec else intent_id

    def domain_intents(self) -> list[IntentSpec]:
        """Every intent but the system ones (out of scope, unclear)."""
        return [spec for spec in self.intents.values() if spec.group != SYSTEM_GROUP]


def _read_yaml(path: Path) -> object:
    try:
        return yaml.safe_load(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise IntentRegistryError(f"Không tìm thấy {path.name}") from exc
    except yaml.YAMLError as exc:
        raise IntentRegistryError(f"{path.name} không phải YAML hợp lệ: {exc}") from exc


def _check(data: _RegistryFile) -> list[str]:
    problems: list[str] = []
    for name in data.slots:
        if not SLOT_NAME.match(name):
            problems.append(f"tên slot không hợp lệ: {name!r}")
    seen: set[str] = set()
    for intent in data.intents:
        if intent.id in seen:
            problems.append(f"trùng mã ý định: {intent.id}")
        seen.add(intent.id)
        if intent.group not in data.groups:
            problems.append(f"{intent.id}: nhóm {intent.group!r} chưa khai báo trong groups")
        for slot in intent.slots:
            if slot not in data.slots:
                problems.append(f"{intent.id}: slot {slot!r} chưa khai báo trong slots")
        for kind, required in intent.required_slots.items():
            for slot in required:
                if slot not in intent.slots:
                    problems.append(
                        f"{intent.id}: slot bắt buộc {slot!r} ({kind.value}) không nằm trong slots"
                    )
        if intent.group != SYSTEM_GROUP and not intent.keywords:
            problems.append(f"{intent.id}: cần ít nhất một keyword cho bộ phân loại dự phòng")
    for required_id in (OUT_OF_SCOPE, UNCLEAR):
        if required_id not in seen:
            problems.append(f"thiếu ý định hệ thống {required_id}")
    return problems


def load_registry(
    path: Path = REGISTRY_PATH, glossary_path: Path = GLOSSARY_PATH
) -> IntentRegistry:
    try:
        data = _RegistryFile.model_validate(_read_yaml(path))
        glossary = _GlossaryFile.model_validate(_read_yaml(glossary_path))
    except ValidationError as exc:
        raise IntentRegistryError(f"Cấu hình ý định sai cấu trúc: {exc}") from exc
    problems = _check(data)
    if problems:
        raise IntentRegistryError("Cấu hình ý định không hợp lệ: " + "; ".join(problems))
    return IntentRegistry(
        data.intents,
        data.slots,
        data.groups,
        [(term.student, term.official) for term in glossary.terms],
    )


@lru_cache(maxsize=1)
def get_registry() -> IntentRegistry:
    """The packaged catalogue, loaded once."""
    return load_registry()
