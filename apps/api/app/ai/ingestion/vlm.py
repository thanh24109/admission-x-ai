"""Gemini reads a page image into Markdown (architecture doc §3.1, §3.3, §11.1; Task 3).

1. **Page pass.** The rendered page (or the JPG/PNG) goes to Gemini with a JSON schema: a list of
   blocks in reading order (heading, paragraph, list, table, other), each with its bounding box
   and an `unclear` flag. Multi-column pages and infographics are read block by block, so a
   heading stays with its own content.
2. **Region pass.** Blocks Gemini marked unclear (small or blurred text) are cropped from the
   source image, enlarged and read again on their own, a few per page.
3. **Compose.** Blocks become Markdown: headings, paragraphs, lists, tables (merged cells and
   uneven rows are flagged for the reviewer, not fixed).

A reply that is not valid JSON for the schema is asked again once; then the page fails and the
reviewer sees it. Nothing is invented: Gemini is told to write `[?]` for unreadable text, and a
schema-valid reply is still only a draft for the ADMIN review (HITL 1).

No network here: the caller passes `generate(model, system=…, prompt=…, image=…, schema=…)`
(app.ai.vlm.gemini.GeminiClient.generate_json) and a ModelPool.
"""

from __future__ import annotations

import io
import json
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Any, Literal

from PIL import Image
from pydantic import BaseModel, Field, ValidationError, field_validator

from app.ai.ingestion.models import (
    WARN_MERGED_CELLS,
    WARN_TABLE_SHAPE,
    WARN_VLM_NO_TEXT,
    WARN_VLM_UNCLEAR,
)
from app.ai.vlm.gemini import parse_json
from app.ai.vlm.pool import AllModelsBusy, ImagePart, ModelPool, Switch, VlmRejected

# Images larger than this (long side, px) are scaled down before they are sent.
MAX_IMAGE_SIDE = 3072
# A cropped region is enlarged until its long side reaches this, at most 3x.
REGION_TARGET_SIDE = 1600
REGION_MARGIN = 0.02
# Regions covering more of the page than this are not worth a second pass.
MAX_REGION_AREA = 0.5
BAD_OUTPUT_RETRIES = 1

SYSTEM_PROMPT = (
    "Bạn là công cụ chép lại văn bản (OCR) cho tài liệu hành chính và tài liệu hướng dẫn của một "
    "trường đại học Việt Nam. Chỉ chép đúng chữ nhìn thấy trong ảnh: giữ nguyên dấu tiếng Việt, "
    "chữ hoa, số, ngày tháng, số và ký hiệu văn bản, đơn vị, dấu câu. Không dịch, không tóm tắt, "
    "không sửa chính tả, không diễn giải, không thêm bất kỳ nội dung nào không có trong ảnh, "
    "không đoán chữ bị che, mờ hoặc bị cắt. Chữ không đọc được thì ghi [?] đúng vị trí và đặt "
    "unclear=true cho khối đó."
)

PAGE_PROMPT = """Chép toàn bộ chữ trên trang này thành danh sách khối, đúng thứ tự đọc.
Thứ tự đọc: từ trên xuống dưới; trang nhiều cột thì đọc hết cột trái rồi mới sang cột phải; \
infographic thì đọc theo từng khối nội dung, tiêu đề của khối đi liền ngay trước nội dung của \
khối đó, không trộn nội dung giữa các khối.
Loại khối:
- heading: tiêu đề (tên văn bản, Chương, Mục, Điều, Phụ lục, tiêu đề của một khối infographic). \
level 1 cho tiêu đề lớn nhất trên trang, 2 và 3 cho các cấp nhỏ hơn.
- paragraph: đoạn văn; nối các dòng chỉ bị ngắt do hết chiều ngang thành một đoạn.
- list: danh sách gạch đầu dòng hoặc đánh số; mỗi mục là một phần tử của items, giữ nguyên ký \
hiệu đánh số (1., a), -, +) ở đầu mục; ordered=true nếu đánh số.
- table: bảng; rows là các hàng từ trên xuống, mỗi hàng là các ô từ trái sang phải; header_rows \
là số hàng tiêu đề. Ô gộp: ghi nội dung vào ô đầu tiên, các ô bị gộp vào nó để chuỗi rỗng, và \
đặt merged_cells=true. Không bỏ hàng hay cột, không tính lại hoặc làm tròn số liệu.
- other: chữ trong hình, con dấu, chữ ký, ghi chú bên lề, tiêu đề đầu trang hoặc chân trang.
Không chép số trang. Ảnh chụp, hình minh họa, biểu tượng không có chữ thì bỏ qua, không mô tả.
region: hộp bao của khối [x1, y1, x2, y2], tính theo tỉ lệ 0 đến 1 của chiều rộng và chiều cao \
ảnh.
Trang không có chữ nào thì trả về blocks rỗng."""

REGION_PROMPT = """Ảnh này là một vùng được cắt và phóng to từ một trang tài liệu, vì chữ ở đây \
nhỏ hoặc mờ. Chép lại chính xác toàn bộ chữ trong vùng này thành danh sách khối, theo đúng các \
quy tắc như khi chép cả trang (heading, paragraph, list, table, other). Chỉ chép chữ đọc được \
chắc chắn; chữ vẫn không đọc được thì ghi [?] và đặt unclear=true. Có thể bỏ trống region."""

_STRING = {"type": "STRING"}
# Every content field is required: Gemini's structured output tends to fill only the required
# fields, and with `text`/`rows` optional the flash models returned blocks without any text
# (QĐ 543, 2026-11-02). Fields a block does not use are sent empty ("" or []).
_BLOCK_SCHEMA: dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "type": {
            "type": "STRING",
            "enum": ["heading", "paragraph", "list", "table", "other"],
        },
        "level": {"type": "INTEGER", "description": "Cấp tiêu đề 1-3; 0 nếu không phải heading."},
        "text": {
            "type": "STRING",
            "description": (
                "Toàn bộ chữ của khối, chép nguyên văn. heading/paragraph/other: nội dung khối. "
                "list: câu dẫn trước danh sách (nếu có). table: tên hoặc chú thích bảng (nếu có)."
            ),
        },
        "items": {
            "type": "ARRAY",
            "items": _STRING,
            "description": "list: từng mục của danh sách, chép nguyên văn. Khối khác: [].",
        },
        "ordered": {"type": "BOOLEAN"},
        "rows": {
            "type": "ARRAY",
            "items": {"type": "ARRAY", "items": _STRING},
            "description": "table: các hàng, mỗi hàng là nội dung các ô. Khối khác: [].",
        },
        "header_rows": {"type": "INTEGER", "description": "table: số hàng tiêu đề; khối khác: 0."},
        "merged_cells": {"type": "BOOLEAN"},
        "unclear": {"type": "BOOLEAN"},
        "region": {
            "type": "ARRAY",
            "items": {"type": "NUMBER"},
            "description": "Hộp bao [x1, y1, x2, y2] theo tỉ lệ 0-1 của ảnh.",
        },
    },
    "required": ["type", "text", "items", "rows", "unclear", "region"],
    "propertyOrdering": [
        "type",
        "level",
        "text",
        "items",
        "ordered",
        "header_rows",
        "rows",
        "merged_cells",
        "unclear",
        "region",
    ],
}
PAGE_SCHEMA: dict[str, Any] = {
    "type": "OBJECT",
    "properties": {"blocks": {"type": "ARRAY", "items": _BLOCK_SCHEMA}},
    "required": ["blocks"],
}


# --- reply validation -------------------------------------------------------------------------


class Block(BaseModel):
    type: Literal["heading", "paragraph", "list", "table", "other"]
    level: int | None = None
    text: str = ""
    items: list[str] = Field(default_factory=list)
    ordered: bool = False
    rows: list[list[str]] = Field(default_factory=list)
    header_rows: int = 1
    merged_cells: bool = False
    unclear: bool = False
    region: tuple[float, float, float, float] | None = None

    @field_validator("region", mode="before")
    @classmethod
    def _region(cls, value: Any) -> Any:
        """[x1, y1, x2, y2] in 0..1; a 0..1000 box (Gemini's habit) is scaled; junk is dropped."""
        if not isinstance(value, list | tuple) or len(value) != 4:
            return None
        try:
            box = [float(v) for v in value]
        except (TypeError, ValueError):
            return None
        if max(box) > 1.5:
            box = [v / 1000 for v in box]
        x1, y1, x2, y2 = (min(max(v, 0.0), 1.0) for v in box)
        if x2 <= x1 or y2 <= y1:
            return None
        return (x1, y1, x2, y2)

    @property
    def is_empty(self) -> bool:
        return not (
            self.text.strip()
            or any(i.strip() for i in self.items)
            or any(c.strip() for row in self.rows for c in row)
        )

    @property
    def area(self) -> float:
        if self.region is None:
            return 1.0
        x1, y1, x2, y2 = self.region
        return (x2 - x1) * (y2 - y1)


class PageOut(BaseModel):
    blocks: list[Block] = Field(default_factory=list)


def parse_page(text: str) -> PageOut:
    """Raises ValueError (bad JSON) or ValidationError (wrong shape)."""
    data = parse_json(text)
    if isinstance(data, list):  # a bare list of blocks
        data = {"blocks": data}
    return PageOut.model_validate(data)


# --- compose ----------------------------------------------------------------------------------


def _cell(text: str) -> str:
    """One table cell: line breaks inside the cell become <br>, pipes are escaped."""
    lines = [" ".join(line.split()) for line in text.splitlines() if line.strip()]
    return "<br>".join(lines).replace("|", "\\|")


def _table(block: Block, warnings: list[str]) -> str:
    rows = [row for row in block.rows if any(cell.strip() for cell in row)]
    if not rows:
        return ""
    width = max(len(row) for row in rows)
    if any(len(row) != width for row in rows):
        warnings.append(WARN_TABLE_SHAPE)
    if block.merged_cells:
        warnings.append(WARN_MERGED_CELLS)
    cells = [[_cell(c) for c in row] + [""] * (width - len(row)) for row in rows]
    lines = ["| " + " | ".join(cells[0]) + " |", "|" + " --- |" * width]
    lines += ["| " + " | ".join(row) + " |" for row in cells[1:]]
    return "\n".join(lines)


def _block_markdown(block: Block, warnings: list[str]) -> str:
    text = block.text.strip()
    if block.type == "heading":
        level = min(max(block.level or 1, 1), 3)
        # "#" is the document title in the draft: page headings start at "##".
        return f"{'#' * (level + 1)} {' '.join(text.split())}" if text else ""
    if block.type == "list":
        items = [" ".join(i.split()) for i in block.items if i.strip()]
        lead = f"{text}\n\n" if text else ""
        return lead + "\n".join(f"- {item}" for item in items) if items else text
    if block.type == "table":
        table = _table(block, warnings)
        return f"{text}\n\n{table}" if text and table else table or text
    return text


def compose_markdown(blocks: list[Block]) -> tuple[str, list[str]]:
    """Markdown of the page and its warning codes."""
    warnings: list[str] = []
    parts: list[str] = []
    for block in blocks:
        if block.is_empty:
            continue
        markdown = _block_markdown(block, warnings)
        if markdown:
            parts.append(markdown)
        if block.unclear or "[?]" in markdown:
            warnings.append(WARN_VLM_UNCLEAR)
    if not parts:
        warnings.append(WARN_VLM_NO_TEXT)
    return "\n\n".join(parts), list(dict.fromkeys(warnings))


# --- images -----------------------------------------------------------------------------------


def _encode(image: Image.Image, prefer_png: bool) -> ImagePart:
    buffer = io.BytesIO()
    if prefer_png:
        image.save(buffer, format="PNG", optimize=True)
        return ImagePart(buffer.getvalue(), "image/png")
    image.convert("RGB").save(buffer, format="JPEG", quality=92)
    return ImagePart(buffer.getvalue(), "image/jpeg")


def prepare_image(data: bytes) -> ImagePart:
    """A JPG/PNG ready to send: as is when small enough, scaled down otherwise."""
    with Image.open(io.BytesIO(data)) as image:
        fmt = (image.format or "").upper()
        if max(image.size) <= MAX_IMAGE_SIDE and fmt in ("PNG", "JPEG"):
            return ImagePart(data, "image/png" if fmt == "PNG" else "image/jpeg")
        image.load()
        scaled = image.copy()
    scaled.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
    if scaled.mode not in ("RGB", "RGBA", "L"):
        scaled = scaled.convert("RGBA" if "A" in scaled.mode else "RGB")
    return _encode(scaled, prefer_png=fmt == "PNG")


def crop_region(image: ImagePart, region: tuple[float, float, float, float]) -> ImagePart:
    """The region with a small margin, enlarged so small text is easier to read."""
    with Image.open(io.BytesIO(image.data)) as source:
        width, height = source.size
        x1, y1, x2, y2 = region
        box = (
            max(int((x1 - REGION_MARGIN) * width), 0),
            max(int((y1 - REGION_MARGIN) * height), 0),
            min(int((x2 + REGION_MARGIN) * width), width),
            min(int((y2 + REGION_MARGIN) * height), height),
        )
        crop = source.crop(box)
        crop.load()
    long_side = max(crop.size)
    scale = min(REGION_TARGET_SIDE / long_side, 3.0) if long_side else 1.0
    if scale > 1.0:
        crop = crop.resize(
            (round(crop.width * scale), round(crop.height * scale)), Image.Resampling.LANCZOS
        )
    if crop.mode not in ("RGB", "RGBA", "L"):
        crop = crop.convert("RGB")
    return _encode(crop, prefer_png=True)


# --- reader -----------------------------------------------------------------------------------


class VlmPageFailed(Exception):
    """Gemini could not read this page; it is marked failed with `code`."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass
class PageReading:
    markdown: str
    warnings: list[str]
    model: str
    switches: list[Switch] = field(default_factory=list)
    rereads: int = 0
    reread_models: set[str] = field(default_factory=set)


class GeminiPageReader:
    def __init__(
        self,
        # generate(model, *, system, prompt, image, schema) -> JSON text
        generate: Callable[..., Awaitable[str]],
        pool: ModelPool,
        *,
        max_rereads: int = 4,
    ) -> None:
        self._generate = generate
        self._pool = pool
        self._max_rereads = max_rereads

    async def _ask(self, image: ImagePart, prompt: str) -> tuple[PageOut, str, list[Switch]]:
        switches: list[Switch] = []
        for _attempt in range(1 + BAD_OUTPUT_RETRIES):
            try:
                reply = await self._pool.generate(
                    lambda model: self._generate(
                        model,
                        system=SYSTEM_PROMPT,
                        prompt=prompt,
                        image=image,
                        schema=PAGE_SCHEMA,
                    )
                )
            except VlmRejected as exc:
                raise VlmPageFailed(exc.code, exc.message) from exc
            switches.extend(reply.switches)
            try:
                return parse_page(reply.text), reply.model, switches
            except (ValueError, ValidationError, json.JSONDecodeError):
                continue
        raise VlmPageFailed("vlm_bad_output", "Gemini trả về dữ liệu không đúng cấu trúc.")

    async def read(self, image: ImagePart) -> PageReading:
        """Read one page. AllModelsBusy / VlmAuthError propagate; VlmPageFailed for this page."""
        page, model, switches = await self._ask(image, PAGE_PROMPT)
        blocks = list(page.blocks)
        reading = PageReading("", [], model, switches)

        unclear = [
            i
            for i, block in enumerate(blocks)
            if block.unclear and block.region is not None and block.area <= MAX_REGION_AREA
        ][: self._max_rereads]
        replaced: dict[int, list[Block]] = {}
        for index in unclear:
            try:
                crop = crop_region(image, blocks[index].region)  # type: ignore[arg-type]
                again, again_model, again_switches = await self._ask(crop, REGION_PROMPT)
            except (VlmPageFailed, AllModelsBusy, OSError, ValueError):
                # Keep the first reading of this block (still flagged unclear).
                continue
            reading.switches.extend(again_switches)
            reading.rereads += 1
            reading.reread_models.add(again_model)
            found = [block for block in again.blocks if not block.is_empty]
            if found:
                replaced[index] = found

        final: list[Block] = []
        for i, block in enumerate(blocks):
            final.extend(replaced.get(i, [block]))
        reading.markdown, reading.warnings = compose_markdown(final)
        return reading
