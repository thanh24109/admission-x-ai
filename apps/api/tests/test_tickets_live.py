"""Support tickets on a real database (docs/tickets/PLAN.md): the whole lifecycle, who sees what,
forwarding between units, automatic closing and attachments (fake storage).

Real PostgreSQL (AUTH_TEST_DATABASE_URL, see conftest.py); no model is called.
"""

from __future__ import annotations

import uuid

import pytest
from conftest import requires_test_db
from fake_storage import FakeStorage, pdf_bytes
from test_admin_users_live import _token

from app.api import deps
from app.core.roles import RoleCode
from app.main import app

pytestmark = [pytest.mark.anyio, requires_test_db]

TICKETS = "/api/v1/tickets"
STAFF = "/api/v1/staff/tickets"


def _new(**overrides) -> dict:
    payload = {
        "request_type": "hoc_vu.phuc_khao",
        "subject": "Xin phúc khảo môn Giải tích 1",
        "body": "Em thấy điểm thi cuối kỳ thấp hơn nhiều so với bài làm, em xin phúc khảo.",
        "fields": {"hoc_ky": "HK1 2026-2027", "ma_hoc_phan": "MA101", "ngay_thi": "2027-01-05"},
        "idempotency_key": uuid.uuid4().hex,
    }
    payload.update(overrides)
    return payload


@pytest.fixture
def storage():
    fake = FakeStorage()

    async def override():
        yield fake

    app.dependency_overrides[deps.get_ticket_storage] = override
    yield fake
    app.dependency_overrides.pop(deps.get_ticket_storage, None)


async def test_ticket_lifecycle_between_a_student_and_the_unit(api) -> None:
    client, _db = api
    student = await _token(client, RoleCode.STUDENT)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)  # Học vụ
    it = await _token(client, RoleCode.IT_SUPPORT)  # Trung tâm CNTT

    catalog = (await client.get(f"{TICKETS}/catalog", headers=student)).json()
    assert {u["code"] for u in catalog["units"]} == {"ctsv", "hoc_vu", "cntt"}

    # Missing required field: refused with the field named.
    bad = await client.post(TICKETS, json=_new(fields={"hoc_ky": "HK1"}), headers=student)
    assert bad.status_code == 422 and bad.json()["detail"]["code"] == "ticket_invalid"
    assert "mã học phần" in bad.json()["detail"]["message"]

    payload = _new()
    created = await client.post(TICKETS, json=payload, headers=student)
    assert created.status_code == 201, created.text
    ticket = created.json()
    assert ticket["code"].startswith("TK-") and ticket["status"] == "open"
    assert ticket["unit_code"] == "hoc_vu" and ticket["unit_name"] == "Học vụ"
    # Same idempotency key: the first ticket, no copy.
    again = await client.post(TICKETS, json=payload, headers=student)
    assert again.status_code == 200 and again.json()["id"] == ticket["id"]
    tid = ticket["id"]

    # Staff create no tickets; students reach no queue.
    assert (await client.post(TICKETS, json=_new(), headers=staff)).status_code == 403
    assert (await client.get(STAFF, headers=student)).status_code == 403

    # Học vụ sees it; Trung tâm CNTT does not.
    queue = (await client.get(STAFF, headers=staff)).json()
    assert [t["id"] for t in queue["items"]] == [tid]
    assert queue["items"][0]["student"]["full_name"]
    assert (await client.get(f"{STAFF}/{tid}", headers=it)).status_code == 404

    taken = (await client.post(f"{STAFF}/{tid}/assign", headers=staff)).json()
    assert taken["status"] == "in_progress" and taken["assignee"]

    note = await client.post(
        f"{STAFF}/{tid}/messages",
        json={"body": "Kiểm tra lại bài thi", "action": "note"},
        headers=staff,
    )
    assert note.status_code == 200
    asked = await client.post(
        f"{STAFF}/{tid}/messages",
        json={"body": "Em gửi giúp ảnh phiếu điểm.", "action": "request_info"},
        headers=staff,
    )
    assert asked.json()["status"] == "waiting_student"

    listed = (await client.get(TICKETS, headers=student)).json()["items"][0]
    assert listed["unread"] is True
    seen = (await client.get(f"{TICKETS}/{tid}", headers=student)).json()
    # The internal note never reaches the student.
    assert [m["body"] for m in seen["messages"]] == ["Em gửi giúp ảnh phiếu điểm."]
    assert all(e["event"] != "note_added" for e in seen["events"])
    assert (await client.get(TICKETS, headers=student)).json()["items"][0]["unread"] is False

    replied = await client.post(
        f"{TICKETS}/{tid}/messages", json={"body": "Em gửi kèm phiếu điểm ạ."}, headers=student
    )
    assert replied.json()["status"] == "in_progress"

    answered = await client.post(
        f"{STAFF}/{tid}/messages",
        json={"body": "Đã nhận đơn, kết quả phúc khảo có sau 10 ngày.", "action": "reply"},
        headers=staff,
    )
    assert answered.json()["status"] == "answered"
    notes = (await client.get(f"{TICKETS}/notifications", headers=student)).json()
    assert notes["unread"] >= 1 and notes["items"][0]["ticket_code"] == ticket["code"]

    closed = await client.post(f"{TICKETS}/{tid}/close", json={"satisfaction": 5}, headers=student)
    assert closed.json()["status"] == "closed" and closed.json()["satisfaction"] == 5
    late = await client.post(f"{TICKETS}/{tid}/messages", json={"body": "?"}, headers=student)
    assert late.status_code == 409


async def test_forwarding_moves_the_ticket_to_the_other_queue(api) -> None:
    client, _db = api
    student = await _token(client, RoleCode.STUDENT)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    it = await _token(client, RoleCode.IT_SUPPORT)
    admin = await _token(client, RoleCode.ADMIN)

    tid = (
        await client.post(
            TICKETS,
            json=_new(
                request_type="hoc_vu.dang_ky_hoc_phan",
                subject="Không đăng ký được học phần",
                body="Hệ thống báo lỗi 500 mỗi khi em bấm đăng ký học phần.",
                fields={"hoc_ky": "HK2 2026-2027", "ma_hoc_phan": "IT201"},
            ),
            headers=student,
        )
    ).json()["id"]

    moved = await client.post(
        f"{STAFF}/{tid}/forward",
        json={"unit_code": "cntt", "reason": "Lỗi kỹ thuật của hệ thống đăng ký"},
        headers=staff,
    )
    assert moved.status_code == 200, moved.text
    assert moved.json()["unit_code"] == "cntt" and moved.json()["request_type"] == "cntt.khac"
    assert moved.json()["status"] == "open" and moved.json()["assignee"] is None

    assert (await client.get(f"{STAFF}/{tid}", headers=staff)).status_code == 404
    assert (await client.get(f"{STAFF}/{tid}", headers=it)).status_code == 200
    assert tid in [t["id"] for t in (await client.get(STAFF, headers=admin)).json()["items"]]
    stats = (await client.get(f"{STAFF}/stats", headers=it)).json()
    assert stats["units"] == ["cntt"] and stats["unassigned"] == 1

    student_view = (await client.get(f"{TICKETS}/{tid}", headers=student)).json()
    assert student_view["unit_name"] == "Trung tâm Công nghệ thông tin"
    forwarded = [e for e in student_view["events"] if e["event"] == "forwarded"]
    assert forwarded and forwarded[0]["data"]["reason"] == "Lỗi kỹ thuật của hệ thống đăng ký"


async def test_answered_tickets_close_by_themselves(api) -> None:
    client, db = api
    student = await _token(client, RoleCode.STUDENT)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    tid = (await client.post(TICKETS, json=_new(), headers=student)).json()["id"]
    await client.post(
        f"{STAFF}/{tid}/messages", json={"body": "Đã xử lý.", "action": "reply"}, headers=staff
    )
    await db.conn.execute(
        "update support_tickets set resolved_at = now() - interval '8 days' where id = $1",
        uuid.UUID(tid),
    )
    listed = (await client.get(TICKETS, headers=student)).json()["items"]
    assert listed[0]["status"] == "closed"


async def test_attachments_are_private_to_the_ticket(api, storage) -> None:
    client, _db = api
    student = await _token(client, RoleCode.STUDENT)
    staff = await _token(client, RoleCode.ACADEMIC_STAFF)
    it = await _token(client, RoleCode.IT_SUPPORT)
    tid = (await client.post(TICKETS, json=_new(), headers=student)).json()["id"]

    refused = await client.post(
        f"{TICKETS}/{tid}/attachments",
        files={"file": ("anh.png", b"not a png", "image/png")},
        headers=student,
    )
    assert refused.status_code == 422
    uploaded = await client.post(
        f"{TICKETS}/{tid}/attachments",
        files={"file": ("phieu diem.pdf", pdf_bytes("x"), "application/pdf")},
        headers=student,
    )
    assert uploaded.status_code == 201, uploaded.text
    aid = uploaded.json()["id"]
    assert list(storage.objects) == [f"tickets/{tid}/{aid}.pdf"]

    url = await client.get(f"{STAFF}/{tid}/attachments/{aid}/download", headers=staff)
    assert url.status_code == 200 and url.json()["url"].startswith("https://storage.test/")
    other = await client.get(f"{STAFF}/{tid}/attachments/{aid}/download", headers=it)
    assert other.status_code == 404
