"""Static checks for support tickets (no DB): Alembic 0014 ↔ ORM, catalogue ↔ intents and units,
field validation and the attachment checks (docs/tickets/PLAN.md)."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from app.ai.intents import get_registry
from app.core.roles import RoleCode
from app.db.models import (
    AuthorRole,
    SupportTicket,
    SupportTicketAttachment,
    SupportTicketEvent,
    SupportTicketMessage,
    SupportUnit,
    SupportUnitMember,
    TicketEvent,
    TicketKind,
    TicketOrigin,
    TicketPriority,
    TicketStatus,
)
from app.services.tickets import get_catalog, load_catalog
from app.services.tickets.catalog import TicketCatalogError
from app.services.tickets.service import AttachmentRejected, check_attachment

SQL = (
    Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0014_support_tickets.sql"
).read_text(encoding="utf-8")
LOWER = re.sub(r"--[^\n]*", "", SQL).lower()


def _table_columns(table: str) -> set[str]:
    block = re.search(rf"create table if not exists {table} \((.*?)\n\);", LOWER, re.DOTALL)
    assert block, table
    return {
        match.group(1)
        for line in block.group(1).splitlines()
        if (match := re.match(r"\s+(\w+)\s+(?:uuid|int|text|jsonb|boolean|timestamptz)\b", line))
    }


def _check_values(constraint: str) -> set[str]:
    block = re.search(rf"add constraint {constraint}\s+check \((.*?)\);", LOWER, re.DOTALL)
    assert block, constraint
    return set(re.findall(r"'(\w+)'", block.group(1)))


@pytest.mark.parametrize(
    "model",
    [
        SupportUnit,
        SupportUnitMember,
        SupportTicket,
        SupportTicketMessage,
        SupportTicketEvent,
        SupportTicketAttachment,
    ],
)
def test_tables_match_the_models(model) -> None:
    assert _table_columns(model.__tablename__) == set(model.__table__.columns.keys())


def test_check_constraints_match_the_enums() -> None:
    assert _check_values("support_tickets_status_chk") == {s.value for s in TicketStatus}
    assert _check_values("support_tickets_kind_chk") == {k.value for k in TicketKind}
    assert _check_values("support_tickets_priority_chk") == {p.value for p in TicketPriority}
    assert _check_values("support_tickets_origin_chk") == {o.value for o in TicketOrigin}
    assert _check_values("support_ticket_messages_author_role_chk") == {r.value for r in AuthorRole}
    assert _check_values("support_ticket_events_event_chk") == {e.value for e in TicketEvent}


def test_seeded_units_match_the_catalogue() -> None:
    seeded = re.findall(r"\('([a-z_]+)', '([^']+)', (true|false)\)", LOWER)
    catalog = get_catalog()
    assert {code for code, _, _ in seeded} == set(catalog.units)
    defaults = [code for code, _, default in seeded if default == "true"]
    assert defaults == [catalog.default_unit]


def test_new_tables_are_closed_to_the_data_api() -> None:
    for table in (
        "support_units",
        "support_unit_members",
        "support_tickets",
        "support_ticket_messages",
        "support_ticket_events",
        "support_ticket_attachments",
    ):
        assert f"alter table {table} enable row level security" in LOWER


# --- Catalogue ---------------------------------------------------------------------------------


def test_catalogue_intents_exist_in_the_intent_registry() -> None:
    registry = get_registry()
    for request_type in get_catalog().types.values():
        for intent in request_type.intents:
            assert registry.get(intent) is not None, (request_type.id, intent)


def test_every_unit_has_staff_and_a_fallback_type() -> None:
    catalog = get_catalog()
    assert catalog.units_for_role(RoleCode.STUDENT_AFFAIRS.value) == ["ctsv"]
    assert catalog.units_for_role(RoleCode.ACADEMIC_STAFF.value) == ["hoc_vu"]
    assert catalog.units_for_role(RoleCode.IT_SUPPORT.value) == ["cntt"]
    assert catalog.units_for_role(RoleCode.ADMIN.value) == list(catalog.units)
    assert catalog.units_for_role(RoleCode.STUDENT.value) == []
    for unit in catalog.units:
        assert catalog.get(f"{unit}.khac") is not None


def test_confidential_types_are_marked() -> None:
    catalog = get_catalog()
    assert catalog.get("ctsv.tu_van_ca_nhan").confidential
    assert not catalog.get("cntt.wifi").confidential


def test_fields_are_checked_and_extra_keys_dropped() -> None:
    phuc_khao = get_catalog().get("hoc_vu.phuc_khao")
    cleaned = phuc_khao.clean_fields(
        {"hoc_ky": " HK1 2026-2027 ", "ma_hoc_phan": "IT101", "ngay_thi": "2027-01-05", "x": 1}
    )
    assert cleaned == {"hoc_ky": "HK1 2026-2027", "ma_hoc_phan": "IT101", "ngay_thi": "2027-01-05"}
    with pytest.raises(ValueError, match="mã học phần"):
        phuc_khao.clean_fields({"hoc_ky": "HK1", "ngay_thi": "2027-01-05"})
    with pytest.raises(ValueError, match="ngày"):
        phuc_khao.clean_fields({"hoc_ky": "HK1", "ma_hoc_phan": "IT101", "ngay_thi": "5/1"})


def test_select_and_number_fields() -> None:
    giay = get_catalog().get("ctsv.giay_xac_nhan")
    assert giay.clean_fields({"muc_dich": "Vay vốn ngân hàng", "so_ban": "2"}) == {
        "muc_dich": "Vay vốn ngân hàng",
        "so_ban": 2,
    }
    with pytest.raises(ValueError, match="lựa chọn"):
        giay.clean_fields({"muc_dich": "Đi du lịch", "so_ban": 1})
    with pytest.raises(ValueError, match="ngoài khoảng"):
        giay.clean_fields({"muc_dich": "Vay vốn ngân hàng", "so_ban": 50})


def test_a_broken_catalogue_is_refused(tmp_path) -> None:
    bad = tmp_path / "catalog.yaml"
    bad.write_text(
        "version: 1\ndefault_sla_hours: 48\ndefault_unit: x\n"
        "units: [{code: x, name: X}]\n"
        "types: [{id: y.khac, unit: x, kind: inquiry, label: Khác}]\n",
        encoding="utf-8",
    )
    with pytest.raises(TicketCatalogError, match="phải bắt đầu bằng x"):
        load_catalog(bad)


# --- Attachments -------------------------------------------------------------------------------


def test_attachments_are_checked_by_extension_and_content() -> None:
    assert check_attachment("loi.png", b"\x89PNG\r\n\x1a\n...") == "image/png"
    assert check_attachment("don.pdf", b"%PDF-1.7 ...") == "application/pdf"
    with pytest.raises(AttachmentRejected, match="PDF, JPG hoặc PNG"):
        check_attachment("virus.exe", b"MZ")
    with pytest.raises(AttachmentRejected, match="không khớp"):
        check_attachment("anh.jpg", b"%PDF-1.7")
    with pytest.raises(AttachmentRejected, match="rỗng"):
        check_attachment("anh.jpg", b"")
