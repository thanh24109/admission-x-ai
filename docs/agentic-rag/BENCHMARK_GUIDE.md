# HƯỚNG DẪN BENCHMARK & ĐÁNH GIÁ THỰC TẾ
## Hệ thống Phân loại PhoBERT Router & Agentic RAG
### Dự án: Admission X AI – Trường Đại học Điện lực (EPU)

Tài liệu này được biên soạn dành cho nhà quản trị dự án và đội ngũ kỹ thuật nhằm chuẩn hóa phương pháp đo lường, đánh giá năng lực và kiểm chứng chất lượng của mô hình trước khi đưa vào vận hành thực tế.

---

## 1. Bản chất Phân chia Dữ liệu: Tỷ lệ 70 / 15 / 15

Trong bài toán xây dựng bộ phân loại câu hỏi tiếng Việt chuyên biệt cho học vụ với tập dữ liệu **900 câu mẫu** (300 câu/nhãn), việc phân chia tập dữ liệu được thiết kế theo tỷ lệ **70% Train / 15% Validation / 15% Test**.

### 1.1. Vai trò của 3 tập dữ liệu độc lập

```
                      TỔNG BỘ DỮ LIỆU: 900 CÂU
   ┌──────────────────────────────┬────────────────┬────────────────┐
   │         TẬP TRAIN            │    TẬP VAL     │    TẬP TEST    │
   │       70% (630 câu)          │ 15% (135 câu)  │ 15% (135 câu)  │
   │       210 câu/nhãn           │  45 câu/nhãn   │  45 câu/nhãn   │
   └──────────────────────────────┴────────────────┴────────────────┘
            │                             │                │
            ▼                             ▼                ▼
     Mô hình học trọng số           "Thi thử nội bộ"   "Thi tốt nghiệp"
       (Fine-tuning)             Chọn epoch tối ưu,    Chấm điểm mù độc lập,
                                chỉnh threshold 0.75     chốt kết quả cuối
```

### 1.2. Tại sao không dùng tỷ lệ 80 / 20 hay 70 / 20 / 10?

| Phương án | Phân bổ số lượng | Nhược điểm chí mạng trong thực tế |
| :--- | :--- | :--- |
| **80 / 20** *(Không có Val)* | • Train: 720 câu<br>• Test: 180 câu | **Hiện tượng "Lộ đề thi" (Data Leakage):** Khi cần tinh chỉnh siêu tham số (chọn số vòng học epoch, điều chỉnh ngưỡng tự tin 0.75), lập trình viên buộc phải nhìn vào tập Test. Điều này khiến mô hình đạt điểm cao "ảo" trên bài test nhưng khi gặp câu hỏi thực tế của sinh viên thì lại đoán sai. |
| **70 / 20 / 10** *(Test quá nhỏ)* | • Train: 630 câu<br>• Val: 180 câu<br>• Test: 90 câu *(Chỉ 30 câu/nhãn)* | **Phương sai thống kê quá lớn:** Ở tập Test chỉ có 30 câu cho mỗi nhãn. Nếu mô hình đoán sai chỉ **1 câu**, độ chính xác đã bị tụt ngay **3.3%** ($1/30$). Kết quả chấm điểm bị yếu tố ngẫu nhiên chi phối cao, không đủ tin cậy để làm căn cứ nghiệm thu. |
| **70 / 15 / 15** *(Chuẩn đề xuất)* | • Train: 630 câu<br>• Val: 135 câu<br>• Test: 135 câu *(45 câu/nhãn)* | **Cân bằng tối ưu:** Tập Train 630 câu đủ lớn để fine-tune PhoBERT (vốn là mô hình nền tảng đã hiểu tiếng Việt). Tập Val 135 câu đủ để tìm điểm dừng sớm (early stopping). Tập Test 135 câu (45 câu/nhãn) đủ dày dặn để mang tính đại diện thống kê vững chắc. |

### 1.3. Nguyên tắc Phân chia theo Nhóm (Group Partitioning)
Một câu hỏi học vụ có thể có 3–4 biến thể diễn đạt khác nhau (ví dụ: *"Khi nào bị cảnh báo học tập?"* và *"Sinh viên bị cảnh báo học vụ trong trường hợp nào?"*).  
* **Quy tắc bắt buộc:** Toàn bộ các biến thể của cùng một chủ đề gốc phải được xếp vào **cùng 1 nhóm (group)** và đưa vào Train hoặc Test, tuyệt đối không để biến thể của cùng một câu xuất hiện ở cả hai tập, nhằm triệt tiêu hoàn toàn hiện tượng học vẹt.

---

## 2. 4 Thước Đo Nghiệp Vụ Thực Tế (Operational Metrics)

Thay vì chỉ nhìn vào một chỉ số học thuật trừu tượng như **Macro F1-score**, hệ thống được đo lường thông qua **4 chiều đánh giá trực quan**:

### 2.1. Thước đo 1: Độ chính xác theo Từng Nhóm Câu hỏi (Per-Category Accuracy)
Đưa 135 câu hỏi trong tập Test (chưa từng xuất hiện lúc học) qua mô hình và đo trực tiếp tỷ lệ đoán đúng:

1. **Nhóm Câu hỏi Đơn giản (`simple_retrieval` - 45 câu):**  
   - Mục tiêu: $\ge 93\%$ (Tối thiểu 42/45 câu đoán đúng).
   - Đại diện: Tra cứu 1 điều khoản, số tín chỉ, định nghĩa thang điểm.
2. **Nhóm Câu hỏi Phức tạp / Đa bước (`multi_step_retrieval` - 45 câu):**  
   - Mục tiêu: $\ge 91\%$ (Tối thiểu 41/45 câu đoán đúng).
   - Đại diện: Đối chiếu điều kiện kép, học bổng kết hợp cảnh báo, hạ hạng tốt nghiệp.
3. **Nhóm Ngoài phạm vi (`out_of_scope` - 45 câu):**  
   - Mục tiêu: $\ge 95\%$ (Tối thiểu 43/45 câu chặn đứng thành công).
   - Đại diện: Thời tiết, code python, hỏi chuyện cười, chủ đề ngoài học vụ.

---

### 2.2. Thước đo 2: Kiểm soát 3 Rủi ro "Bắt Nhầm" Tai Hại (Risk Gates)

Không phải mọi lỗi sai đều có hậu quả như nhau. Ta đo lường thông qua Ma trận nhầm lẫn (Confusion Matrix) với các ngưỡng khống chế nghiêm ngặt:

```
                      MÔ HÌNH DỰ ĐOÁN
                 Simple       Multi-Step     Out-of-Scope
             ┌──────────────┬──────────────┬──────────────┐
  Simple     │   CHÍNH XÁC  │ RỦI RO 2 (Nhẹ│ RỦI RO 3     │
             │   (Standard) │ - Tốn token) │ (NGUY HIỂM)  │
             ├──────────────┼──────────────┼──────────────┤
  Multi-Step │ RỦI RO 1     │   CHÍNH XÁC  │ RỦI RO 3     │
             │ (NGUY HIỂM)  │   (Agent)    │ (NGUY HIỂM)  │
             ├──────────────┼──────────────┼──────────────┤
  Out-Scope  │ Lọt rác      │ Lọt rác      │   CHÍNH XÁC  │
             │ (Nhẹ)        │ (Tốn token)  │   (Chặn tức  │
             └──────────────┴──────────────┴──────────────┘
```

* **RỦI RO LOẠI 1 (Hỏi phức tạp bị đoán nhầm thành đơn giản):**  
  * *Hậu quả:* Agent không được kích hoạt; hệ thống chạy Standard RAG trả lời cụt ngủn 1 câu, làm sinh viên hiểu sai quy chế.
  * *Mục tiêu Benchmark:* **Tỷ lệ này bắt buộc phải $< 5\%$** (Tối đa 2/45 câu).
* **RỦI RO LOẠI 2 (Hỏi đơn giản bị đoán nhầm thành phức tạp):**  
  * *Hậu quả:* Câu hỏi dễ nhưng bot lại bật Agent đi tra cứu nhiều vòng. Câu trả lời vẫn đúng nhưng tốn thêm token và mất thêm 1–2 giây.
  * *Mục tiêu Benchmark:* **Chấp nhận được ở mức $< 10\%$**.
* **RỦI RO LOẠI 3 (Hỏi học vụ bị đoán nhầm thành Ngoài phạm vi):**  
  * *Hậu quả:* Sinh viên hỏi thật về học tập nhưng bot lại lạnh lùng từ chối: *"Tôi chỉ trả lời học vụ EPU, câu này ngoài phạm vi"*. Đây là lỗi gây bức xúc nhất cho người dùng.
  * *Mục tiêu Benchmark:* **Tỷ lệ này bắt buộc tiệm cận $0\%$** (Tối đa 0 hoặc 1 câu).

---

### 2.3. Thước đo 3: Độ "Biết Mình Biết Ta" (Confidence Threshold = 0.75)

Một mô hình AI thông minh không phải là mô hình luôn cố đoán bừa trong mọi hoàn cảnh, mà là mô hình **biết khi nào mình không đủ dữ kiện**:

* **Cơ chế hoạt động:**
  Mô hình PhoBERT xuất ra xác suất cho cả 3 nhãn ($P_{\text{simple}} + P_{\text{multi}} + P_{\text{out}} = 1.0$).
  * Nếu $\max(P) \ge 0.75$: Hệ thống tự tin thực hiện phân luồng theo nhãn có xác suất cao nhất.
  * Nếu $\max(P) < 0.75$: Hệ thống xác định câu hỏi quá ngắn, mập mờ hoặc lưỡng lự $\rightarrow$ Tự động gán nhãn `uncertain` (Cần làm rõ).
* **Bài kiểm thử Benchmark:**
  Đưa vào 20 câu hỏi cố tình mập mờ (ví dụ: *"học phí"*, *"bị điểm D"*, *"cho em hỏi"*).
  * *Mục tiêu:* $\ge 90\%$ (18/20 câu) phải kích hoạt thành công phản hồi làm rõ: *"Câu hỏi của bạn khá ngắn hoặc chưa đủ thông tin, bạn vui lòng nói rõ hơn thắc mắc về học vụ..."*, **không tốn token gọi RAG hay Agent**.

---

### 2.4. Thước đo 4: Hiệu Năng Kỹ Thuật & Chi Phí Hạ Tầng

Mô hình phân loại nằm ở ngay "cửa ngõ" của hệ thống, nên tốc độ và chi phí tài nguyên là yếu tố sống còn:

| Tiêu chí | Mục tiêu Benchmark | Ý nghĩa thực tế |
| :--- | :---: | :--- |
| **Độ trễ suy luận (Latency)** | **$< 30 - 50\text{ ms}$ / câu** | Nhanh hơn chớp mắt, sinh viên hoàn toàn không nhận thấy thời gian trễ trước khi bot bắt đầu trả lời. |
| **Dung lượng mô hình** | **$\approx 400\text{ MB}$** | Checkpoint gọn nhẹ, tải vào RAM chỉ mất 1–2 giây khi server khởi động. |
| **Bộ nhớ RAM tiêu thụ** | **$< 1\text{ GB}$ RAM** | Chạy êm ái trên máy chủ FastAPI hiện tại, không gây nghẽn bộ nhớ. |
| **Yêu cầu GPU** | **$0\text{ VNĐ}$ (Chạy trên CPU)** | Không cần thuê card đồ họa đắt đỏ (A100/T4) trên server production; CPU thông thường vẫn xử lý mượt mà hàng trăm request/phút. |

---

## 3. Quy Trình Huấn Luyện & Benchmark Chuẩn 4 Bước

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ BƯỚC 1: DATASET │ ──► │ BƯỚC 2: TRAIN   │ ──► │ BƯỚC 3: TEST    │ ──► │ BƯỚC 4: REPORT  │
│ 900 câu (3 nhãn)│     │ PhoBERT + Val   │     │ Chấm điểm mù    │     │ Xuất Confusion  │
│ Chia 70/15/15   │     │ Early Stopping  │     │ trên 135 câu    │     │ Matrix & Rủi ro │
└─────────────────┘     └─────────────────┘     └─────────────────┘     └─────────────────┘
```

1. **Bước 1 (Chuẩn bị dữ liệu):** Xuất file `train.jsonl` (630 mẫu), `val.jsonl` (135 mẫu), `test.jsonl` (135 mẫu) có gắn nhãn và mã group rõ ràng.
2. **Bước 2 (Huấn luyện có kiểm soát):**
   - Base model: `vinai/phobert-base` (chuyên ngữ tiếng Việt).
   - Tối ưu hóa: AdamW, Learning Rate $2\times 10^{-5}$, Warmup ratio $0.1$.
   - Giám sát qua tập Val: Sau mỗi epoch, nếu loss trên tập Val không giảm trong 3 lần liên tiếp $\rightarrow$ Kích hoạt **Early Stopping** để chống học vẹt.
3. **Bước 3 (Kiểm tra mù trên tập Test):**
   - Đưa tập Test vào mô hình vừa lưu.
   - Ghi nhận dự đoán, điểm xác suất và thời gian thực thi của từng câu.
4. **Bước 4 (Xuất Báo cáo Nghiệm thu):**
   - In Ma trận nhầm lẫn (Confusion Matrix).
   - Thống kê danh sách cụ thể các câu bị đoán sai (nếu có) để phân tích nguyên nhân.
   - Đối chiếu với 4 Tiêu chí Nghiệm thu của Giai đoạn 3.

---

## 4. Tiêu Chí Nghiệm Thu Giai đoạn 3 (Checklist)

- [ ] Bộ dataset 900 câu phân chia đúng tỷ lệ 70% Train / 15% Val / 15% Test, không rò rỉ nhóm.
- [ ] Tỷ lệ đoán đúng trên tập Test đạt $\ge 90\%$ (tương đương Macro F1 $\ge 0.88$).
- [ ] Rủi ro loại 1 (Hỏi phức tạp bắt nhầm sang đơn giản) kiểm soát dưới $5\%$.
- [ ] Rủi ro loại 3 (Hỏi học vụ bắt nhầm sang ngoài phạm vi) kiểm soát dưới $1\%$.
- [ ] Thời gian suy luận trung bình trong FastAPI đạt $< 50\text{ ms}$ trên CPU.
- [ ] Ngưỡng threshold 0.75 chuyển các câu hỏi mập mờ sang `uncertain` chuẩn xác $\ge 90\%$.
- [ ] Cho phép bật/tắt linh hoạt qua biến môi trường `ROUTER_MODE=rules|phobert` mà không cần sửa code.
