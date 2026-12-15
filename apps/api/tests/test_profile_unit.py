"""Own-profile endpoint: schema, change detection and auth (no database needed)."""

from __future__ import annotations

import re
from datetime import date
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.db.models import User
from app.main import app
from app.schemas.profile import ProfileUpdate
from app.services.profile_service import profile_changes


def _user(**overrides):
    base = {
        "phone": "0123456789",
        "department": "Khoa Công nghệ thông tin",
        "class_name": "D17CNPM1",
        "academic_year": "2022-2027",
        "date_of_birth": date(2004, 1, 1),
        "gender": "male",
        "personal_email": None,
    }
    base.update(overrides)
    return SimpleNamespace(**base)


def test_update_rejects_identity_fields():
    for field in ("full_name", "email", "code", "role"):
        with pytest.raises(ValidationError):
            ProfileUpdate.model_validate({field: "x"})


def test_update_validates_phone_gender_and_birth_date():
    with pytest.raises(ValidationError):
        ProfileUpdate.model_validate({"phone": "abc"})
    with pytest.raises(ValidationError):
        ProfileUpdate.model_validate({"gender": "nam"})
    with pytest.raises(ValidationError):
        ProfileUpdate.model_validate({"date_of_birth": "2999-01-01"})


def test_blank_values_clear_the_field():
    data = ProfileUpdate.model_validate({"phone": "  ", "date_of_birth": ""})
    assert data.phone is None and data.date_of_birth is None
    assert profile_changes(_user(), data) == {"phone": None, "date_of_birth": None}


def test_only_sent_and_changed_fields_count():
    data = ProfileUpdate.model_validate(
        {"class_name": "D17CNPM1", "gender": "female", "department": "Khoa Điện"}
    )
    assert profile_changes(_user(), data) == {"gender": "female", "department": "Khoa Điện"}


def test_profile_requires_a_token():
    client = TestClient(app)
    assert client.get("/api/v1/me/profile").status_code == 401
    assert client.patch("/api/v1/me/profile", json={"phone": "0912345678"}).status_code == 401


def test_personal_email_is_self_editable_and_validated():
    data = ProfileUpdate.model_validate({"personal_email": "  an@gmail.com "})
    assert profile_changes(_user(personal_email=None), data) == {"personal_email": "an@gmail.com"}
    with pytest.raises(ValidationError):
        ProfileUpdate.model_validate({"personal_email": "not-an-email"})
    for field in ("education_level", "training_type", "major"):
        with pytest.raises(ValidationError):
            ProfileUpdate.model_validate({field: "x"})


def test_0015_adds_the_profile_columns_of_the_model():
    sql = (
        Path(__file__).resolve().parents[1] / "migrations" / "sql" / "0015_student_profile.sql"
    ).read_text(encoding="utf-8")
    added = set(re.findall(r"alter table users add column if not exists (\w+)", sql))
    assert added == {"education_level", "training_type", "personal_email"}
    assert added <= set(User.__table__.columns.keys())
    assert "default 'Đại học'" in sql and "default 'Chính quy'" in sql
    assert "major" not in User.__table__.columns
