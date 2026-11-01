"""/api/v1/knowledge-documents without a database: helpers, validation and auth wiring."""

import uuid

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import app
from app.schemas.knowledge_documents import (
    BulkCategoryChange,
    KnowledgeDocumentUpdate,
    clean_keywords,
)
from app.services.knowledge_document_service import _like_pattern, build_search_text

client = TestClient(app)
BASE = "/api/v1/knowledge-documents"


def test_search_text_ignores_accents_case_and_spacing() -> None:
    text = build_search_text(
        "Quy chế  ĐÀO TẠO", "quy-che.pdf", "Tín chỉ, học phần", ["Đăng ký", "Học vụ"]
    )
    assert text == "quy che dao tao quy-che.pdf tin chi, hoc phan dang ky hoc vu"


def test_like_pattern_escapes_wildcards() -> None:
    assert _like_pattern("50%_a\\b") == "%50\\%\\_a\\\\b%"


def test_keywords_are_trimmed_and_deduplicated() -> None:
    assert clean_keywords([" tín chỉ ", "Tín Chỉ", "", "học  phí"]) == ["tín chỉ", "học phí"]


def test_update_validation() -> None:
    update = KnowledgeDocumentUpdate(title="  Quy   chế  ", keywords=["a", "A", "b"])
    assert update.title == "Quy chế"
    assert update.keywords == ["a", "b"]
    assert update.model_fields_set == {"title", "keywords"}
    for bad in (
        {"title": ""},
        {"title": None},
        {"category_id": None},
        {"keywords": ["x" * 61]},
        {"file_name": "x.pdf"},
    ):
        with pytest.raises(ValidationError):
            KnowledgeDocumentUpdate(**bad)
    with pytest.raises(ValidationError):
        BulkCategoryChange(ids=[], category_id=uuid.uuid4())


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("get", BASE),
        ("get", f"{BASE}/stats"),
        ("get", f"{BASE}/{uuid.uuid4()}"),
        ("post", BASE),
        ("patch", f"{BASE}/{uuid.uuid4()}"),
        ("post", f"{BASE}/bulk/category"),
        ("post", f"{BASE}/{uuid.uuid4()}/reprocess"),
        ("post", f"{BASE}/{uuid.uuid4()}/extract"),
        ("get", f"{BASE}/{uuid.uuid4()}/jobs"),
        ("get", f"{BASE}/{uuid.uuid4()}/versions"),
        ("get", f"{BASE}/{uuid.uuid4()}/extraction"),
        ("get", f"{BASE}/jobs"),
        ("get", f"{BASE}/{uuid.uuid4()}/download"),
        ("delete", f"{BASE}/{uuid.uuid4()}"),
        ("post", f"{BASE}/bulk/delete"),
    ],
)
def test_requires_a_token(method: str, path: str) -> None:
    response = client.request(method, path)
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "not_authenticated"
