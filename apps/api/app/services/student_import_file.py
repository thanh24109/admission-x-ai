"""Excel side of the student import: reading the uploaded list, writing the template and the
hand-over file. No database access (services/student_import_service.py decides what to create).
"""

from __future__ import annotations

import io
import re
import zipfile
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.worksheet import Worksheet

from app.core.slug import remove_accents

MAX_IMPORT_BYTES = 5 * 1024 * 1024
MAX_IMPORT_ROWS = 1000
# An .xlsx is a zip archive: refuse one that unpacks to far more than a student list needs.
MAX_UNPACKED_BYTES = 60 * 1024 * 1024
HEADER_SEARCH_ROWS = 10

# field -> (template header, width, accepted headers without accents, spaces or punctuation)
COLUMNS: dict[str, tuple[str, int, tuple[str, ...]]] = {
    "full_name": ("Họ và tên *", 28, ("hovaten", "hoten", "tensinhvien", "hotensinhvien")),
    "code": ("Mã sinh viên *", 18, ("masinhvien", "masv", "mssv", "madinhdanh")),
    "email": ("Email trường", 28, ("emailtruong", "email", "emailcoquantruong")),
    "phone": ("Số điện thoại", 18, ("sodienthoai", "sdt", "dienthoai")),
    "department": ("Khoa", 28, ("khoa", "donvi", "donvikhoaphongban", "khoadonvi")),
    "class_name": ("Lớp", 16, ("lop", "lopsinhhoat", "tenlop")),
    "academic_year": ("Niên khóa", 16, ("nienkhoa", "khoahoc")),
    "date_of_birth": ("Ngày sinh", 16, ("ngaysinh", "ngaythangnamsinh")),
    "gender": ("Giới tính", 12, ("gioitinh", "phai")),
}
REQUIRED = ("full_name", "code")
_FIELD_OF_HEADER = {alias: field for field, (_, _, names) in COLUMNS.items() for alias in names}


class ImportFileProblem(ValueError):
    """The file as a whole cannot be used; the message is shown to the administrator."""


@dataclass(frozen=True)
class SheetRow:
    number: int  # row number as Excel shows it
    values: dict[str, Any]  # field -> text, or date for a date_of_birth that could be read


def _header_key(value: Any) -> str:
    return re.sub(r"[^a-z0-9]", "", remove_accents(str(value or "")).lower())


def _text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    return " ".join(str(value).split())


def _phone(value: Any) -> str:
    text = _text(value)
    # Excel drops the leading zero of a number typed into a numeric cell.
    if isinstance(value, int | float) and len(text) == 9:
        return f"0{text}"
    return text


def _birth_date(value: Any) -> date | str:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = _text(value)
    for pattern in ("%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(text, pattern).date()
        except ValueError:
            continue
    return text


def _cell(field: str, value: Any) -> Any:
    if field == "phone":
        return _phone(value)
    if field == "date_of_birth":
        return _birth_date(value)
    return _text(value)


def read_students(data: bytes) -> list[SheetRow]:
    """Rows of the first sheet, blank ones skipped. Raises ImportFileProblem."""
    if len(data) > MAX_IMPORT_BYTES:
        raise ImportFileProblem("File vượt quá 5 MB.")
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            unpacked = sum(item.file_size for item in archive.infolist())
        if unpacked > MAX_UNPACKED_BYTES:
            raise ImportFileProblem("Nội dung file quá lớn. Hãy dùng file mẫu của hệ thống.")
        book = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    except ImportFileProblem:
        raise
    except Exception as exc:  # openpyxl raises many types for damaged files
        raise ImportFileProblem(
            "Không đọc được file. Hãy dùng file Excel định dạng .xlsx."
        ) from exc
    try:
        if not book.worksheets:
            raise ImportFileProblem("File không có trang tính nào.")
        return _read_sheet(book.worksheets[0])
    except ImportFileProblem:
        raise
    except Exception as exc:  # rows are parsed lazily, so damage may show up only here
        raise ImportFileProblem("File Excel bị lỗi, không đọc được nội dung.") from exc
    finally:
        book.close()


def _read_sheet(sheet) -> list[SheetRow]:
    sheet.reset_dimensions()  # the declared size is wrong in files written by some tools
    columns: dict[int, str] = {}
    rows: list[SheetRow] = []
    for number, cells in enumerate(sheet.iter_rows(values_only=True), start=1):
        if not columns:
            found: dict[int, str] = {}
            for index, value in enumerate(cells):
                field = _FIELD_OF_HEADER.get(_header_key(value))
                if field and field not in found.values():
                    found[index] = field
            if all(field in found.values() for field in REQUIRED):
                columns = found
            elif number >= HEADER_SEARCH_ROWS:
                break
            continue
        values = {
            field: _cell(field, cells[index] if index < len(cells) else None)
            for index, field in columns.items()
        }
        if not any(values.values()):
            continue
        if len(rows) >= MAX_IMPORT_ROWS:
            raise ImportFileProblem(
                f"File có hơn {MAX_IMPORT_ROWS} sinh viên. Hãy chia thành nhiều file."
            )
        rows.append(SheetRow(number=number, values=values))
    if not columns:
        raise ImportFileProblem(
            "Không tìm thấy dòng tiêu đề có cột “Họ và tên” và “Mã sinh viên”. "
            "Hãy dùng file mẫu của hệ thống."
        )
    if not rows:
        raise ImportFileProblem("File chưa có sinh viên nào.")
    return rows


def _write_header(sheet: Worksheet, headers: list[tuple[str, int]]) -> None:
    for index, (title, width) in enumerate(headers, start=1):
        cell = sheet.cell(row=1, column=index, value=title)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="0866F5")
        cell.alignment = Alignment(vertical="center")
        sheet.column_dimensions[cell.column_letter].width = width
    sheet.row_dimensions[1].height = 22
    sheet.freeze_panes = "A2"


def _to_bytes(book: Workbook) -> bytes:
    buffer = io.BytesIO()
    book.save(buffer)
    return buffer.getvalue()


def build_template() -> bytes:
    """Empty list plus a guide sheet. Examples stay in the guide so they are never imported."""
    book = Workbook()
    sheet = book.active
    sheet.title = "Danh sách sinh viên"
    _write_header(sheet, [(title, width) for title, width, _ in COLUMNS.values()])
    fields = list(COLUMNS)
    for row in range(2, MAX_IMPORT_ROWS + 2):
        for field in ("code", "phone", "academic_year", "date_of_birth"):
            # Text keeps leading zeros and stops Excel from swapping day and month.
            sheet.cell(row=row, column=fields.index(field) + 1).number_format = "@"
    gender = DataValidation(type="list", formula1='"Nam,Nữ,Khác"', allow_blank=True)
    letter = sheet.cell(row=1, column=fields.index("gender") + 1).column_letter
    gender.add(f"{letter}2:{letter}{MAX_IMPORT_ROWS + 1}")
    sheet.add_data_validation(gender)

    guide = book.create_sheet("Hướng dẫn")
    _write_header(guide, [("Cột", 20), ("Cách điền", 80), ("Ví dụ", 28)])
    for line in (
        ("Họ và tên *", "Bắt buộc.", "Nguyễn Văn An"),
        ("Mã sinh viên *", "Bắt buộc, không trùng với tài khoản đã có.", "SV20230001"),
        (
            "Email trường",
            "Để trống thì hệ thống tự tạo theo họ tên; trùng thì thêm số 2, 3...",
            "annv@epu.edu.vn",
        ),
        ("Số điện thoại", "Không bắt buộc.", "0987654321"),
        ("Khoa", "Không bắt buộc.", "Khoa Công nghệ thông tin"),
        ("Lớp", "Không bắt buộc.", "DCTT16A"),
        ("Niên khóa", "Không bắt buộc.", "2023 - 2027"),
        ("Ngày sinh", "Không bắt buộc, dạng ngày/tháng/năm.", "14/03/2005"),
        ("Giới tính", "Không bắt buộc: Nam, Nữ hoặc Khác.", "Nam"),
        (f"Tối đa {MAX_IMPORT_ROWS} sinh viên mỗi file.", "", ""),
    ):
        guide.append(line)
    return _to_bytes(book)


def build_accounts_file(accounts: list[dict[str, str]], temporary_password: str) -> bytes:
    """Sign-in details of the created accounts, for handing over to the students."""
    book = Workbook()
    sheet = book.active
    sheet.title = "Tài khoản sinh viên"
    _write_header(
        sheet,
        [
            ("STT", 6),
            ("Họ và tên", 28),
            ("Mã sinh viên", 18),
            ("Lớp", 16),
            ("Email đăng nhập", 30),
            ("Mật khẩu tạm", 18),
        ],
    )
    for index, account in enumerate(accounts, start=1):
        sheet.cell(row=index + 1, column=1, value=index)
        texts = (
            account["full_name"],
            account["code"],
            account["class_name"],
            account["email"],
            temporary_password,
        )
        for column, text in enumerate(texts, start=2):
            cell = sheet.cell(row=index + 1, column=column, value=text)
            # Always text: a value starting with "=" must not become a formula.
            cell.data_type = "s"
            cell.number_format = "@"
    return _to_bytes(book)
