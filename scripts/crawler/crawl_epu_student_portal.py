"""Crawl news of the EPU student portal (https://sv.epu.edu.vn/sinh-vien-dang-nhap.html).

Categories: Bản tin xu hướng mới nhất, Thông báo chung, Cẩm nang sinh viên, Quy định - Quy chế.
For every article: the page HTML, its body (HTML + text), metadata, and every attached or
embedded file (PDF, DOC/DOCX, XLS/XLSX, images...).

Output (default data/crawled/sv_epu/):
    <category>/<yyyy-mm-dd>_<article-slug>/
        page.html          raw article page
        content.html       article body
        content.txt        article body as text
        metadata.json      title, dates, URLs, attachments with local paths and sha256
        files/<name>       downloaded attachments (original names when known)
    articles.jsonl         one line per article (same data as metadata.json)
    manifest.json          run summary: counts per category, failures

Re-running skips articles whose metadata.json exists and whose files are all present;
--refresh downloads everything again.

Usage (10 newest articles per category by default; --max-articles 0 crawls everything):
    uv run python scripts/crawler/crawl_epu_student_portal.py
    uv run python scripts/crawler/crawl_epu_student_portal.py --categories thong-bao-chung --max-pages 1
"""

from __future__ import annotations

import argparse
import hashlib
import json
import logging
import sys
from dataclasses import asdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

_REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from scripts.crawler.downloader import HttpDownloader
from scripts.crawler.parsers.epu_student_portal import (
    CATEGORIES,
    Article,
    ListingItem,
    PortalCategory,
    article_slug,
    is_allowed,
    listing_page_url,
    parse_article,
    parse_listing,
)
from scripts.crawler.storage import sanitize_filename

logger = logging.getLogger("epu_crawler.student_portal")

DEFAULT_OUTPUT = _REPO_ROOT / "data" / "crawled" / "sv_epu"
PAGE_SIZE = 50
MAX_PAGES = 50  # safety cap per category
# Newest articles crawled per category unless --max-articles says otherwise (0 = all).
DEFAULT_MAX_ARTICLES = 10


def _json_default(value: Any) -> Any:
    if hasattr(value, "isoformat"):
        return value.isoformat()
    raise TypeError(f"Not JSON serializable: {type(value)}")


def _write_json(path: Path, data: Any) -> None:
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2, default=_json_default),
        encoding="utf-8",
    )


def collect_listing(
    downloader: HttpDownloader,
    category: PortalCategory,
    max_pages: int,
    limit: int | None = None,
) -> tuple[list[ListingItem], list[str]]:
    """All listing items of a category. Stops when a page brings no new article.

    The total in the page summary is not used to stop: "Cẩm nang sinh viên" shows every
    sub-group's articles on one page while its summary counts only the groups.
    """
    items: list[ListingItem] = []
    seen: set[str] = set()
    errors: list[str] = []
    for page in range(1, max_pages + 1):
        url = listing_page_url(category, page, PAGE_SIZE)
        result = downloader.fetch(url)
        if not result.success:
            errors.append(f"{url}: {result.error_message}")
            break
        listing = parse_listing(result.text)
        new = [item for item in listing.items if item.url not in seen]
        if not new:
            break
        for item in new:
            seen.add(item.url)
            items.append(item)
        if limit is not None and len(items) >= limit:
            break
        logger.info(
            "  %s page %d: %d new (total so far %d)",
            category.key,
            page,
            len(new),
            len(items),
        )
        if (
            listing.total is not None
            and not any(i.group for i in items)
            and len(items) >= listing.total
        ):
            break
    return items, errors


# Keep paths under the Windows 260-character limit: long slugs and file names are cut.
FOLDER_SLUG_MAX = 80
FILE_STEM_MAX = 80


def _article_folder(
    output_dir: Path, category: PortalCategory, item: ListingItem
) -> Path:
    prefix = item.published.isoformat() if item.published else "undated"
    slug = article_slug(item.url)[:FOLDER_SLUG_MAX].rstrip("-")
    return output_dir / category.key / f"{prefix}_{slug}"


def _unique_name(name: str, taken: set[str]) -> str:
    clean = sanitize_filename(name, max_length=FILE_STEM_MAX) or "file"
    stem, dot, suffix = clean.rpartition(".")
    candidate, n = clean, 2
    while candidate.lower() in taken:
        candidate = f"{stem}_{n}.{suffix}" if dot else f"{clean}_{n}"
        n += 1
    taken.add(candidate.lower())
    return candidate


def download_files(
    downloader: HttpDownloader,
    article: Article,
    folder: Path,
    url_cache: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    """Download every attachment of `article` into folder/files; returns one record per file."""
    files_dir = folder / "files"
    records: list[dict[str, Any]] = []
    taken: set[str] = set()
    for attachment in article.attachments:
        record: dict[str, Any] = {
            "file_name": attachment.file_name,
            "url": attachment.url,
            "kind": attachment.kind,
            "source": attachment.source,
        }
        if not is_allowed(attachment.url):
            record.update(status="skipped", error="host not allowed")
            records.append(record)
            continue
        cached = url_cache.get(attachment.url)
        if cached and cached.get("status") == "downloaded":
            content = Path(cached["absolute_path"]).read_bytes()
        else:
            result = downloader.fetch(attachment.url)
            if not result.success:
                record.update(status="failed", error=result.error_message)
                records.append(record)
                logger.warning(
                    "    ✗ %s: %s", attachment.file_name, result.error_message
                )
                continue
            content = result.content
            record["content_type"] = result.content_type
        files_dir.mkdir(parents=True, exist_ok=True)
        local_name = _unique_name(attachment.file_name, taken)
        target = files_dir / local_name
        target.write_bytes(content)
        record.update(
            status="downloaded",
            local_path=target.relative_to(folder.parent.parent).as_posix(),
            size_bytes=len(content),
            sha256=hashlib.sha256(content).hexdigest(),
        )
        url_cache[attachment.url] = {**record, "absolute_path": str(target)}
        records.append(record)
        logger.info("    ✓ %s (%s bytes)", local_name, f"{len(content):,}")
    return records


def _is_complete(folder: Path) -> dict[str, Any] | None:
    meta_path = folder / "metadata.json"
    if not meta_path.exists():
        return None
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    root = folder.parent.parent
    for record in meta.get("attachments", []):
        if record.get("status") == "failed":
            return None
        if (
            record.get("status") == "downloaded"
            and not (root / record["local_path"]).exists()
        ):
            return None
    return meta


def crawl(
    output_dir: Path = DEFAULT_OUTPUT,
    category_keys: list[str] | None = None,
    max_pages: int = MAX_PAGES,
    max_articles: int | None = DEFAULT_MAX_ARTICLES,
    download: bool = True,
    refresh: bool = False,
    rate_limit: float = 0.5,
) -> dict[str, Any]:
    started = datetime.now(UTC)
    output_dir.mkdir(parents=True, exist_ok=True)
    categories = [c for c in CATEGORIES if not category_keys or c.key in category_keys]
    downloader = HttpDownloader(timeout=60.0, rate_limit_delay=rate_limit)
    url_cache: dict[str, dict[str, Any]] = {}
    all_records: list[dict[str, Any]] = []
    summary: dict[str, Any] = {}
    failures: list[dict[str, str]] = []

    try:
        for category in categories:
            logger.info("== %s (%s)", category.name, category.url)
            items, errors = collect_listing(
                downloader, category, max_pages, limit=max_articles
            )
            failures += [{"category": category.key, "error": e} for e in errors]
            if max_articles is not None:
                items = items[:max_articles]
            stats = {
                "articles": len(items),
                "crawled": 0,
                "skipped": 0,
                "failed": 0,
                "files": 0,
            }

            for index, item in enumerate(items, 1):
                folder = _article_folder(output_dir, category, item)
                existing = None if refresh else _is_complete(folder)
                if existing is not None:
                    stats["skipped"] += 1
                    stats["files"] += sum(
                        a.get("status") == "downloaded" for a in existing["attachments"]
                    )
                    all_records.append(existing)
                    continue

                logger.info("  [%d/%d] %s", index, len(items), item.title[:90])
                page = downloader.fetch(item.url)
                if not page.success:
                    stats["failed"] += 1
                    failures.append(
                        {
                            "category": category.key,
                            "url": item.url,
                            "error": str(page.error_message),
                        }
                    )
                    continue
                try:
                    article = parse_article(page.text, item.url)
                except ValueError as exc:
                    stats["failed"] += 1
                    failures.append(
                        {"category": category.key, "url": item.url, "error": str(exc)}
                    )
                    continue

                folder.mkdir(parents=True, exist_ok=True)
                (folder / "page.html").write_bytes(page.content)
                (folder / "content.html").write_text(
                    article.content_html, encoding="utf-8"
                )
                (folder / "content.txt").write_text(
                    f"{article.title}\n\n{article.content_text}\n", encoding="utf-8"
                )
                files = (
                    download_files(downloader, article, folder, url_cache)
                    if download
                    else [
                        {**asdict(a), "status": "not_downloaded"}
                        for a in article.attachments
                    ]
                )
                failures += [
                    {
                        "category": category.key,
                        "url": f["url"],
                        "error": str(f.get("error")),
                    }
                    for f in files
                    if f["status"] == "failed"
                ]
                record = {
                    "category": category.key,
                    "category_name": category.name,
                    "group": item.group,
                    "portal_category_id": item.category_id,
                    "title": article.title,
                    "slug": article.slug,
                    "url": article.url,
                    "published": article.published or item.published,
                    "views": article.views,
                    "folder": folder.relative_to(output_dir).as_posix(),
                    "content_chars": len(article.content_text),
                    "attachments": files,
                    "crawled_at": datetime.now(UTC),
                }
                _write_json(folder / "metadata.json", record)
                all_records.append(
                    json.loads(json.dumps(record, default=_json_default))
                )
                stats["crawled"] += 1
                stats["files"] += sum(f["status"] == "downloaded" for f in files)
            summary[category.key] = {
                "name": category.name,
                "url": category.url,
                **stats,
            }
            logger.info("   -> %s", stats)
    finally:
        downloader.close()

    with (output_dir / "articles.jsonl").open("w", encoding="utf-8") as handle:
        for record in all_records:
            handle.write(
                json.dumps(record, ensure_ascii=False, default=_json_default) + "\n"
            )
    manifest = {
        "source": "https://sv.epu.edu.vn/sinh-vien-dang-nhap.html",
        "started_at": started,
        "finished_at": datetime.now(UTC),
        "categories": summary,
        "total_articles": len(all_records),
        "total_files": sum(
            a.get("status") == "downloaded"
            for r in all_records
            for a in r.get("attachments", [])
        ),
        "failures": failures,
    }
    _write_json(output_dir / "manifest.json", manifest)
    return manifest


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument(
        "--categories",
        nargs="*",
        choices=[c.key for c in CATEGORIES],
        help="Category keys (default: all four).",
    )
    parser.add_argument("--max-pages", type=int, default=MAX_PAGES)
    parser.add_argument(
        "--max-articles",
        type=int,
        default=DEFAULT_MAX_ARTICLES,
        help=f"Newest articles per category (default {DEFAULT_MAX_ARTICLES}; 0 = all).",
    )
    parser.add_argument(
        "--no-files", action="store_true", help="Skip attachment downloads."
    )
    parser.add_argument(
        "--refresh", action="store_true", help="Re-crawl complete articles too."
    )
    parser.add_argument(
        "--rate-limit", type=float, default=0.5, help="Seconds between requests."
    )
    parser.add_argument("-v", "--verbose", action="store_true")
    args = parser.parse_args(argv)

    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(asctime)s [%(levelname)s] %(message)s",
        datefmt="%H:%M:%S",
    )
    manifest = crawl(
        output_dir=args.output,
        category_keys=args.categories,
        max_pages=args.max_pages,
        max_articles=args.max_articles or None,
        download=not args.no_files,
        refresh=args.refresh,
        rate_limit=args.rate_limit,
    )
    print(json.dumps(manifest["categories"], ensure_ascii=False, indent=2))
    print(
        f"Articles: {manifest['total_articles']}, files: {manifest['total_files']}, "
        f"failures: {len(manifest['failures'])}"
    )
    return 1 if manifest["failures"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
