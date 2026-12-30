"""Loads and checks the ticket catalogue (catalog.yaml): units and request types.

Runtime configuration like app/ai/intents/registry.yaml: a malformed file raises
`TicketCatalogError` on load instead of routing tickets to the wrong unit later
(docs/tickets/PLAN.md §3.4).
"""

from __future__ import annotations

import re
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.core.roles import RoleCode

CATALOG_PATH = Path(__file__).resolve().parent / "catalog.yaml"

TYPE_ID = re.compile(r"^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$")
FIELD_KEY = re.compile(r"^[a-z][a-z0-9_]*$")
MAX_FIELD_TEXT = 2000

TicketKind = Literal["inquiry", "request", "incident", "confidential"]


class TicketCatalogError(Exception):
    """The ticket catalogue is missing or malformed."""


class FieldSpec(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    key: str
    label: str = Field(min_length=1)
    type: Literal["text", "textarea", "number", "date", "select"]
    required: bool = False
    options: tuple[str, ...] = ()
    placeholder: str | None = None
    min: float | None = None
    max: float | None = None

    def clean(self, value: Any) -> Any:
        """The value to store, or ValueError with a Vietnamese message."""
        if value is None or (isinstance(value, str) and not value.strip()):
            if self.required:
                raise ValueError(f"Cần nhập {self.label.lower()}.")
            return None
        if self.type == "number":
            try:
                number = float(value)
            except (TypeError, ValueError) as exc:
                raise ValueError(f"{self.label} phải là số.") from exc
            if (self.min is not None and number < self.min) or (
                self.max is not None and number > self.max
            ):
                raise ValueError(f"{self.label} nằm ngoài khoảng cho phép.")
            return int(number) if number.is_integer() else number
        text = str(value).strip()
        if len(text) > MAX_FIELD_TEXT:
            raise ValueError(f"{self.label} quá dài.")
        if self.type == "date":
            try:
                return date.fromisoformat(text).isoformat()
            except ValueError as exc:
                raise ValueError(f"{self.label} phải là ngày (YYYY-MM-DD).") from exc
        if self.type == "select" and text not in self.options:
            raise ValueError(f"{self.label}: lựa chọn không hợp lệ.")
        return text


class UnitSpec(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    code: str
    name: str = Field(min_length=1)
    description: str = ""
    roles: tuple[RoleCode, ...] = ()


class RequestType(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str
    unit: str
    kind: TicketKind
    label: str = Field(min_length=1)
    description: str = ""
    intents: tuple[str, ...] = ()
    # What a student writes when they need this done (draft.py); not sent to the web.
    phrases: tuple[str, ...] = ()
    # Shows the emergency note with the draft.
    safety_note: bool = False
    fields: tuple[FieldSpec, ...] = ()
    sla_hours: int | None = Field(default=None, gt=0)
    active: bool = True

    @property
    def confidential(self) -> bool:
        return self.kind == "confidential"

    def clean_fields(self, values: dict[str, Any] | None) -> dict[str, Any]:
        """Only this type's fields, each checked; ValueError lists every problem."""
        values = values or {}
        cleaned: dict[str, Any] = {}
        problems: list[str] = []
        for spec in self.fields:
            try:
                value = spec.clean(values.get(spec.key))
            except ValueError as exc:
                problems.append(str(exc))
                continue
            if value is not None:
                cleaned[spec.key] = value
        if problems:
            raise ValueError(" ".join(problems))
        return cleaned


class Boundary(BaseModel):
    """Phrases that fit types of several units: the chatbot asks which one (PLAN §3.3)."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    phrases: tuple[str, ...] = Field(min_length=1)
    question: str = Field(min_length=1)
    types: tuple[str, ...] = Field(min_length=2)


class _CatalogFile(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: int
    default_sla_hours: int = Field(gt=0)
    default_unit: str
    units: tuple[UnitSpec, ...]
    types: tuple[RequestType, ...]
    boundaries: tuple[Boundary, ...] = ()


class TicketCatalog:
    def __init__(self, data: _CatalogFile) -> None:
        self.default_sla_hours = data.default_sla_hours
        self.default_unit = data.default_unit
        self.units: dict[str, UnitSpec] = {unit.code: unit for unit in data.units}
        self.types: dict[str, RequestType] = {t.id: t for t in data.types}
        self.boundaries = data.boundaries

    def get(self, type_id: str) -> RequestType | None:
        return self.types.get(type_id)

    def active_types(self) -> list[RequestType]:
        return [t for t in self.types.values() if t.active]

    def sla_hours(self, request_type: RequestType) -> int:
        return request_type.sla_hours or self.default_sla_hours

    def units_for_role(self, role: str) -> list[str]:
        """Units whose members include every user of `role` (ADMIN: all units)."""
        if role == RoleCode.ADMIN.value:
            return list(self.units)
        return [code for code, unit in self.units.items() if role in unit.roles]


def _check(data: _CatalogFile) -> list[str]:
    problems: list[str] = []
    units = [unit.code for unit in data.units]
    if len(set(units)) != len(units):
        problems.append("Trùng mã bộ phận")
    if data.default_unit not in units:
        problems.append(f"default_unit {data.default_unit!r} không có trong units")
    seen: set[str] = set()
    for t in data.types:
        if t.id in seen:
            problems.append(f"Trùng mã loại {t.id}")
        seen.add(t.id)
        if not TYPE_ID.match(t.id):
            problems.append(f"Mã loại sai dạng: {t.id}")
        if t.unit not in units:
            problems.append(f"{t.id}: bộ phận {t.unit!r} không tồn tại")
        elif not t.id.startswith(f"{t.unit}."):
            problems.append(f"{t.id}: mã loại phải bắt đầu bằng {t.unit}.")
        keys = [f.key for f in t.fields]
        if len(set(keys)) != len(keys):
            problems.append(f"{t.id}: trùng khóa ô thông tin")
        for spec in t.fields:
            if not FIELD_KEY.match(spec.key):
                problems.append(f"{t.id}: khóa ô sai dạng {spec.key!r}")
            if spec.type == "select" and not spec.options:
                problems.append(f"{t.id}.{spec.key}: ô chọn cần options")
    for boundary in data.boundaries:
        for type_id in boundary.types:
            if type_id not in seen:
                problems.append(f"boundaries: loại {type_id!r} không tồn tại")
    for unit in units:
        if f"{unit}.khac" not in seen:
            problems.append(f"Bộ phận {unit} cần loại {unit}.khac")
    return problems


def load_catalog(path: Path = CATALOG_PATH) -> TicketCatalog:
    try:
        raw = yaml.safe_load(path.read_text(encoding="utf-8"))
        data = _CatalogFile.model_validate(raw)
    except FileNotFoundError as exc:
        raise TicketCatalogError(f"Không tìm thấy {path.name}") from exc
    except yaml.YAMLError as exc:
        raise TicketCatalogError(f"{path.name} không phải YAML hợp lệ: {exc}") from exc
    except ValidationError as exc:
        raise TicketCatalogError(f"Danh mục ticket sai cấu trúc: {exc}") from exc
    problems = _check(data)
    if problems:
        raise TicketCatalogError("; ".join(problems))
    return TicketCatalog(data)


@lru_cache(maxsize=1)
def get_catalog() -> TicketCatalog:
    return load_catalog()
