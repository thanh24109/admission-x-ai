"""Text rules of the EPU corpus, for uploaded documents (docs/ingestion/05-upload-pipeline.md).

Copied from crawldataepu (scripts/textproc.py, correct.py, dang_tai_lieu.py, build.py), which
prepared the 71 imported documents: an uploaded file goes through the same cleaning, the same
recognition of its structure and the same chunking, so its chunks look like the corpus's.

- `sua_chung` corrects OCR errors that have one reading only; `la_rac` spots the lines that a
  stamp or a signature produce in a scan.
- `pdf_lines` turns pages into lines (noise dropped, wrapped lines of a scan joined).
- `nhan_dang` recognises the structure (`theo_dieu`, `theo_de_muc`, `theo_buoc`, `bieu_mau`,
  `tu_do`); `CHUAN_HOA` normalises guides and forms before cutting.
- `to_sections` cuts at Chương / Điều / Phụ lục / `##`, `split_section` cuts long sections at
  line boundaries (a table repeats its header, a step is never cut).

The rules are kept as upstream wrote them (names in Vietnamese included) so they can be compared
with it; `app.ai.ingestion.epu_chunks` is the interface the pipeline uses. Pure: no I/O.
"""

from __future__ import annotations

import re
import unicodedata
from collections import defaultdict

# Chỉ sửa lỗi OCR lặp lại mà bản đúng là chắc chắn; không đụng vào số liệu.
FIXES = [
    (re.compile(a), b)
    for a, b in [
        (r"\bchỉ (tiết|phí|tiêu nội bộ|trả|bộ)\b", r"chi \1"),
        (r"\bChỉ (tiết|phí|trả|bộ)\b", r"Chi \1"),
        (r"QUYÉT", "QUYẾT"),
        (r"KÉT QU[ÁẢ]", "KẾT QUẢ"),
        (r"ĐÈ NGHỊ", "ĐỀ NGHỊ"),
        (r"\bĐIỆN LỤC\b", "ĐIỆN LỰC"),
        (r"[Gg]iáo đục", "giáo dục"),
        (r"\bĐiện lục\b", "Điện lực"),
        (r"học b(ỗ|ồ)ng", "học bổng"),
        (r"HỌC B[ỎÔỒ]NG", "HỌC BỔNG"),
        (r"KHUYÉN", "KHUYẾN"),
        (r"QĐÐ", "QĐ"),
        (r"ÐH", "ĐH"),
        (r"\bcụ thê\b", "cụ thể"),
        (r"tối thiều", "tối thiểu"),
        (r"học phân\b", "học phần"),
        (r"tín chí\b", "tín chỉ"),
        (r"\bgỉ rõ", "ghi rõ"),
        (r"ĐHĐIL", "ĐHĐL"),
        (r"\bphô thông", "phổ thông"),
        (r"§(?=\d|\.\s)|(?<=\d)§", "8"),
    ]
]
CHUONG = re.compile(r"^(CHƯƠNG|Chương|PHẦN|Phần)\s+([IVXLC]+|[0-9]+)\b[\s.:\-]*(.*)$")
DIEU = re.compile(r"^(?:[^\w]|_){0,3}(?:Điều|Điểu|Điêu|Đỉều|ĐIỀU)\s+(\d{1,2})\s*[.:,]\s*(\S.*)$")
PHULUC = re.compile(r"^(PHỤ LỤC|Phụ lục)\s*([IVX\d]*)\b(?!.*(kèm|này|của)).{0,80}$")
ITEM = re.compile(r"^(\d{1,2}(\.\d+)*[.)]|[a-zđ][.)]|[-–+•*]|\|)\s?")

BUOC = re.compile(r"^[-–•*]?\s*Bước \d+\b")

RAW_PAGE = "<!--raw-->"


def fix(s):
    s = unicodedata.normalize("NFC", s).replace("\u00ad", "").replace("\xa0", " ")
    for a, b in FIXES:
        s = a.sub(b, s)
    return s


def is_noise(s):
    core = re.sub(r"\s", "", s)
    if not core:
        return False
    good = sum(c.isalnum() for c in core)
    if re.fullmatch(r"\d{1,3}", core):
        return True  # số trang
    if good / len(core) < 0.5 and not re.search(r"\d", core):
        return True
    return len(core) <= 3 and not re.search(r"\d", core) and not ITEM.match(s)


def clean_line(s):
    s = re.sub(r"[.…_]{4,}|(?:\. ){4,}", " ... ", s)
    return re.sub(r"[ \t]+", " ", fix(s)).strip()


def pdf_lines(pages, scanned):
    """pages: [(số trang, chữ)] -> [(số trang, dòng)] đã lọc nhiễu và nối dòng bị ngắt."""
    out = []
    for n, t in pages:
        if t.startswith(RAW_PAGE):
            out += [(n, x.strip()) for x in t[len(RAW_PAGE) :].splitlines() if x.strip()]
            continue
        for raw in t.splitlines():
            s = clean_line(raw)
            if is_noise(s):
                continue
            if not s:
                out.append((n, ""))
                continue
            prev = out[-1][1] if out else ""
            if not prev:  # nhìn qua dòng trống do ngắt trang
                k = next((i for i in range(len(out) - 1, -1, -1) if out[i][1]), None)
                if (
                    k is not None
                    and s[0].islower()
                    and not ITEM.match(s)
                    and out[k][1][-1:] not in ".:;|"
                    and not DIEU.match(out[k][1])
                ):
                    del out[k + 1 :]
                    prev = out[-1][1]
            starts = ITEM.match(s) or DIEU.match(s) or CHUONG.match(s) or PHULUC.match(s)
            if (
                prev
                and scanned
                and not starts
                and "|" not in prev
                and "|" not in s
                and not CHUONG.match(prev)
                and s.isupper() == prev.isupper()
            ):
                out[-1] = (out[-1][0], prev + " " + s)
            else:
                out.append((n, s))
    return out


def to_sections(lines, by_page=False):
    """-> [{heading:[...], page, lines:[(p, s)]}]. Đánh dấu Chương/Điều/Phụ lục hoặc heading markdown."""
    secs = [{"path": [], "lines": []}]
    chuong = None
    for n, s in lines:
        md = re.match(r"^##+ (.+)$", s)
        c, d, p = CHUONG.match(s), DIEU.match(s), PHULUC.match(s)
        if md:
            secs.append({"path": [md[1]], "lines": []})
        elif c and len(s) < 160:
            chuong = s
            secs.append({"path": [chuong], "lines": []})
        elif d:
            num = int(d[1])
            title = d[2]
            head = f"Điều {num}. {title if len(title) <= 160 else title[:157] + '...'}"
            secs.append(
                {"path": [x for x in (chuong, head) if x], "lines": [(n, f"Điều {num}. {title}")]}
            )
        elif p:
            chuong = s
            secs.append({"path": [s], "lines": []})
        elif (
            by_page
            and secs[-1]["lines"]
            and n != secs[-1]["lines"][-1][0]
            and sum(len(x) for _, x in secs[-1]["lines"]) > 700
        ):
            secs.append({"path": [], "lines": [(n, s)]})
        elif (
            not secs[-1]["lines"]
            and secs[-1]["path"]
            and s
            and s.isupper()
            and len(s) < 160
            and chuong == secs[-1]["path"][-1]
        ):
            chuong = f"{chuong} {s}"  # tên chương nằm ở dòng kế
            secs[-1]["path"] = [chuong]
        else:
            secs[-1]["lines"].append((n, s))
    return [s for s in secs if any(x for _, x in s["lines"])]


def split_section(sec, limit=1600, overlap=1):
    """Chia mục dài theo ranh giới dòng/khoản; dòng quá dài chia theo câu."""
    units = []
    for n, s in sec["lines"]:
        if not s:
            continue
        while len(s) > limit:
            cut = max(s.rfind(". ", 0, limit), s.rfind("; ", 0, limit))
            cut = cut + 1 if cut > limit // 3 else s.rfind(" ", 0, limit)
            units.append((n, s[:cut].strip()))
            s = s[cut:].strip()
        units.append((n, s))
    parts, cur = [], []
    dai = lambda ds: sum(len(x) + 1 for _, x in ds)
    for u in units:
        if cur and dai(cur) + len(u[1]) > limit:
            if cur[-1][1].startswith("|") and u[1].startswith(
                "|"
            ):  # cắt giữa bảng: lặp lại các dòng tiêu đề
                k = len(cur)
                while k and cur[k - 1][1].startswith("|"):
                    k -= 1
                dau = cur[k:]
                co = next(
                    (i for i, (_, x) in enumerate(dau) if re.fullmatch(r"\|[\s:|-]+\|", x)), None
                )
                parts.append(cur)
                cur = list(dau[: co + 1]) if co is not None else []
            else:
                buoc = max((i for i, (_, x) in enumerate(cur) if BUOC.match(x)), default=0)
                giu = []
                if (
                    buoc and not BUOC.match(u[1]) and dai(cur[:buoc]) > limit / 3
                ):  # không cắt giữa một bước
                    cur, giu = cur[:buoc], cur[buoc:]
                parts.append(cur)
                cur = giu or (
                    list(cur[-overlap:])
                    if overlap and len(cur[-1][1]) < 300 and not BUOC.match(u[1])
                    else []
                )
        cur.append(u)
    if cur:
        parts.append(cur)
    return parts


# Lỗi nhận dạng có một cách đọc duy nhất trong bộ tài liệu này
CHUNG = [
    (re.compile(a, re.MULTILINE), b)
    for a, b in [
        (r"\([^\w\s(]*[zxsgr»øw]*[»ếễêzsxg]*n?ếu\b(?= (?:có|cô|hoạt))", "(nếu"),
        (r"\(nếu cô\)", "(nếu có)"),
        (r"\((?:g[„u]?a|ga|ạa)\b(?= )", "(qua"),
        (r"\(heo\b", "(theo"),
        (r"\b(?:Qwy|Ouy|Ởwy|Q⁄y)\b", "Quy"),
        (r"\bCTSP\b", "CTSV"),
        (r"\bCVH(?:IT|TT)\b", "CVHT"),
        (r"\bHOGCŒ\b", "HỌC"),
        (r"\bIrường\b", "Trường"),
        (r"^6ó\.", "6."),
        (r"^(?:Ì|\]|l|I|¡|lI|l1|I1)\. (?=[A-ZĐÂÊÔƯÁẢÀẤẾ])", "1. "),
        (r"^ö\. ", "8. "),
        (r"^(?:đd|dd)\) ", "d) "),
        (r"(?<=[Đđ]iều )[§]", "8"),
        (r"(?<=khoản )§", "8"),
        (r"(?<=tháng )§", "8"),
        (r"((?:[Đđ]iều|khoản|vòng|ngày) )Š", r"\g<1>5"),
        (r"(?<=khoản )[\]Ì|](?= )", "1"),
        (r"\b[lI]([0-9])(?= (?:tháng|tín|sinh|năm|ngày|điểm))", r"1\1"),
        (r"(?<=ngày )[lI](\d)\b", r"1\1"),
        (r"(?<=Bước )[lI]1:", "1:"),
        (r"\(ï\)", "(i)"),
        (r"\(ïï\)", "(ii)"),
        (r"\([¡i]v\)", "(iv)"),
        (r"\(1à\b", "(là"),
        (r"\bg1(ữ|ao|ờ|an)\b", r"gi\1"),
        (r"\bø1(ữ|ao|ờ|an)\b", r"gi\1"),
        (r"\bVà\b(?= (?:giao|g1aO))", "và"),
        (r"\bg1aO\b", "giao"),
        (r"\bQÐ\b|\bQĐÐ\b|\b0Ð\b|\bOÐ\b", "QĐ"),
        (r"ĐHDL|DHĐL|ĐHIĐL|ĐIIĐL|ĐHDĐL|ĐHPL", "ĐHĐL"),
        (r"(?<=\d)⁄(?=\d)", "/"),
        (r"\bOH15\b|\bOHI15\b", "QH15"),
        (r"\bTT:", "TT"),
        (r"\bEPÙ\b", "EPU"),
        (r"\b([Cc])huyền\b", r"\1huyển"),
        (r"\b([Cc])huyên (?=đổi|điểm|trường|sang|tiếp|đến|từ trường|giao)", r"\1huyển "),
        (r"\b([Tt])ỉnh thần", r"\1inh thần"),
        (r"cộng nhằm điểm", "cộng nhầm điểm"),
        (r"\((?:„?ức|„zc)(?=\s+điểm tối)", "(mức"),
        (r"^BỘCÔNG ?THƯƠNG", "BỘ CÔNG THƯƠNG"),
        (r"KT&[ĐÐ]+BC(?:TL|\(L|L)", "KT&ĐBCL"),
        (r"(?<=thứ )¡", "i"),
        (r"(?<=\d)/⁄|⁄(?=\d{4})", "/"),
        (r"(?<=tháng 1)\](?= năm)", "1"),
        (r"(?<=khoản )l\b", "1"),
        (r"\bl(?= tuần)", "1"),
        (r"\bduns\b|\bdune\b", "dung"),
        (r"\beIữ\b", "giữ"),
        (r"\btrune\b", "trung"),
        (r"\bneày\b", "ngày"),
        (r"^¡\) ", "i) "),
        (r"^Ù\) ", "l) "),
        (r"\bTĩ", "Tĩ"),
        (r"\bbao gôm\b", "bao gồm"),
        (r"43/201 9/", "43/2019/"),
        (r"số 1 25/2025/", "số 125/2025/"),
        (r"66/201 3[/⁄]QĐ-Tig", "66/2013/QĐ-TTg"),
        (r"101 ⁄QĐ", "1019/QĐ"),
        (r"số 14 75/QĐ", "số 1475/QĐ"),
        (r"(\d) (?=/QĐ-)", r"\1"),
        (r"\bg1úp\b", "giúp"),
        (r"\bØ1ao\b", "giao"),
        (r"\bg1a\b", "gia"),
        (r"\bCVIHT\b", "CVHT"),
        (r"\bth1\b", "thi"),
        (r"\bn¡(?= là)", "ni"),
        (r"(?<=Bước )L:", "1:"),
        (r" (?:/Ð_|lÐ_|aÌh|2v_|J4|#1|[^\s\w]*⁄⁄)$", ""),
        (
            r"(?<!vấn )(?<!tiêu )(?<!chủ )(?<!chuyên )(?<!ra )(?<!sao )\bđề(?=\s+(?:xem xét|thực hiện\)|Hiệu trưởng|xử lý|chỉ cho|thống nhất|tiếp thu|lấy ý|tổ chức|sinh viên|đến đơn|cấp Giấy|xin nhận|xin hướng|vận dụng|chuyển|hoàn|tổng hợp|báo cáo|ghi nhận|phân biệt|xét|trình H|xác định|tư vấn|bổ túc|được hướng|thuận tiện|thanh tra|phân công|tập hợp|đánh giá|nhận cùng|nâng cao|gián đoạn|Phòng Đào|cải tiến|chuyên người|thí sinh))",
            "để",
        ),
        (r"\b([Qq])uyên(?=\s+(?:hạn|tự|lợi))", r"\1uyền"),
        (r"\bthúc(\s+)đây\b", r"thúc\1đẩy"),
        (r"\bThúc đây\b", "Thúc đẩy"),
        (r"\bcô đức", "cổ đức"),
        (r"\b(cô|cơ)(?= vấn học)", "cố"),
        (r"\btôi (?=thiêu|thiểu)", "tối "),
        (r"\btối thiêu", "tối thiểu"),
        (r"\bđâu gôi\b", "đầu gối"),
        (r"\bbồ(?= (?:sung|trợ))", "bổ"),
        (r"\bsửa đôi\b", "sửa đổi"),
        (r"\bquy đôi\b", "quy đổi"),
        (r"\bđôi (?=với)", "đối "),
        (r"\b(trúng )tuyên\b", r"\1tuyển"),
        (r"\btuyên sinh", "tuyển sinh"),
        (r"\bchuyên (?=thành|nơi|công tác|từ hình|sinh viên|người)", "chuyển "),
        (r"\bá (?=áp|án)", ""),
        (r"\bđê án", "đề án"),
        (r"\bdiêm\b|\bđiêm\b", "điểm"),
        (r"\bcủa liệu trưởng", "của Hiệu trưởng"),
        (r"\bhoc viên", "học viên"),
        (r"\bsau\. đây", "sau đây"),
        (r"\btỉnh(?=\s+thần)", "tinh"),
        (r"\b([Nn])hiệm Vụ", r"\1hiệm vụ"),
        (r"\bbổ Sung", "bổ sung"),
        (r"(KLTN):;", r"\1;"),
        (r"\bĐình Văn Châu|\bĐịnh Văn Châu|\bBính Văn Châu", "Đinh Văn Châu"),
        (r"^([Cc])hương (?:IH|HI|HH)$", r"\1hương III"),
        (r"^CHƯƠNG (?:IH|HI|HH)$", "CHƯƠNG III"),
        (r"^Chương \]$", "Chương I"),
        (r"^(?:pỘ|= >\s+h)$", ""),
        (r"\b([Ss])ố (?=gốc\b|bảng điểm gốc|tay cố vấn)", r"\1ổ "),
        (r"\b([Tt])hắng thắn", r"\1hẳng thắn"),
        (r"\bđạo hiểu\b", "đạo hiếu"),
        (r"HIỀU NGHĨA", "HIẾU NGHĨA"),
        (r"^(\d{1,2}), (?=[A-ZĐÁÀÂÊÔƯ])(?!Điều \d)", r"\1. "),
        (r"^\W{0,3}\w{0,3}\W{0,2} (?=(?:Chương|CHƯƠNG) [IVX]+$)", ""),
        (r"^\W (?=Điều \d+\. )", ""),
        (r"\btruy Cập", "truy cập"),
    ]
]
# Dấu chấm lọt giữa câu (vết bẩn trên bản scan): "không ngừng. hoàn thiện"
CHAM = re.compile(
    r"(?<=[^\W\d_])(?<!\b[a-zđ])\. ?(?=([^\W\d_])[^\W\d_]+\b(?!\.\w))(?!vn\b|edu\b|com\b)"
)
AM = re.compile(
    r"(ngh|ng|nh|gh|gi|kh|th|tr|ch|ph|qu|[bcdđghklmnprstvx])?[aeiouyăâêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]{1,3}(ch|nh|ng|[cmnpt])?"
)
RAC = re.compile(r"[^\w\s.,;:!?()\[\]/%\-–—+=*&@<>“”\"'|_…•×]|[ÀÁÂÃÄÅÆÇŒœßØøÙÿŸ¿⁄Ïï]")


def la_rac(line):
    """Dòng do mộc/chữ ký sinh ra: đa số từ không phải âm tiết tiếng Việt, số hay từ viết tắt."""
    w = line.split()
    if (
        not w
        or re.fullmatch(r"\d{1,3}", line)
        or re.match(r"^(\d{1,2}|[a-zđ])[.)] \w|^Chương|^Điều", line)
    ):
        return False

    def tot(t):
        c = t.strip(".,;:()[]\"'“”-–/").lower()
        return bool(c) and (
            bool(AM.fullmatch(c))
            and (len(c) > 1)
            or bool(re.fullmatch(r"[\d.,/%]{2,}", c))
            or (c.isascii() and c.isalpha() and len(c) > 3)
        )

    good = sum(map(tot, w))
    return (
        good / len(w) < 0.5
        and (bool(RAC.search(line)) or good == 0)
        and not re.search(
            r"\bmã\b|điểm|QĐ|=|KLTN|ĐHĐL|TTTN|@|epu|http|www|\.gov|\w/\w\w|\[\d|\d{4}", line
        )
    )


def sua_chung(s, ocr):
    """Các sửa lỗi áp dụng cho mọi văn bản."""
    s = fix(s)
    for a, b in CHUNG:
        s = a.sub(b, s)
    if ocr:
        s = CHAM.sub(lambda k: " " if k[1].islower() and " " in k[0] else k[0], s)
    # chữ hoa lọt giữa từ thường: "nhiỆm" -> "nhiệm"
    s = re.sub(
        r"\b[^\W\d_A-ZĐ]+[^\W\d_]*\b",
        lambda k: (
            k[0].lower()
            if k[0][0].islower()
            and sum(c.isupper() for c in k[0]) == 1
            and AM.fullmatch(k[0].lower())
            else k[0]
        ),
        s,
    )
    return re.sub(r"\b(nhiệm) Vụ\b", r"\1 vụ", s)


STEP = re.compile(r"^[-–•*]?\s*(?:Bước \d+|Cách \d+)\b", re.IGNORECASE)
MUC_SO = re.compile(r"^\d+(?:\.\d+)+\.?\s+[^\W\d]")
MUC_LON = re.compile(r"^(?:[IVX]{1,4}\.?|\d{1,2}\.)\s+[^\W\d]")
CHU_THICH = re.compile(
    r"^(?:Hình (?:\d+ )?(?:minh h[oọ]a|hướng dẫn|giao diện)|Hình \d|Màn hình (?:minh họa|hiển thị sau)|-+HẾT-+$)",
    re.IGNORECASE,
)
QUOC_HIEU = re.compile(
    r"C?ỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM|Độc lập\s*[-–]\s*Tự do\s*[-–]\s*Hạnh phúc|^BỘ CÔNG THƯƠNG\b|^TRƯỜNG ĐẠI HỌC ĐIỆN LỰC\b"
)


def nhan_dang(lines, loai):
    s = [x for _, x in lines if x]
    de_muc = sum(x.startswith("## ") for x in s)
    if loai == "bieu_mau" and not de_muc:
        return "bieu_mau"
    if sum(bool(DIEU.match(re.sub("^#+ ", "", x))) for x in s) >= 3:
        return "theo_dieu"
    if de_muc:
        return "theo_de_muc"
    if sum(bool(STEP.match(x) or MUC_SO.match(x)) for x in s) >= 3:
        return "theo_buoc"
    return "tu_do"


def noi_dong(lines, ngat):
    """Nối các dòng bị ngắt do khổ trang."""
    out = []
    for n, s in lines:
        truoc = out[-1][1] if out else ""
        if (
            truoc
            and s
            and not truoc.startswith("##")
            and not ngat(s)
            and "|" not in s + truoc
            and truoc[-1] not in ".:;?!"
            and (s[0].islower() or s[0] in '(“"/' or truoc[-1] == ",")
        ):
            out[-1] = (out[-1][0], f"{truoc} {s}")
        elif s:
            out.append((n, s))
    return out


def theo_buoc(lines):
    gon = lambda s: re.sub(r"\W", "", s).lower()  # "H Ư Ớ N G" = "HƯỚNG"
    trang = defaultdict(list)
    for n, s in lines:
        if s:
            trang[n].append(s)
    xuat_hien = defaultdict(set)
    for n, ds in trang.items():
        for s in ds:
            xuat_hien[gon(s)].add(n)
    muc = lambda s: (
        MUC_SO.match(s)
        or STEP.match(s)
        or (MUC_LON.match(s) and (s.upper() == s or re.match("[IVX]", s)))
    )
    dau_trang = {k for k, v in xuat_hien.items() if len(v) >= max(3, len(trang) / 2)}
    out = []
    for i, (n, ds) in enumerate(trang.items()):
        if (
            gon(ds[0]) == "mụclục"
            or i == 0
            and len(trang) > 2
            and not any(muc(s) or re.search(r"\w\.$", s) for s in ds)
        ):
            continue  # trang mục lục, trang bìa
        for s in ds:
            if CHU_THICH.match(s) or gon(s) in dau_trang and not muc(s) or not gon(s):
                continue
            s = re.sub(r"^[Ø§o]\s+(?=[A-ZĐÀ-Ỹ])", "- ", s)
            if re.match("Cách vào", s):
                s = re.sub(
                    r"\s*\bà\s*(?=[A-ZĐ])|(?<=\w)à\s+(?=[A-ZĐ])", " → ", s
                )  # mũi tên bị đọc thành "à"
            out.append((n, s))
    out = noi_dong(out, lambda s: muc(s) or ITEM.match(s) or re.match(r"Lưu ý|\+ ", s))
    ket, lon, nay = [], None, None
    for n, s in out:
        if (
            ket
            and ket[-1][1].startswith("## ")
            and s.upper() == s
            and ket[-1][1].upper() == ket[-1][1]
            and not muc(s)
        ):
            ket[-1] = (ket[-1][0], f"{ket[-1][1]} {s}")  # đề mục dài hai dòng
            nay = lon = f"{lon} {s}"
            continue
        d = None
        if s.startswith("## "):
            d = s[3:]
        elif MUC_SO.match(s) and len(s) < 110:
            d = f"{lon} > {s}" if lon else s
        elif MUC_LON.match(s) and muc(s) and len(s) < 110:
            if s == lon:  # slide sau nhắc lại tên phần
                continue
            d = lon = s
        elif (
            re.match(r"Bước \d+\. ", s) and len(s) < 90
        ):  # bước có tên riêng là một đề mục; "Bước 1: ..." chỉ là dòng
            d = s
        elif s.upper() == s and len(s.split()) >= 4 and not ITEM.match(s):
            d = s
        if d is None:
            ket.append((n, s))
        elif d != nay:  # đề mục lặp lại ở trang sau: viết tiếp
            ket.append((n, f"## {d}"))
            nay = d
    return ket


def bieu_mau(lines):
    ds = [
        (n, s)
        for n, s in lines
        if s and not QUOC_HIEU.search(s) and not re.match(r"^Hà Nội, ngày[\W\d]*(?:tháng|$)", s)
    ]
    ds = [
        (n, re.sub(r"(?<=[a-zà-ỹ])([1-9])(?=[\s:]|$)", r" (\1)", s)) for n, s in ds
    ]  # số chú thích dính vào chữ: "Ngân hàng1"
    ds = noi_dong(ds, lambda s: ITEM.match(s) or re.match(r"\d ", s))
    out, dai = [], 0
    for n, s in ds:
        if (
            s.upper() == s
            and len(s.split()) >= 5
            and dai > 300
            and not re.search(r"Ý KIẾN|XÁC NHẬN|NGƯỜI|\|", s)
        ):
            s, dai = f"## {s}", 0
        out.append((n, s))
        dai += len(s)
    return out


CHUAN_HOA = {"theo_buoc": theo_buoc, "bieu_mau": bieu_mau}
GIOI_HAN = {"bieu_mau": 2600}
