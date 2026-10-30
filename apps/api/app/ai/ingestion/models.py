"""Results of the extraction router: one `PageResult` per page (a DOCX or an image is page 1)."""

from __future__ import annotations

from dataclasses import dataclass, field

from app.db.models import PageKind, PageMethod, PageStatus

# Warning codes stored on document_pages.warnings / document_versions.warnings and shown to the
# ADMIN during the extraction review (HITL 1). Codes only, never document text.
WARN_UNREADABLE_TEXT_LAYER = "unreadable_text_layer"  # text layer present but not Vietnamese
WARN_IMAGES_NOT_READ = "images_not_read"  # a text page also has pictures that were not read
WARN_TABLE_SHAPE = "table_shape_irregular"  # rows with different column counts
WARN_MERGED_CELLS = "merged_cells"  # DOCX table with merged cells: check the Markdown table
WARN_EMBEDDED_IMAGES = "embedded_images"  # DOCX with pictures that were not read
WARN_NEEDS_VLM = "needs_vlm"  # only Gemini can read this page (Task 3)


@dataclass
class PageResult:
    page_no: int
    kind: PageKind
    method: PageMethod
    status: PageStatus
    markdown: str = ""
    model: str | None = None
    warnings: list[str] = field(default_factory=list)

    @property
    def char_count(self) -> int:
        return len(self.markdown)
