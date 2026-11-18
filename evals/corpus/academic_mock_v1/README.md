# Kho tài liệu học vụ mẫu (academic_mock_v1)

Kho tài liệu **giả lập** để xây dựng và đánh giá luồng Agentic RAG khi chưa có đủ văn bản học vụ thật. Nội dung do nhóm phát triển tự viết; số hiệu văn bản, người ký, con số và mốc thời gian đều là giả định, **không phải quy định của Trường**.

- Mọi tiêu đề trong hệ thống bắt đầu bằng `[Mẫu]`.
- Trang đầu mọi file có dòng chữ đỏ "Tài liệu mẫu dùng để kiểm thử hệ thống, không phải văn bản chính thức của Trường và không có giá trị áp dụng."
- Chữ ký chỉ ghi "(Đã ký)", người ký là tên giả định, không có con dấu.
- Mọi tài liệu seed vào hệ thống có từ khóa `tai-lieu-mau-academic-v1`.

## Thể thức

Văn bản được trình bày theo thể thức văn bản hành chính (Nghị định 30/2020/NĐ-CP):
- **Khổ giấy và font:** A4, Times New Roman 14, lề trái 3 cm, lề phải 1,5 cm, số trang từ trang 2.
- **Phần đầu:** cơ quan ban hành, số và ký hiệu, quốc hiệu và tiêu ngữ, địa danh và ngày tháng.
- **Phần cuối:** nơi nhận và khối chữ ký.

| Danh mục | Loại văn bản | Tài liệu | File |
|---|---|---|---|
| `quy-dinh-quy-che` | Quyết định kèm Quy chế/Quy định | Đào tạo (24 điều), học bổng KKHT (12 điều), rèn luyện (13 điều), tốt nghiệp (10 điều) | PDF 4–9 trang |
| `quy-dinh-quy-che` | Quyết định kèm Quy định | Học phí và miễn giảm (11 điều), khen thưởng và kỷ luật (13 điều), có bảng | DOCX |
| `cam-nang-sinh-vien` | Hướng dẫn của phòng chức năng | Đăng ký học phần, thủ tục một cửa, chuẩn ngoại ngữ | DOCX |
| `thong-bao-chung` | Thông báo | Kế hoạch học kỳ I 2026–2027, xét tốt nghiệp tháng 12/2026 | DOCX |
| `thong-bao-chung` | Thông báo, không có tiêu đề mục | Xét học bổng học kỳ II 2025–2026 | PDF |
| `ban-tin-xu-huong` | Bản tin sinh viên | AI trong học tập, cuộc thi năng lượng xanh | DOCX |

Các điều khoản được viết để **dẫn chiếu chéo nhau**, phục vụ câu hỏi nhiều bước, ví dụ:
- Cảnh báo học vụ giới hạn số tín chỉ và loại khỏi diện xét học bổng.
- Mức học bổng tính từ đơn giá tín chỉ trong quy định học phí.
- Kỷ luật giới hạn xếp loại rèn luyện và làm giảm hạng tốt nghiệp.
- Điểm cộng rèn luyện từ bản tin bị chặn bởi điểm tối đa của tiêu chí.

## Cấu trúc

- `<danh mục>/<key>.md`: nguồn nội dung. Front matter chứa các phần hành chính (số hiệu, ngày, căn cứ, người ký...); phần thân là nội dung văn bản.
- `files/`: file gốc đã dựng (PDF, DOCX) và `manifest.json` (SHA-256 của file và của nguồn). Các file này được commit, nên seed và kiểm tra không cần Word.
- `evals/academic/corpus.py`: dàn trang DOCX (python-docx) và xuất PDF bằng Microsoft Word.

## Bộ câu hỏi golden

`evals/datasets/academic_rag_v1.jsonl`, 114 câu. Định nghĩa các trường nằm trong `evals/academic/golden.py`.

| Route | Kỳ vọng | Số câu |
|---|---|---|
| `simple_retrieval` | Trả lời | 60 |
| `simple_retrieval` | Chuyển cán bộ (không tài liệu nào có) | 6 |
| `multi_step_retrieval` | Trả lời từ 2–3 điều khoản | 30 |
| `out_of_scope` | Từ chối (có 1 câu prompt injection) | 10 |
| `uncertain` | Hỏi làm rõ | 8 |

`evals/harness/tests/test_academic_golden.py` (chạy trong CI) kiểm tra:
- Mọi điều khoản được trích dẫn có thật, và mọi dữ kiện nằm trong điều khoản đó.
- Câu nhiều bước dẫn ít nhất 2 điều khoản.
- File trong `files/` đã được dựng lại sau lần sửa nguồn gần nhất.
- Văn bản có đủ các thành phần thể thức.

## Sử dụng

```bash
npm run seed:mock-corpus                          # dry run: liệt kê tài liệu
npm run seed:mock-corpus -- --build               # dựng lại files/ (Windows, cần Microsoft Word)
npm run seed:mock-corpus -- --check               # chạy extractor thật trên files/, đối chiếu bộ golden (không cần DB)
npm run seed:mock-corpus -- --apply               # tải lên, trích xuất, duyệt, index qua pipeline thật
npm run seed:mock-corpus -- --remove              # liệt kê tài liệu mẫu đã seed
npm run seed:mock-corpus -- --remove --apply      # xóa toàn bộ tài liệu mẫu (dòng, file, chunk)
```

`--apply` cần `DATABASE_URL`, Supabase Storage, `OPENAI_API_KEY` và tài khoản `DEV_ADMIN_EMAIL`. Script tự chạy các job trong hàng đợi, không cần bật worker, và bỏ qua tài liệu đã index.

Sửa nội dung: sửa file `.md`, chạy `--build`, rồi `--check`. Sau đó chạy `--remove --apply` và `--apply` để thay bản trong hệ thống.

## Lưu ý khi đánh giá

- **Tài liệu thật cùng chủ đề:** knowledge base dev còn có tài liệu thật về học bổng với số liệu khác. Lần đo ngày 19/11/2026, khoảng 11% chunk trong top 5 đến từ tài liệu không phải mẫu. Khi benchmark, giới hạn truy xuất vào tài liệu có từ khóa `tai-lieu-mau-academic-v1`.
- **Đo nền truy xuất (top 5, 19/11/2026, 142 chunk):**
  - Câu đơn giản: 95% có điều khoản bằng chứng.
  - Câu nhiều bước: 57% lấy đủ mọi điều khoản trong một lượt. Đây là khoảng trống Agent cần lấp.
- **Số trang:** chỉ tài liệu PDF có số trang thật; tài liệu DOCX luôn là trang 1.
- **Nhiễu thật:** phần đầu văn bản (quốc hiệu, căn cứ, nơi nhận) được trích xuất cùng nội dung như với văn bản thật.
