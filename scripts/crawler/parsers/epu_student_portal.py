"""Parsers for the EPU student portal news (https://sv.epu.edu.vn/sinh-vien-dang-nhap.html).

The login page shows category tabs whose "XEM THÊM" links lead to listing pages
`/sinh-vien/dm-tin-tuc/<slug>.html?page=N&pageSize=M`. Each listing item links to an article
`/sinh-vien/tin-tuc/<slug>.html?pIDDanhMuc=<id>`. Articles have:

- `article.detail-blog > h5`: title; `span.time`: "dd/mm/yyyy - Lượt xem: N";
- `div.content`: body HTML (text, <img>, <iframe> embedding a PDF);
- a "Tập tin đính kèm" block: a "Tải về" link to media.epu.edu.vn and a "Xem: <original name>"
  link to /FileManager/ViewFileOnline?filePath=...&fileName=<original name>.

Media URLs sometimes use backslashes (`//Media\\2_SINHVIEN\\...`); they are normalized.
These functions are pure (no network) so they can be tested on saved HTML.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import date
from pathlib import PurePosixPath
from urllib.parse import parse_qs, unquote, urljoin, urlsplit, urlunsplit

from bs4 import BeautifulSoup, Tag

BASE_URL = "https://sv.epu.edu.vn"
LOGIN_URL = f"{BASE_URL}/sinh-vien-dang-nhap.html"
ALLOWED_HOSTS = {"sv.epu.edu.vn", "media.epu.edu.vn"}

DOCUMENT_EXTENSIONS = {
    ".pdf",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    ".ppt",
    ".pptx",
    ".zip",
    ".rar",
}
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"}


@dataclass(frozen=True)
class PortalCategory:
    key: str
    name: str
    path: str  # listing page, e.g. /sinh-vien/dm-tin-tuc/thong-bao.html

    @property
    def url(self) -> str:
        return f"{BASE_URL}{self.path}"


# The four tabs requested (the "Thông báo dành cho D21" tab is not crawled).
CATEGORIES: tuple[PortalCategory, ...] = (
    PortalCategory(
        "ban-tin-xu-huong",
        "Bản tin xu hướng mới nhất",
        "/sinh-vien/dm-tin-tuc/ban-tin-xu-huong-nghe-nghiep-va-viec-lam.html",
    ),
    PortalCategory(
        "thong-bao-chung", "Thông báo chung", "/sinh-vien/dm-tin-tuc/thong-bao.html"
    ),
    PortalCategory(
        "cam-nang-sinh-vien",
        "Cẩm nang sinh viên",
        "/sinh-vien/dm-tin-tuc/cam-nang-sinh-vien.html",
    ),
    PortalCategory(
        "quy-dinh-quy-che",
        "Quy định - Quy chế",
        "/sinh-vien/dm-tin-tuc/quy-dinh-quy-che.html",
    ),
)


@dataclass(frozen=True)
class ListingItem:
    title: str
    url: str
    published: date | None
    group: str | None  # sub-group heading (Cẩm nang sinh viên has several)
    category_id: str | None  # pIDDanhMuc of the link


@dataclass
class ListingPage:
    items: list[ListingItem]
    total: (
        int | None
    )  # "Từ 1 - 10 trên 82 dòng" -> 82; None when the page shows no summary


@dataclass(frozen=True)
class Attachment:
    url: str  # normalized download URL
    file_name: str  # original name when the page gives one
    kind: str  # "document" | "image" | "other"
    source: str  # "attachment" | "inline_image" | "embedded"


@dataclass
class Article:
    url: str
    slug: str
    title: str
    published: date | None
    views: int | None
    content_html: str
    content_text: str
    attachments: list[Attachment] = field(default_factory=list)


_SUMMARY_RE = re.compile(r"trên\s+([\d.,]+)\s+dòng", re.IGNORECASE)
_DATE_RE = re.compile(r"(\d{1,2})/(\d{1,2})/(\d{4})")
_VIEWS_RE = re.compile(r"Lượt xem:\s*([\d.,]+)", re.IGNORECASE)


def normalize_media_url(raw: str, base_url: str = BASE_URL) -> str:
    """Absolute URL with backslashes turned into slashes and duplicate slashes collapsed."""
    url = urljoin(base_url + "/", raw.strip().replace("\\", "/"))
    parts = urlsplit(url)
    path = re.sub(r"/{2,}", "/", parts.path)
    return urlunsplit((parts.scheme, parts.netloc, path, parts.query, ""))


def is_allowed(url: str) -> bool:
    return urlsplit(url).hostname in ALLOWED_HOSTS


def file_kind(name_or_url: str) -> str:
    suffix = PurePosixPath(urlsplit(name_or_url).path or name_or_url).suffix.lower()
    if suffix in DOCUMENT_EXTENSIONS:
        return "document"
    if suffix in IMAGE_EXTENSIONS:
        return "image"
    return "other"


def _parse_date(text: str) -> date | None:
    match = _DATE_RE.search(text or "")
    if not match:
        return None
    day, month, year = (int(g) for g in match.groups())
    try:
        return date(year, month, day)
    except ValueError:
        return None


def _clean(text: str) -> str:
    return " ".join((text or "").split())


def article_slug(url: str) -> str:
    """`/sinh-vien/tin-tuc/quy-che-dao-tao.html?pIDDanhMuc=3` -> `quy-che-dao-tao`."""
    name = PurePosixPath(urlsplit(url).path).name
    return name.removesuffix(".html")


def parse_listing(html: str, base_url: str = BASE_URL) -> ListingPage:
    """Items of a category listing page, in page order, without duplicates."""
    soup = BeautifulSoup(html, "html.parser")
    items: list[ListingItem] = []
    seen: set[str] = set()
    for anchor in soup.select("div.item div.desc-txt a.title[href]"):
        url = urljoin(base_url + "/", anchor["href"])
        if "/sinh-vien/tin-tuc/" not in url or url in seen:
            continue
        seen.add(url)
        date_tag = anchor.find("span", class_="date")
        published = _parse_date(date_tag.get_text()) if date_tag else None
        if date_tag:
            date_tag.extract()
        group = None
        member = anchor.find_parent("div", class_="news-group-member")
        if member is not None:
            header = member.find_previous_sibling("a", class_="news-group-header")
            group = _clean(header.get_text()) if header else None
        category_id = parse_qs(urlsplit(url).query).get("pIDDanhMuc", [None])[0]
        items.append(
            ListingItem(_clean(anchor.get_text()), url, published, group, category_id)
        )

    total = None
    summary = soup.find(class_="pagination-span-summary")
    if summary:
        match = _SUMMARY_RE.search(summary.get_text())
        if match:
            total = int(re.sub(r"[.,]", "", match.group(1)))
    return ListingPage(items, total)


def _attachment_names(content: Tag) -> dict[str, str]:
    """Map download URL -> original file name from the ViewFileOnline "Xem:" links."""
    names: dict[str, str] = {}
    for anchor in content.select('a[href*="ViewFileOnline"]'):
        query = parse_qs(urlsplit(anchor["href"]).query)
        file_path = query.get("filePath", [None])[0]
        file_name = query.get("fileName", [None])[0]
        if file_path and file_name:
            names[normalize_media_url(file_path)] = unquote(file_name).strip()
    return names


def parse_article(html: str, url: str) -> Article:
    soup = BeautifulSoup(html, "html.parser")
    article = soup.select_one("article.detail-blog")
    if article is None:
        raise ValueError(f"No article.detail-blog in {url}")

    title_tag = article.find("h5")
    time_tag = article.find("span", class_="time")
    time_text = time_tag.get_text() if time_tag else ""
    views_match = _VIEWS_RE.search(time_text)
    content = article.find("div", class_="content") or article

    names = _attachment_names(content)
    attachments: list[Attachment] = []
    seen: set[str] = set()

    def add(raw: str, source: str, name: str | None = None) -> None:
        link = normalize_media_url(raw, url)
        if link in seen or not is_allowed(link):
            return
        if source == "attachment" and "ViewFileOnline" in link:
            return
        seen.add(link)
        file_name = (
            name or names.get(link) or unquote(PurePosixPath(urlsplit(link).path).name)
        )
        attachments.append(
            Attachment(link, file_name, file_kind(file_name or link), source)
        )

    # 1. Attachment block: "Tải về" links (any link to a file on media.epu.edu.vn).
    for anchor in content.find_all("a", href=True):
        href = anchor["href"]
        if "ViewFileOnline" in href:
            continue
        if "media.epu.edu.vn" in href or file_kind(href) in ("document", "image"):
            add(href, "attachment")
    # 2. Images inside the body.
    for img in content.find_all("img", src=True):
        if not img["src"].startswith("data:"):
            add(img["src"], "inline_image", None)
    # 3. Embedded viewers (iframe/embed/object pointing at a file).
    for tag in content.find_all(["iframe", "embed", "object"]):
        src = tag.get("src") or tag.get("data")
        if src and file_kind(src) != "other":
            add(src, "embedded")

    # Body text without the attachment list (kept as structured attachments instead).
    body = BeautifulSoup(str(content), "html.parser")
    for marker in body.find_all(
        "b", string=re.compile("Tập tin đính kèm", re.IGNORECASE)
    ):
        block = marker.find_parent("div") or marker
        for sibling in list(block.find_next_siblings()):
            sibling.decompose()
        block.decompose()
    for tag in body.find_all(["script", "style", "iframe"]):
        tag.decompose()
    lines = [_clean(line) for line in body.get_text("\n").splitlines()]
    # Drop blanks and the "-----" separators between "Tải về" and "Xem" links.
    content_text = "\n".join(
        line for line in lines if line and not re.fullmatch(r"-+", line)
    )

    return Article(
        url=url,
        slug=article_slug(url),
        title=_clean(title_tag.get_text()) if title_tag else article_slug(url),
        published=_parse_date(time_text),
        views=int(re.sub(r"[.,]", "", views_match.group(1))) if views_match else None,
        content_html=str(content),
        content_text=content_text,
        attachments=attachments,
    )


def listing_page_url(category: PortalCategory, page: int, page_size: int) -> str:
    return f"{category.url}?page={page}&pageSize={page_size}"
