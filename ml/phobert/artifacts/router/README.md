# PhoBERT Semantic Router Model Artifacts

Thư mục này lưu trữ các tệp cấu hình, từ vựng và checkpoint của mô hình PhoBERT Semantic Router (v2-INT8) phục vụ phân loại ý định câu hỏi học vụ EPU.

## 1. Danh mục các tệp được lưu trong Git:
- `config.json`: Cấu hình kiến trúc PhoBERT và 3 nhãn phân loại.
- `id2label.json`: Bảng ánh xạ ID sang nhãn (`0: simple_retrieval`, `1: multi_step_retrieval`, `2: out_of_scope`).
- `tokenizer_config.json`, `vocab.txt`, `bpe.codes`, `added_tokens.json`: Tokenizer BPE tiếng Việt của PhoBERT.
- `confusion_matrix_comparison.png`: Ảnh ma trận nhầm lẫn đối sánh Baseline vs Fine-tuned.

## 2. Các tệp trọng số lớn (Excluded from Git do giới hạn 100MB):
- `model_quantized.onnx` (~135.8 MB): Đồ thị ONNX lượng tử hóa INT8 dùng để chạy suy luận trên CPU trong FastAPI.
- `model.onnx` (~540 MB): Đồ thị ONNX FP32 gốc.
- `model.safetensors` (~540 MB): Checkpoint PyTorch gốc sau khi fine-tune.

### Hướng dẫn tải / khôi phục trọng số ONNX:
1. Huấn luyện lại trên Google Colab qua notebook `ml/phobert/train_colab.ipynb` và tải `router_artifacts.zip`.
2. Hoặc giải nén gói `router_artifacts.zip` vào thư mục này:
   ```bash
   Expand-Archive -Path router_artifacts.zip -DestinationPath ml/phobert/artifacts/router -Force
   ```
3. Sau khi giải nén, FastAPI dùng file `PHOBERT_MODEL_FILE` (mặc định `model.onnx`) khi `ROUTER_MODE=phobert`; thiếu file đó thì dùng file còn lại.

> **Lưu ý (2026-12-11):** bản `model_quantized.onnx` của lần export đầu chỉ đạt 87.4% trên tập test (bản gốc 95.6%) vì nén cả lớp embedding và lớp phân loại. `export_onnx.py` đã sửa cách nén (theo kênh, giữ lớp phân loại và embedding: 94.8%). Máy dev đã thay bằng bản nén mới (2026-12-12, 284 MB, 94.8%, ~97 ms/câu; bản cũ đổi tên `model_quantized_v1_old.onnx`) và đặt `PHOBERT_MODEL_FILE=model_quantized.onnx`. Lý do định tuyến trong chat ghi tên file đang dùng, ví dụ `PhoBERT (model_quantized.onnx) dự đoán nhãn ...`.
