"""Admin user management without a database: request validation and authentication."""

import uuid
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import settings
from app.core.school_email import email_local_part, next_free_email
from app.main import app
from app.schemas.admin_users import AdminUserCreate, AdminUserUpdate

client = TestClient(app)
USER = f"/api/v1/admin/users/{uuid.uuid4()}"

ENDPOINTS = [
    ("get", "/api/v1/admin/users"),
    ("get", "/api/v1/admin/users/stats"),
    ("get", "/api/v1/admin/users/departments"),
    ("get", "/api/v1/admin/users/email-suggestion?full_name=An"),
    ("post", "/api/v1/admin/users"),
    ("get", "/api/v1/admin/users/import/template"),
    ("post", "/api/v1/admin/users/import/preview"),
    ("post", "/api/v1/admin/users/import"),
    ("get", USER),
    ("patch", USER),
    ("delete", USER),
    ("patch", f"{USER}/role"),
    ("post", f"{USER}/lock"),
    ("post", f"{USER}/unlock"),
    ("post", f"{USER}/reset-password"),
    ("get", f"{USER}/activities"),
    ("get", "/api/v1/admin/roles"),
    ("post", "/api/v1/auth/change-password"),
]


@pytest.mark.parametrize(("method", "path"), ENDPOINTS)
def test_admin_endpoints_require_a_token(method: str, path: str) -> None:
    response = client.request(method, path, json={} if method in ("post", "patch") else None)
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "not_authenticated"


def test_temporary_password_default_is_the_documented_one() -> None:
    assert settings.admin_temp_password.get_secret_value() == "123456789"


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("Nguyễn Văn An", "annv"),
        ("  Đỗ  Thị Ngọc Ánh ", "anhdtn"),
        ("Trần Đức", "duct"),
        ("An", "an"),
        (" - ", ""),
    ],
)
def test_email_local_part_from_vietnamese_name(name: str, expected: str) -> None:
    assert email_local_part(name) == expected


def test_next_free_email_numbers_from_two() -> None:
    assert next_free_email("annv", set()) == "annv@epu.edu.vn"
    assert next_free_email("annv", {"annv@epu.edu.vn"}) == "annv2@epu.edu.vn"
    taken = {"annv@epu.edu.vn", "annv2@epu.edu.vn", "annvh@epu.edu.vn"}
    assert next_free_email("annv", taken) == "annv3@epu.edu.vn"


def _create(**overrides) -> AdminUserCreate:
    data = {"email": "an@epu.edu.vn", "full_name": "Nguyễn Văn An", "role": "STUDENT"}
    return AdminUserCreate.model_validate({**data, **overrides})


def test_create_normalises_blank_optional_fields() -> None:
    user = _create(full_name="  Nguyễn Văn An ", code="  ", department="", gender="")
    assert user.full_name == "Nguyễn Văn An"
    assert user.code is None and user.department is None and user.gender is None


@pytest.mark.parametrize(
    "overrides",
    [
        {"email": "not-an-email"},
        {"email": "a@b"},
        {"full_name": "   "},
        {"role": "officer"},  # UI vocabulary is mapped on the client
        {"gender": "Nam"},
        {"phone": "abc"},
        {"date_of_birth": (date.today() + timedelta(days=1)).isoformat()},
        {"password": "chosen-by-admin"},  # the backend always sets the temporary password
        {"status": "locked"},  # new accounts are active; lock has its own endpoint
    ],
)
def test_create_rejects_invalid_input(overrides: dict) -> None:
    with pytest.raises(ValidationError):
        _create(**overrides)


def test_update_is_partial_and_rejects_nulls_for_required_fields() -> None:
    update = AdminUserUpdate.model_validate({"department": "Khoa Điện"})
    assert update.model_fields_set == {"department"}
    for field in ("email", "full_name"):
        with pytest.raises(ValidationError):
            AdminUserUpdate.model_validate({field: None})
    for forbidden in ({"role": "ADMIN"}, {"status": "active"}, {"password_hash": "x"}):
        with pytest.raises(ValidationError):
            AdminUserUpdate.model_validate(forbidden)
