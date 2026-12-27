"""Student document library: outline building and auth (no database needed)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app
from app.services.library_service import OutlineItem, outline


def test_outline_lists_each_heading_once_at_its_depth():
    chunks = [
        ("Chương I QUY ĐỊNH CHUNG > Điều 1. Phạm vi", "", 2, None),
        ("Chương I QUY ĐỊNH CHUNG > Điều 1. Phạm vi", "", 3, None),  # second piece of Điều 1
        ("Chương I QUY ĐỊNH CHUNG > Điều 2. Giải thích", "", 3, None),
        ("Chương II TỔ CHỨC > Điều 3. Kế hoạch", "", 5, None),
    ]
    assert outline(chunks) == [
        OutlineItem("Chương I QUY ĐỊNH CHUNG", 1, 2),
        OutlineItem("Điều 1. Phạm vi", 2, 2),
        OutlineItem("Điều 2. Giải thích", 2, 3),
        OutlineItem("Chương II TỔ CHỨC", 1, 5),
        OutlineItem("Điều 3. Kế hoạch", 2, 5),
    ]


def test_outline_uses_heading_paths_and_source_pages_of_uploads():
    chunks = [
        ("", "Học bổng › Điều kiện", None, [4, 3]),
        ("", "", None, [5]),  # no label: not an entry
        ("", "Học bổng › Hồ sơ", None, None),
    ]
    assert outline(chunks) == [
        OutlineItem("Học bổng", 1, 3),
        OutlineItem("Điều kiện", 2, 3),
        OutlineItem("Hồ sơ", 2, None),
    ]


def test_library_requires_sign_in():
    client = TestClient(app)
    assert client.get("/api/v1/library/documents").status_code == 401
    response = client.get("/api/v1/library/documents/00000000-0000-0000-0000-000000000001")
    assert response.status_code == 401
