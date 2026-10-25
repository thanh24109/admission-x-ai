"""Slug generation, search matching and request validation for document categories (no DB)."""

import uuid

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.slug import SLUG_MAX_LENGTH, SLUG_PATTERN, remove_accents, slugify
from app.db.models import DocumentCategory
from app.main import app
from app.schemas.document_categories import DocumentCategoryCreate, DocumentCategoryUpdate
from app.services.document_category_service import matches, search_key

client = TestClient(app)
BASE = "/api/v1/document-categories"


@pytest.mark.parametrize(
    ("name", "slug"),
    [
        ("Quy chế đào tạo", "quy-che-dao-tao"),
        ("Học phí & học bổng", "hoc-phi-hoc-bong"),
        ("ĐIỀU KIỆN TỐT NGHIỆP", "dieu-kien-tot-nghiep"),
        ("  Lịch   học_thi -- 2025/2026 ", "lich-hoc-thi-2025-2026"),
        ("Rèn luyện (khen thưởng)", "ren-luyen-khen-thuong"),
        ("Ứng dụng AI", "ung-dung-ai"),
        ("!!!", ""),
        ("😀", ""),
    ],
)
def test_slugify(name: str, slug: str) -> None:
    assert slugify(name) == slug
    assert slug == "" or SLUG_PATTERN.match(slug)


def test_slugify_handles_composed_and_decomposed_input_alike() -> None:
    import unicodedata

    name = "Thủ tục hành chính"
    assert slugify(unicodedata.normalize("NFD", name)) == slugify(name) == "thu-tuc-hanh-chinh"


def test_slugify_caps_length_on_a_word_boundary() -> None:
    slug = slugify("học phần " * 30)
    assert len(slug) <= SLUG_MAX_LENGTH
    assert not slug.endswith("-") and SLUG_PATTERN.match(slug)


def test_remove_accents_maps_d_with_stroke() -> None:
    assert remove_accents("Đại học Điện lực") == "Dai hoc Dien luc"


def _category(name: str, slug: str, description: str = "") -> DocumentCategory:
    return DocumentCategory(id=uuid.uuid4(), name=name, slug=slug, description=description)


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("hoc phi", True),  # without accents
        ("HỌC PHÍ", True),  # case
        ("học   bổng", True),  # extra spaces
        ("hoc-phi", True),  # slug form
        ("miễn giảm", True),  # description
        ("tot nghiep", False),
        ("   ", True),
    ],
)
def test_search_matches_name_slug_and_description(query: str, expected: bool) -> None:
    category = _category("Học phí & học bổng", "hoc-phi-hoc-bong", "Mức thu học phí, miễn giảm...")
    assert matches(category, query) is expected


def test_search_key_sorts_vietnamese_names_by_letter() -> None:
    names = ["Thủ tục", "Học phí", "Đào tạo", "Ác", "Khác"]
    assert sorted(names, key=search_key) == ["Ác", "Đào tạo", "Học phí", "Khác", "Thủ tục"]


def test_create_rejects_a_client_slug_and_blank_names() -> None:
    with pytest.raises(ValidationError):
        DocumentCategoryCreate.model_validate({"name": "Mới", "slug": "tu-chon"})
    with pytest.raises(ValidationError):
        DocumentCategoryCreate.model_validate({"name": "   "})
    assert DocumentCategoryCreate.model_validate({"name": " A   B "}).name == "A B"


def test_update_is_partial() -> None:
    update = DocumentCategoryUpdate.model_validate({"description": "Mới"})
    assert update.model_fields_set == {"description"}
    for bad in ({"name": None}, {"description": None}, {"slug": "x"}):
        with pytest.raises(ValidationError):
            DocumentCategoryUpdate.model_validate(bad)


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("get", BASE),
        ("get", f"{BASE}/slug-preview?name=abc"),
        ("get", f"{BASE}/{uuid.uuid4()}"),
        ("post", BASE),
        ("patch", f"{BASE}/{uuid.uuid4()}"),
        ("delete", f"{BASE}/{uuid.uuid4()}"),
    ],
)
def test_endpoints_require_a_token(method: str, path: str) -> None:
    response = client.request(method, path, json={} if method in ("post", "patch") else None)
    assert response.status_code == 401
