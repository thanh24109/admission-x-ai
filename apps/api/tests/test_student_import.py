"""Student import without a database: reading the Excel list and checking its rows."""

import io
from datetime import date, datetime

import pytest
from openpyxl import Workbook, load_workbook

from app.services.student_import_file import (
    MAX_IMPORT_ROWS,
    ImportFileProblem,
    build_accounts_file,
    build_template,
    read_students,
)
from app.services.student_import_service import check_rows

HEADER = [
    "Họ và tên *",
    "Mã sinh viên *",
    "Email trường",
    "Số điện thoại",
    "Ngày sinh",
    "Giới tính",
]


def _xlsx(*rows: list) -> bytes:
    book = Workbook()
    for row in rows:
        book.active.append(row)
    buffer = io.BytesIO()
    book.save(buffer)
    return buffer.getvalue()


def _check(*rows: list, emails: set[str] = frozenset(), codes: set[str] = frozenset()):
    return check_rows(
        read_students(_xlsx(HEADER, *rows)), taken_emails=set(emails), taken_codes=set(codes)
    )


def test_reads_numbers_dates_and_skips_blank_rows_and_title() -> None:
    data = _xlsx(
        ["DANH SÁCH SINH VIÊN KHÓA 18"],
        ["STT", "MSSV", "Họ tên", "SĐT", "Ngày sinh"],
        [1, 23810001, "Nguyễn  Văn An", 987654321, datetime(2005, 3, 14)],
        [],
        [2, "23810002", "Lê Bình", "0912 345 678", "01/02/2005"],
    )
    first, second = read_students(data)
    assert first.number == 3 and second.number == 5
    assert first.values == {
        "code": "23810001",
        "full_name": "Nguyễn Văn An",
        "phone": "0987654321",
        "date_of_birth": date(2005, 3, 14),
    }
    assert second.values["date_of_birth"] == date(2005, 2, 1)


@pytest.mark.parametrize(
    "data",
    [
        b"not a zip",
        _xlsx(["Tên", "Lớp"], ["An", "A1"]),
        _xlsx(HEADER),
        _xlsx(HEADER, *[["A", str(i)] for i in range(MAX_IMPORT_ROWS + 1)]),
    ],
    ids=["not-excel", "no-code-column", "empty", "too-many-rows"],
)
def test_unusable_files_are_refused(data: bytes) -> None:
    with pytest.raises(ImportFileProblem):
        read_students(data)


def test_same_names_get_numbered_addresses() -> None:
    rows = _check(
        ["Nguyễn Văn An", "1"],
        ["Nguyễn Văn An", "2"],
        ["Nguyễn Văn An", "3", "annv3@epu.edu.vn"],
        ["Nông Việt An", "4"],
        emails={"annv@epu.edu.vn"},
    )
    assert [row.errors for row in rows] == [[], [], [], []]
    # annv3 is written in the file, so the generated ones skip it.
    assert [row.data.email for row in rows] == [
        "annv2@epu.edu.vn",
        "annv4@epu.edu.vn",
        "annv3@epu.edu.vn",
        "annv5@epu.edu.vn",
    ]
    assert [row.email_generated for row in rows] == [True, True, False, True]


def test_bad_rows_are_explained_and_take_no_address() -> None:
    rows = _check(
        ["Trần Đức", "1", None, "abc", "31/02/2005", "x"],
        ["", "2"],
        ["Trần Đức", None],
        ["Trần Đức", "9"],
        ["Trần Đức", "5", "a@epu.edu.vn"],
        ["Trần Đức", "5", "A@epu.edu.vn"],
        ["Trần Đức", "6", None, None, None, "Nữ"],
        codes={"9"},
    )
    assert len(rows[0].errors) == 3
    assert rows[1].errors == ["Họ và tên bị trống hoặc dài quá 200 ký tự"]
    assert rows[2].errors == ["Thiếu mã sinh viên"]
    assert rows[3].errors == ["Mã sinh viên đã có tài khoản"]
    assert rows[4].errors == []
    assert rows[5].errors == ["Mã sinh viên trùng với dòng 6", "Email trùng với dòng 6"]
    assert rows[6].data.email == "duct@epu.edu.vn" and rows[6].data.gender == "female"


def test_template_is_readable_and_has_no_sample_student() -> None:
    with pytest.raises(ImportFileProblem, match="chưa có sinh viên"):
        read_students(build_template())


def test_accounts_file_never_contains_formulas() -> None:
    account = {"full_name": "=1+1", "code": "001", "class_name": "", "email": "a@epu.edu.vn"}
    sheet = load_workbook(io.BytesIO(build_accounts_file([account], "123456789"))).active
    assert sheet["B2"].value == "=1+1" and sheet["B2"].data_type == "s"
    assert [cell.value for cell in sheet[2]][2:] == ["001", None, "a@epu.edu.vn", "123456789"]
