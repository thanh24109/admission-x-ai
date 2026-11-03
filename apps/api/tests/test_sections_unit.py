"""Sections, chunks and curated Markdown of a reviewed draft (no DB, no network)."""

from __future__ import annotations

from app.ai.ingestion.sections import (
    MAX_CHARS,
    chunk_sections,
    curated_markdown,
    split_sections,
)

DRAFT = """# Hướng dẫn học bổng

<!-- page: 1 -->

Thông báo chung về học bổng năm 2026.

## Học bổng khuyến khích học tập

### Điều kiện

- Điểm trung bình từ 3,2 trở lên.
- Điểm rèn luyện loại tốt.

### Mức học bổng

<!-- page: 2 -->

| Loại | Mức |
| --- | --- |
| Xuất sắc | 13.000.000 đồng |

## Hủy bỏ học bổng
"""


def test_sections_follow_headings_pages_and_parents() -> None:
    sections = split_sections(DRAFT)
    assert [(s.heading, s.level, s.parents, s.source_pages) for s in sections] == [
        ("", 0, [], [1]),
        ("Điều kiện", 2, ["Học bổng khuyến khích học tập"], [1]),
        ("Mức học bổng", 2, ["Học bổng khuyến khích học tập"], [2]),
    ]
    # A heading with no text of its own is not a section, but stays in its children's path.
    assert sections[1].path == "Học bổng khuyến khích học tập › Điều kiện"
    assert sections[2].content.startswith("| Loại | Mức |")
    assert [s.section_no for s in sections] == [1, 2, 3]


def test_short_sections_are_one_chunk_with_their_heading_path() -> None:
    chunks = chunk_sections(split_sections(DRAFT))
    assert len(chunks) == 3
    assert chunks[1].embedding_text.startswith(
        "Học bổng khuyến khích học tập › Điều kiện\n\n- Điểm trung bình"
    )
    assert chunks[2].source_pages == [2]


def test_long_sections_split_at_paragraphs_and_tables_keep_their_header() -> None:
    rows = "\n".join(
        f"| {i} | Tiêu chí số {i} về ý thức học tập và rèn luyện | 5 |" for i in range(80)
    )
    paragraph = "Sinh viên phải hoàn thành đầy đủ nghĩa vụ học tập trong học kỳ. " * 12
    markdown = f"## Phụ lục\n\n{paragraph}\n\n{paragraph}\n\n| TT | Nội dung | Điểm |\n| --- | --- | --- |\n{rows}"
    chunks = chunk_sections(split_sections(markdown))
    assert len(chunks) > 3
    assert all(len(chunk.content) <= MAX_CHARS for chunk in chunks)
    tables = [chunk.content for chunk in chunks if "| --- |" in chunk.content]
    assert len(tables) >= 2
    assert all(table.startswith("| TT | Nội dung | Điểm |") for table in tables)
    # No row is lost or cut.
    joined = "\n".join(tables)
    assert all(f"| {i} | Tiêu chí số {i} " in joined for i in range(80))


def test_curated_markdown_restores_the_kept_headings() -> None:
    sections = split_sections(DRAFT)
    markdown = curated_markdown("Hướng dẫn học bổng", [sections[1]])
    assert (
        markdown
        == "# Hướng dẫn học bổng\n\n### Điều kiện\n\n- Điểm trung bình từ 3,2 trở lên.\n- Điểm rèn luyện loại tốt.\n"
    )
