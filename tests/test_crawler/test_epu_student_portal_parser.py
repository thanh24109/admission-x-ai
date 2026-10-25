"""Parsers for sv.epu.edu.vn news (scripts/crawler/parsers/epu_student_portal.py).

The HTML below is trimmed from real pages (October 2026) and keeps the markup the parser
relies on.
"""

from datetime import date

import pytest

from scripts.crawler.parsers.epu_student_portal import (
    CATEGORIES,
    article_slug,
    file_kind,
    is_allowed,
    listing_page_url,
    normalize_media_url,
    parse_article,
    parse_listing,
)

LISTING = """
<div class="portlet"><h5 class="font-weight-bold">TH&#212;NG B&#193;O CHUNG</h5>
<div class="portlet-body notification">
  <div class="item clearfix "><div class="image"><img src="/Content/news.png"></div>
    <div class="desc-txt">
      <a href="/sinh-vien/tin-tuc/thong-bao-nitori.html?pIDDanhMuc=19" class="title ">
        Th&#244;ng b&#225;o Về việc đăng k&#253; x&#233;t, cấp “Học bổng NITORI&quot;
        <span class="date">-  23/10/2026</span>
      </a></div></div>
  <div class="item clearfix "><div class="desc-txt">
      <a href="/sinh-vien/tin-tuc/ke-hoach-gala.html?pIDDanhMuc=19" class="title ">
        Kế hoạch Gala EPU 2026 <span class="date">-  22/10/2026</span></a></div></div>
  <div class="item clearfix "><div class="desc-txt">
      <a href="/sinh-vien/tin-tuc/thong-bao-nitori.html?pIDDanhMuc=19" class="title ">
        Duplicate <span class="date">-  23/10/2026</span></a></div></div>
</div>
<div class="pagination-dynamic"><span class="pagination-span-summary">Từ 1 - 10 trên 82 dòng</span></div>
</div>
"""

GROUPED_LISTING = """
<div class="category-node">
  <a class="news-group-header" href="javascript:void(0)">
    Hướng dẫn về đ&#225;nh gi&#225; kết quả r&#232;n luyện <svg></svg></a>
  <div class="portlet-body notification news-group-member collapse show" id="collapse_20">
    <div class="pt-2 ps-4">
      <div class="item clearfix "><div class="desc-txt">
        <a href="/sinh-vien/tin-tuc/huong-dan-ren-luyen.html?pIDDanhMuc=20" class="title ">
          Hướng dẫn quy định đánh giá kết quả rèn luyện <span class="date">- 05/09/2025</span>
        </a></div></div>
    </div>
  </div>
</div>
<span class="pagination-span-summary">Từ 1 - 5 trên 5 dòng</span>
"""

ARTICLE = r"""
<article class="detail-blog">
  <h5 class="font-weight-bold">Quy chế đào tạo</h5>
  <span class="time"> 20/05/2026 - Lượt xem: 1.942</span><br /><br />
  <div class="content">
    <p>1. Quy chế đào tạo ĐHCQ theo hệ thống tín chỉ</p>
    <p><img src="/Upload/so-do.png"><img src="data:image/png;base64,AAAA"></p>
    <img src="https://cdn.example.com/tracker.gif">
    <iframe src="https://media.epu.edu.vn//Media/2_SINHVIEN/Documents/huong-dan.pdf"></iframe>
    <br /><br />
    <div><b>Tập tin đính kèm</b></div><br/>
    <ul>
      <li><a target="_blank" href="https://media.epu.edu.vn//Media\2_SINHVIEN\FolderFunc\202610\Documents/qc-dao-tao-20260520-e.pdf">Tải về</a> -----
          <a href="/FileManager/ViewFileOnline?filePath=https://media.epu.edu.vn//Media\2_SINHVIEN\FolderFunc\202610\Documents/qc-dao-tao-20260520-e.pdf&fileName=Quy chế đào tạo.pdf">Xem: Quy chế đào tạo.pdf</a></li>
      <li><a href="https://media.epu.edu.vn//Media/2_SINHVIEN/Documents/mau-don.docx">Tải về</a> -----
          <a href="/FileManager/ViewFileOnline?filePath=https://media.epu.edu.vn//Media/2_SINHVIEN/Documents/mau-don.docx&fileName=Mẫu đơn.docx">Xem: Mẫu đơn.docx</a></li>
      <li><a href="https://media.epu.edu.vn/Media/2_SINHVIEN/Documents/huong-dan.pdf">Tải về</a></li>
    </ul>
  </div>
</article>
"""

URL = "https://sv.epu.edu.vn/sinh-vien/tin-tuc/quy-che-dao-tao.html?pIDDanhMuc=3"


def test_categories_are_the_four_requested_tabs() -> None:
    assert [c.name for c in CATEGORIES] == [
        "Bản tin xu hướng mới nhất",
        "Thông báo chung",
        "Cẩm nang sinh viên",
        "Quy định - Quy chế",
    ]
    assert all(
        c.url.startswith("https://sv.epu.edu.vn/sinh-vien/dm-tin-tuc/")
        for c in CATEGORIES
    )
    assert listing_page_url(CATEGORIES[1], 2, 50).endswith(
        "/thong-bao.html?page=2&pageSize=50"
    )


def test_parse_listing_items_dates_ids_and_total() -> None:
    page = parse_listing(LISTING)
    assert page.total == 82
    assert [i.url for i in page.items] == [
        "https://sv.epu.edu.vn/sinh-vien/tin-tuc/thong-bao-nitori.html?pIDDanhMuc=19",
        "https://sv.epu.edu.vn/sinh-vien/tin-tuc/ke-hoach-gala.html?pIDDanhMuc=19",
    ]  # duplicate dropped
    first = page.items[0]
    assert first.title == 'Thông báo Về việc đăng ký xét, cấp “Học bổng NITORI"'
    assert first.published == date(2026, 10, 23)
    assert first.category_id == "19" and first.group is None


def test_parse_listing_keeps_the_sub_group_heading() -> None:
    page = parse_listing(GROUPED_LISTING)
    [item] = page.items
    assert item.group == "Hướng dẫn về đánh giá kết quả rèn luyện"
    assert item.published == date(2025, 9, 5)
    assert page.total == 5


def test_empty_listing_page() -> None:
    page = parse_listing("<div class='portlet-body'></div>")
    assert page.items == [] and page.total is None


def test_parse_article_metadata_text_and_files() -> None:
    article = parse_article(ARTICLE, URL)
    assert article.slug == "quy-che-dao-tao"
    assert article.title == "Quy chế đào tạo"
    assert article.published == date(2026, 5, 20)
    assert article.views == 1942
    # The attachment list is not part of the text; separators are dropped.
    assert article.content_text == "1. Quy chế đào tạo ĐHCQ theo hệ thống tín chỉ"

    files = {(a.file_name, a.kind, a.source) for a in article.attachments}
    assert files == {
        ("Quy chế đào tạo.pdf", "document", "attachment"),
        ("Mẫu đơn.docx", "document", "attachment"),
        ("huong-dan.pdf", "document", "attachment"),
        ("so-do.png", "image", "inline_image"),
    }
    urls = [a.url for a in article.attachments]
    assert len(urls) == len(set(urls))  # the iframe repeats huong-dan.pdf: kept once
    assert (
        "https://media.epu.edu.vn/Media/2_SINHVIEN/FolderFunc/202610/Documents/qc-dao-tao-20260520-e.pdf"
        in urls
    )
    assert all("ViewFileOnline" not in u and "cdn.example.com" not in u for u in urls)


def test_parse_article_requires_the_article_block() -> None:
    with pytest.raises(ValueError):
        parse_article("<html><body>Đăng nhập</body></html>", URL)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        (
            r"https://media.epu.edu.vn//Media\2_SINHVIEN\a.pdf",
            "https://media.epu.edu.vn/Media/2_SINHVIEN/a.pdf",
        ),
        ("/Upload/x.png", "https://sv.epu.edu.vn/Upload/x.png"),
        ("https://media.epu.edu.vn/a.pdf#page=2", "https://media.epu.edu.vn/a.pdf"),
    ],
)
def test_normalize_media_url(raw: str, expected: str) -> None:
    assert normalize_media_url(raw) == expected


def test_helpers() -> None:
    assert article_slug(URL) == "quy-che-dao-tao"
    assert file_kind("Mẫu đơn.DOCX") == "document"
    assert file_kind("https://x/y/anh.JPG?v=1") == "image"
    assert file_kind("https://x/page.html") == "other"
    assert is_allowed("https://media.epu.edu.vn/a.pdf")
    assert not is_allowed("https://evil.example.com/a.pdf")
