"""What the first page of an uploaded document says about it: number, date, kind.

A suggestion for the review screen, which the ADMIN confirms or corrects: the number and date of
a scanned regulation are often handwritten and misread. `doc_code` follows the corpus's codes
("qd-1835", "tb-2314", "hd-3730").
Pure: no I/O.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from datetime import date

from app.db.models import DocumentType

# "Số: 1835/QĐ-ĐHĐL", "Số 2314 /TB-ĐHĐL", "số 3730/HD-ĐHĐL"
_NUMBER = re.compile(
    # "Số: 1835/QĐ-ĐHĐL" of the header; capital S, so "Quyết định số 4010/QĐ-BCT" is not taken.
    r"\bS[ốô]\s*:?\s*(\d{1,5})\s*/\s*([A-Za-zĐđ]{1,5})\s*[-–]\s*([A-Za-zĐđ]{2,8})"
)
# The header ends where the legal grounds start: numbers and dates after it are other documents'.
_GROUNDS = re.compile(r"^\s*Căn\s+cứ\b", re.MULTILINE | re.IGNORECASE)
_DATE = re.compile(r"ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})", re.IGNORECASE)
_KINDS = (
    (
        re.compile(r"^\s*(?:QUYẾT ĐỊNH|QUY ĐỊNH|QUY CHẾ|THÔNG BÁO|KẾ HOẠCH)\b", re.MULTILINE),
        "regulation",
    ),
    (re.compile(r"^\s*(?:HƯỚNG DẪN|CẨM NANG)\b", re.MULTILINE), "guide"),
    (re.compile(r"^\s*(?:ĐƠN\b|MẪU\b|GIẤY\b|PHIẾU\b|BẢN ĐĂNG KÝ|TỜ KHAI)", re.MULTILINE), "form"),
)
# Words of a title that say what the document is when its header says nothing.
_TITLE_KINDS = (
    (re.compile(r"^(?:đơn|mẫu|giấy|phiếu|tờ khai|bản đăng ký)\b", re.IGNORECASE), "form"),
    (re.compile(r"^(?:hướng dẫn|cẩm nang)\b", re.IGNORECASE), "guide"),
    (
        re.compile(r"^(?:quy định|quy chế|quyết định|thông báo|kế hoạch)\b", re.IGNORECASE),
        "regulation",
    ),
)


@dataclass(frozen=True)
class DocumentInfo:
    issuing_number: str | None = None  # "1835/QĐ-ĐHĐL"
    doc_code: str | None = None  # "qd-1835"
    issued_on: date | None = None
    doc_type: DocumentType | None = None


def code_of(issuing_number: str | None) -> str | None:
    """Code of a number, like the corpus's: "1835/QĐ-ĐHĐL" gives "qd-1835"."""
    if not issuing_number:
        return None
    match = re.match(r"\s*(\d{1,5})\s*/\s*([^\W\d_]{1,5})", issuing_number)
    if not match:
        return None
    kind = match.group(2).lower().replace("đ", "d")
    kind = unicodedata.normalize("NFD", kind).encode("ascii", "ignore").decode()
    return f"{kind}-{int(match.group(1))}" if kind else None


def guess(first_pages: str, title: str = "") -> DocumentInfo:
    head = first_pages[:4000]
    grounds = _GROUNDS.search(head)
    if grounds:
        head = head[: grounds.start()]
    number = None
    match = _NUMBER.search(head)
    if match:
        number = f"{int(match.group(1))}/{match.group(2).upper()}-{match.group(3).upper()}"
    issued = None
    for found in _DATE.finditer(head):
        try:
            issued = date(int(found.group(3)), int(found.group(2)), int(found.group(1)))
            break
        except ValueError:
            continue
    kind = next((value for pattern, value in _KINDS if pattern.search(head)), None)
    if kind is None:
        kind = next(
            (value for pattern, value in _TITLE_KINDS if pattern.match(title.strip())), None
        )
    return DocumentInfo(number, code_of(number), issued, DocumentType(kind) if kind else None)
