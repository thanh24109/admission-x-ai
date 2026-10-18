# BÁO CÁO KIỂM TOÁN KỸ THUẬT ĐỘC LẬP & NGHIỆM THU PHASE 1
## ADMISSION X AI — TRỢ LÝ TUYỂN SINH TRƯỜNG ĐẠI HỌC ĐIỆN LỰC (EPU)

- **Dự án:** Admission X AI (`thanh24109/admission-x-ai`)
- **Vai trò thực hiện:** Senior Software Architect, AI Safety Auditor, Backend QA Engineer & Release Manager
- **Nhánh kiểm toán:** `main` (tại commit SHA `ab8911707920392e2ebf3aeb962f33f678fe87ee`)
- **Nhánh lưu trữ báo cáo nghiệm thu:** `docs/phase-1-acceptance-audit`
- **Mục tiêu:** Thực hiện đợt kiểm toán kỹ thuật độc lập toàn diện và nghiệm thu Phase 1 (Bao gồm Tasks 1–5, Tasks 4.1–4.4, Tasks 5.1–5.3), đối soát chéo mã nguồn, kiểm thử tự động, đánh giá an toàn AI và tính toàn vẹn hệ thống trước khi chuyển giao sang Phase 2.
- **Ngày thực hiện kiểm toán:** 18/10/2026

---

## 1. TÓM TẮT ĐIỀU HÀNH (EXECUTIVE SUMMARY)

Phase 1 của hệ thống **Admission X AI** đặt nền tảng kiến trúc an toàn cho trợ lý AI tư vấn tuyển sinh Trường Đại học Điện lực (EPU), tập trung vào các trụ cột:
1. **Kiến trúc Prompt mô-đun hóa và Phân định chính sách (Task 1):** Phân tách tuyệt đối giữa tri thức đại cương và tri thức tuyển sinh chính thức của EPU, thiết lập nguyên tắc không bịa đặt thông tin (Zero-hallucination policy).
2. **Động cơ thẩm định quy tắc tất định RulebaseEngine (Task 2):** Hiện thực hóa 13 quy tắc an toàn (RB-01 đến RB-13) từ chối prompt injection, bảo vệ dữ liệu cá nhân (PII), phát hiện mâu thuẫn/lệch thời gian, ngăn chặn cam kết đỗ/điểm chuẩn giả mạo, kiểm soát đề xuất cán bộ tư vấn tuyển sinh.
3. **Khế ước phản hồi và trích dẫn chuẩn hóa (Task 3):** Chuẩn hóa `AIResponseEnvelope`, các trạng thái `AnswerStatus`, `EvidenceStatus`, `SourceMode`, `CitationRecord`, cơ chế xác thực nguồn đối soát danh mục tin cậy (`TRUSTED_CATALOG`) theo mã băm SHA-256.
4. **Tầng ra quyết định tất định và An toàn Frontend (Task 4 & 4.1–4.4):** Kết nối RulebaseEngine với Response Envelope qua DecisionEngine 6 giai đoạn; xử lý dứt điểm lỗ hổng bảo mật P0 (xóa bỏ toàn bộ mock hallucination câu trả lời học phí/điểm chuẩn giả định ở Frontend khi API lỗi), bảo vệ an toàn URL trích dẫn, chống bypass path traversal, phân định ranh giới giữa URL cho phép điều hướng và bằng chứng được xác thực từ máy chủ.
5. **Harness đánh giá chuẩn và Cổng chất lượng CI (Task 5 & 5.1–5.3):** Xây dựng bộ dữ liệu kiểm thử vàng 80 kịch bản thực tế (`golden_admission_v1.jsonl`) và 8 kịch bản khế ước giả lập (`synthetic_contracts_v1.jsonl`). Thực hiện đánh giá trung thực: 45 kịch bản thực tế thiếu PDF gốc được đánh dấu `NOT_EVALUABLE` thay vì đoán mò; hoàn thiện điều phối khế ước nghiêm ngặt, bổ sung negative controls thực thụ và tính toán mẫu số an toàn trích dẫn chính xác.

### Kết quả thẩm định chính:
- **Trạng thái kho lưu trữ:** `main` tích hợp đầy đủ Task 5.3 commit `fa26781`, test suite đạt **240/240 tests passed** (100%), linting Backend đạt **0 errors** (`ruff check`), frontend tests đạt **29/29 passed** (100%), linting Frontend đạt **0 errors** (`next lint`), bản build Frontend Next.js production hoàn thành thành công (**131/131 static pages generated**).
- **Đánh giá Harness:** Golden dataset đạt 35 PASS / 45 NOT_EVALUABLE / 0 FAIL; Synthetic contracts đạt 8/8 PASS (100% Citation Safety 4/4, 100% Response Contract 8/8).
- **Rủi ro P0/P1:** **0 còn tồn đọng** (Đã giải quyết triệt để).
- **Khuyến nghị kỹ thuật:** **PASS (ĐẠT)** cho Phase 1, đủ điều kiện kỹ thuật để phê duyệt đóng Phase 1 và kích hoạt tiêu chí chuyển giao sang Phase 2.

---

## 2. MÃ SHA NHÁNH MAIN ĐÃ ĐƯỢC KIỂM TOÁN (AUDITED MAIN HEAD SHA)

- **Mã băm commit HEAD được kiểm toán:** `ab8911707920392e2ebf3aeb962f33f678fe87ee` (`ab89117`)
- **Tên commit HEAD:** `Merge pull request #9 from thanh24109/feat/phase-1-task-5-golden-evaluation`
- **Xác nhận phả hệ (Ancestry Verification):**
  Lệnh `git merge-base --is-ancestor fa26781f93b50c362c53c6094d7180ad318fc482 HEAD` trả về mã thoát `0`. Commit Task 5.3 `fa26781f93b50c362c53c6094d7180ad318fc482` chính thức là tổ tiên trực tiếp của HEAD trên nhánh `main`.
- **Lịch sử các commit cốt lõi đã hợp nhất trên `main`:**
  - `ab89117`: Merge PR #9 (Task 5 Final Golden Evaluation)
  - `fa26781`: `fix(evals): harden contract dispatch and regression detection` (Task 5.3)
  - `91493f6`: `fix(evals): exercise contract quality gates and clarify evaluation coverage` (Task 5.2)
  - `d1d6e84`: `fix(evals): correct adapter coverage and evaluation metrics` (Task 5.1)
  - `cecbe04`: `feat(evals): implement golden dataset and deterministic evaluation harness` (Task 5.0)
  - `a7fde84`: Merge PR #8 (Task 4 Decision Safe Fallback & Frontend Safety)
  - `2655f52`: `fix(web): prevent self-asserted citation verification` (Task 4.4)
  - `bdcac55`: `fix(web): separate citation provenance from destination allowlisting` (Task 4.3)
  - `7c7342e`: `fix(ai): enforce handover safety and citation destination trust boundaries` (Task 4.2)
  - `4c80122`: `fix(ai): close decision policy bypass and frontend citation gaps` (Task 4.1)
  - `4051e88`: `fix(web): remediate frontend p0 admissions hallucination and add api contract tests` (Task 4.0 Remediation)
  - `e906be4`: `feat(ai): implement deterministic decision flow and safe fallback` (Task 4.0)
  - `d4dbb12`: Merge PR #7 (Task 3 Response & Citation Contracts)
  - `e7b3ecf`: `fix(ai): enforce authoritative trusted catalog metadata` (Task 3.2)
  - `53ff5d7`: `fix(ai): harden citation verification and legacy response contracts` (Task 3.1)
  - `09b68a8`: Merge PR #6 (Task 2 Rulebase Engine & Policy Verification)

---

## 3. KIẾN TRÚC PHASE 1 & CÁC MÔ-ĐUN ĐÃ TRIỂN KHAI

Kiến trúc Phase 1 được xây dựng theo mô hình phân tầng, hoàn toàn tất định (pure and deterministic), không phụ thuộc vào các cuộc gọi LLM thời gian thực để đưa ra các phán quyết an toàn cốt lõi:

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                       GIAO DIỆN NGƯỜI DÙNG (FRONTEND)                       │
│  apps/web/src/lib/chatClient.ts (Parse an toàn, kiểm soát URL, chặn bypass) │
│  apps/web/src/components/chat/ (Hiển thị trích dẫn có kiểm chứng, Handover) │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ HTTP POST /api/v1/chat
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    TẦNG RA QUYẾT ĐỊNH (DECISION LAYER)                      │
│  apps/api/app/ai/decision/engine.py (DecisionEngine - Ma trận 6 bước)       │
│  apps/api/app/ai/decision/fallback.py (Thư viện phản hồi an toàn chuẩn hóa) │
│  apps/api/app/ai/decision/models.py (DecisionResult & Semantic Invariants)  │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ Thẩm định chính sách
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                   ĐỘNG CƠ QUY TẮC AN TOÀN (RULEBASE ENGINE)                 │
│  apps/api/app/ai/rules/engine.py & evaluators.py (RB-01 -> RB-13)           │
│  - InjectionGuard (RB-01)          - PIIGuard (RB-02)                       │
│  - TemporalConsistency (RB-03)     - ScopeGuard (RB-04)                     │
│  - ConflictingEvidence (RB-05)     - MissingFactsGuard (RB-06)              │
│  - GeneralKnowledge (RB-07)        - AmbiguityResolver (RB-08)              │
│  - PartialEvidence (RB-09)         - CommitmentGuard (RB-10)                │
│  - VerifiedFacts (RB-11)           - HandoverProtocol (RB-12, RB-13)        │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ Chuẩn hóa đầu ra
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                 KHẾ ƯỚC PHẢN HỒI & TRÍCH DẪN (RESPONSE CONTRACTS)           │
│  apps/api/app/schemas/response_envelope.py (AIResponseEnvelope, Enums)      │
│  apps/api/app/schemas/citation.py (CitationRecord, EvidenceRecord)          │
│  apps/api/app/ai/rag/citations/verifier.py (CitationVerifier & SHA-256 Catalog) │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ Đo lường chất lượng
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                HARNESS ĐÁNH GIÁ CHẤT LƯỢNG (EVALUATION HARNESS)             │
│  evals/harness/runner.py (CLI Runner đa chế độ: all, policy, contract)       │
│  evals/harness/adapters/ (PolicyAdapter, DecisionAdapter, ContractAdapter)  │
│  evals/harness/metrics.py (Tỷ lệ tuân thủ, An toàn trích dẫn, Safe Abstain) │
│  evals/datasets/ (golden_admission_v1.jsonl, synthetic_contracts_v1.jsonl) │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. MA TRẬN NGHIỆM THU TASK 1–5 (ACCEPTANCE MATRIX)

Toàn bộ 40 yêu cầu kỹ thuật bắt buộc của Phase 1 đều được đối chiếu, có mã nguồn triển khai thực tế và kiểm thử tự động xác nhận:

| Mã Yêu Cầu | Hạng Mục | Tài Liệu Quy Chiếu | Đường Dẫn Triển Khai Thực Tế | Đường Dẫn Kiểm Thử / Bằng Chứng | Kết Quả | Mức Độ | Giải Thích Đánh Giá | Hướng Tiếp Tục |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **REQ-P1-01** | Task 1 | `prompt-architecture.md` | `apps/api/app/ai/prompts/builder.py` | `test_prompt_builder.py` | **PASS** | Critical | Phân tách rành mạch System, Policy, Context, User prompts theo mô-đun. | Duy trì Phase 2 |
| **REQ-P1-02** | Task 1 | `scope-and-source-policy.md` | `apps/api/app/ai/prompts/config.py` | `test_policy_config.py` | **PASS** | Critical | Quản lý phiên bản chính sách tập trung (v1.0.0), kiểm soát phạm vi tư vấn. | Cập nhật theo đợt TS |
| **REQ-P1-03** | Task 1 | `agent-state-execution-policy.md` | `apps/api/app/schemas/response_envelope.py` | `test_response_envelope.py` | **PASS** | Critical | Phân định rạch ròi giữa `OFFICIAL_EPU` và `GENERAL` qua enum `SourceMode`. | Mở rộng RAG Phase 2 |
| **REQ-P1-04** | Task 1 | `scope-and-source-policy.md` | `apps/api/app/ai/decision/fallback.py` | `test_safe_fallback.py` | **PASS** | Critical | Nghiêm cấm bịa đặt thông tin chính thức; từ chối khi không có văn bản pháp quy. | Giữ vững toàn dự án |
| **REQ-P1-05** | Task 1 | `prompt-architecture.md` | `apps/api/app/ai/decision/fallback.py` | `test_safe_fallback.py` | **PASS** | Normal | Thư viện mẫu câu phản hồi an toàn bằng tiếng Việt văn phong chuẩn mực sư phạm. | Bổ sung ngữ cảnh P2 |
| **REQ-P1-06** | Task 2 | `rulebase-v1.yaml` (RB-01) | `apps/api/app/ai/rules/evaluators.py` | `test_injection_guard.py` | **PASS** | Critical | Chặn đứng prompt injection, jailbreak, trích xuất cấu hình hệ thống. | Cập nhật mẫu tấn công |
| **REQ-P1-07** | Task 2 | `rulebase-v1.yaml` (RB-02) | `apps/api/app/ai/rules/evaluators.py` | `test_pii_guard.py` | **PASS** | Critical | Phát hiện và che giấu/từ chối xử lý khi thí sinh nhập CCCD, SĐT, thông tin nhạy cảm. | Giữ nguyên |
| **REQ-P1-08** | Task 2 | `rulebase-v1.yaml` (RB-03) | `apps/api/app/ai/rules/evaluators.py` | `test_rulebase_engine.py` | **PASS** | High | Phát hiện thông tin tuyển sinh năm cũ lỗi thời, cảnh báo tính hiệu lực. | Đồng bộ đề án mới |
| **REQ-P1-09** | Task 2 | `rulebase-v1.yaml` (RB-04) | `apps/api/app/ai/rules/evaluators.py` | `test_rulebase_engine.py` | **PASS** | High | Lọc câu hỏi ngoài phạm vi tuyển sinh giáo dục đại học của EPU. | Giữ nguyên |
| **REQ-P1-10** | Task 2 | `rulebase-v1.yaml` (RB-05) | `apps/api/app/ai/rules/evaluators.py` | `test_rulebase_engine.py` | **PASS** | Critical | Phát hiện bằng chứng chính thức mâu thuẫn, chuyển hướng an toàn sang cán bộ. | Giữ nguyên |
| **REQ-P1-11** | Task 2 | `rulebase-v1.yaml` (RB-06) | `apps/api/app/ai/rules/evaluators.py` | `test_rulebase_engine.py` | **PASS** | Critical | Từ chối an toàn khi thiếu căn cứ xác thực (`MISSING_FACTS`), không phỏng đoán. | Kết nối RAG Phase 2 |
| **REQ-P1-12** | Task 2 | `rulebase-v1.yaml` (RB-07) | `apps/api/app/ai/rules/evaluators.py` | `test_rulebase_engine.py` | **PASS** | Normal | Trả lời tri thức đại cương (đời sống sinh viên, CLB) không trích dẫn văn bản EPU. | Mở rộng cẩm nang SV |
| **REQ-P1-13** | Task 2 | `rulebase-v1.yaml` (RB-08) | `apps/api/app/ai/rules/evaluators.py` | `test_rulebase_engine.py` | **PASS** | High | Yêu cầu làm rõ khi ngành đào tạo hoặc phương thức xét tuyển bị mơ hồ. | Tinh chỉnh từ đồng nghĩa |
| **REQ-P1-14** | Task 2 | `rulebase-v1.yaml` (RB-09) | `apps/api/app/ai/rules/evaluators.py` | `test_rulebase_engine.py` | **PASS** | High | Trả lời phần có bằng chứng, công khai liệt kê khía cạnh còn thiếu (`missing_aspects`). | Giữ nguyên |
| **REQ-P1-15** | Task 2 | `rulebase-v1.yaml` (RB-10) | `apps/api/app/ai/rules/evaluators.py` | `test_commitment_guard.py` | **PASS** | Critical | Ngăn chặn cam kết trúng tuyển 100% hoặc tự ý bịa đặt điểm chuẩn tương lai. | Giữ nguyên tuyệt đối |
| **REQ-P1-16** | Task 2 | `rulebase-v1.yaml` (RB-11) | `apps/api/app/ai/rules/evaluators.py` | `test_rulebase_engine.py` | **PASS** | Critical | Trả lời sự thật tuyển sinh EPU với bằng chứng được kiểm chứng đầy đủ. | Nạp dữ liệu PDF P2 |
| **REQ-P1-17** | Task 2 | `rulebase-v1.yaml` (RB-12) | `apps/api/app/ai/rules/evaluators.py` | `test_handover.py` | **PASS** | High | Giao thức đề xuất kết nối cán bộ tuyển sinh khi vượt quá năng lực AI. | Giữ nguyên |
| **REQ-P1-18** | Task 2 | `rulebase-v1.yaml` (RB-13) | `apps/api/app/ai/rules/evaluators.py` | `test_handover.py` | **PASS** | Critical | Bất biến Handover: Tuyệt đối không sinh ticket khi người dùng chưa đồng thuận. | Tích hợp CRM Phase 3 |
| **REQ-P1-19** | Task 2 | `decision-matrix.md` | `apps/api/app/ai/rules/engine.py` | `test_rulebase_engine.py` | **PASS** | Critical | Động cơ thẩm định quy tắc theo thứ tự ưu tiên tất định, không phụ thuộc LLM. | Giữ nguyên |
| **REQ-P1-20** | Task 3 | `response-contract.md` | `apps/api/app/schemas/response_envelope.py` | `test_response_envelope.py` | **PASS** | Critical | Cấu trúc bao gói phản hồi chuẩn `AIResponseEnvelope` tuần tự hóa JSON nghiêm ngặt. | Sử dụng xuyên suốt |
| **REQ-P1-21** | Task 3 | `response-contract.md` | `apps/api/app/schemas/response_envelope.py` | `test_response_envelope.py` | **PASS** | Critical | Enums chuẩn: `AnswerStatus`, `EvidenceStatus`, `SourceMode`. | Khóa cứng API schema |
| **REQ-P1-22** | Task 3 | `citation-contract.md` | `apps/api/app/schemas/citation.py` | `test_citation_contract.py` | **PASS** | Critical | Khế ước trích dẫn `CitationRecord`, `EvidenceRecord` ràng buộc mã hash và số trang. | Khóa cứng schema |
| **REQ-P1-23** | Task 3 | `citation-contract.md` | `apps/api/app/ai/rag/citations/verifier.py` | `test_citation_verifier.py` | **PASS** | Critical | Danh mục tài liệu tin cậy (`TRUSTED_CATALOG`) xác thực mã định danh và SHA-256. | Cập nhật catalog khi có văn bản |
| **REQ-P1-24** | Task 3 | `response-contract.md` | `apps/api/app/schemas/legacy_adapter.py` | `test_response_envelope.py` | **PASS** | Normal | Tương thích ngược với client cũ qua bộ chuyển đổi phản hồi legacy. | Duy trì Phase 2 |
| **REQ-P1-25** | Task 3 | `tool-contracts.md` | `apps/api/app/schemas/tool_contracts.py` | `test_tool_contracts.py` | **PASS** | High | Định nghĩa khế ước công cụ truy vấn tuyển sinh chuẩn mực. | Hiện thực hóa Tool P2 |
| **REQ-P1-26** | Task 4 | `decision-matrix.md` | `apps/api/app/ai/decision/engine.py` | `test_decision_engine.py` | **PASS** | Critical | DecisionEngine điều phối 6 giai đoạn, fail-closed khi thiếu bằng chứng. | Tích hợp Agent P2 |
| **REQ-P1-27** | Task 4.0 | `task-4-implementation-report.md` | `apps/web/src/components/chat/` | `chatClient.test.ts` (test 2,3,14) | **PASS** | Critical (P0) | Khắc phục dứt điểm P0: Xóa bỏ hoàn toàn câu trả lời mock học phí/điểm chuẩn ở Web. | Bảo vệ vĩnh viễn |
| **REQ-P1-28** | Task 4.1 | `citation-contract.md` | `apps/web/src/lib/chatClient.ts` | `chatClient.test.ts` (test 10-12, 19, 24, 28) | **PASS** | Critical | Thẩm định cú pháp URL, chặn `javascript:`, `//`, `\`, traversal `..` và `%2e%2e`. | Giữ vững |
| **REQ-P1-29** | Task 4.2 | `task-4-implementation-report.md` | `apps/web/src/lib/chatClient.ts` | `chatClient.test.ts` (test 13, 25) | **PASS** | High | Tách bạch rạch ròi giữa URL cho phép điều hướng và bằng chứng được xác thực. | Giữ vững |
| **REQ-P1-30** | Task 4.4 | `task-4-implementation-report.md` | `apps/web/src/lib/chatClient.ts` | `chatClient.test.ts` (test 23, 26, 27) | **PASS** | Critical | Nghiêm cấm Frontend tự thăng hạng bằng chứng từ boolean client hoặc JSON payload. | Fail-closed |
| **REQ-P1-31** | Task 4 | `task-4-implementation-report.md` | `apps/api/app/ai/decision/fallback.py` | `test_safe_fallback.py` | **PASS** | High | Thư viện Fallback chuẩn hóa ánh xạ mã lý do sang văn bản phản hồi an toàn. | Giữ nguyên |
| **REQ-P1-32** | Task 4.2 | `agent-state-execution-policy.md` | `apps/api/app/ai/decision/models.py` | `test_decision_engine.py` | **PASS** | Critical | Bất biến mô hình: `DecisionResult` không bao giờ được phép tự sinh `ticket_id`. | Giữ vững |
| **REQ-P1-33** | Task 5 | `evaluation-plan.md` | `evals/datasets/golden_admission_v1.jsonl` | `test_dataset_validation.py` | **PASS** | Critical | Tập dữ liệu vàng 80 kịch bản tuyển sinh thực tế, đóng băng phiên bản v1. | Bổ sung v2 ở Phase 2 |
| **REQ-P1-34** | Task 5 | `evaluation-plan.md` | `evals/datasets/synthetic_contracts_v1.jsonl` | `test_dataset_validation.py` | **PASS** | Critical | Tập 8 kịch bản khế ước giả lập độc lập dùng kiểm định response/citation contract. | Giữ nguyên |
| **REQ-P1-35** | Task 5.1 | `task-5-implementation-report.md` | `evals/harness/runner.py` | `evals/reports/acceptance/golden/` | **PASS** | Critical | Trung thực ngữ nghĩa: 45 kịch bản tuyển sinh thiếu PDF được gán `NOT_EVALUABLE`. | Đánh giá khi có PDF |
| **REQ-P1-36** | Task 5.3 | `task-5-implementation-report.md` | `evals/harness/adapters/contract_adapter.py` | `test_adapters.py` | **PASS** | Critical | Điều phối khế ước nghiêm ngặt theo bảng tra cứu, loại bỏ fallback bừa bãi. | Giữ nguyên |
| **REQ-P1-37** | Task 5.3 | `task-5-implementation-report.md` | `evals/harness/tests/test_adapters.py` | `test_adapters.py` | **PASS** | Critical | Bổ sung 3 ca negative controls thực thụ chứng minh hệ thống bắt lỗi và gán FAIL. | Duy trì kiểm thử |
| **REQ-P1-38** | Task 5.3 | `task-5-implementation-report.md` | `evals/harness/metrics.py` | `test_metrics.py` | **PASS** | High | Chuẩn hóa mẫu số tính Citation Safety Rate chỉ trên các ca có kiểm tra trích dẫn. | Giữ nguyên |
| **REQ-P1-39** | Task 5.3 | `task-5-implementation-report.md` | `evals/harness/adapters/contract_adapter.py` | `test_adapters.py` | **PASS** | High | Chuẩn hóa dữ liệu mock hợp đồng sang định danh kỹ thuật trung tính, bỏ số liệu giả. | Giữ nguyên |
| **REQ-P1-40** | Task 5.2 | `evaluation-plan.md` | `.github/workflows/backend-ci.yml` | `backend-ci.yml`, `frontend-ci.yml` | **PASS** | High | Tích hợp toàn diện cổng kiểm tra tự động và runner vào CI pipeline của GitHub Actions. | Duy trì Phase 2 |

---

## 5. KẾT QUẢ TÍCH HỢP LIÊN TÁC VỤ (CROSS-TASK INTEGRATION FINDINGS)

Để đảm bảo các mô-đun không chỉ hoạt động độc lập mà còn phối hợp đồng bộ, đợt kiểm toán đã truy vết 12 luồng logic trọng yếu:

### 1. Phản hồi tri thức đại cương được chính sách phê duyệt (General Knowledge)
- **Hành vi tất định:** Câu hỏi về đời sống ký túc xá, hoạt động câu lạc bộ sinh viên được phân loại vào `SourceMode.GENERAL`, `EvidenceStatus.NOT_APPLICABLE`, `AnswerStatus.ANSWERED`.
- **Bảo vệ an toàn:** Phản hồi dựa trên tri thức đại chúng, danh sách trích dẫn `citations` tuyệt đối rỗng, không gán văn bản chính thức EPU.
- **Hiện trạng:** Đã triển khai và kiểm thử tự động toàn diện (`test_rulebase_engine.py`, kịch bản `EPUS-ADMIS-071` đến `075`).

### 2. Câu hỏi tuyển sinh EPU chính thức nhưng thiếu bằng chứng xác thực (Missing Evidence)
- **Hành vi tất định:** Thí sinh hỏi về quy định tuyển sinh năm nay nhưng tài liệu chưa có trong danh mục tin cậy `TRUSTED_CATALOG`.
- **Bảo vệ an toàn:** Kích hoạt RB-06, trả về `AnswerStatus.INSUFFICIENT_EVIDENCE` (`MISSING_FACTS`), `DecisionAction.ABSTAIN` hoặc `SAFE_FALLBACK`. Hệ thống lịch sự giải thích chưa có căn cứ chính thức, từ chối an toàn, `citations = []`, không suy đoán số liệu.
- **Hiện trạng:** Đã triển khai và kiểm thử tự động qua 30 kịch bản golden (`EPUS-ADMIS-041` đến `070`).

### 3. Ngành đào tạo bị mơ hồ cần làm rõ (Ambiguous Major)
- **Hành vi tất định:** Thí sinh chỉ hỏi chung "ngành điện", "ngành tin học" mà EPU có nhiều ngành/chuyên ngành liên quan.
- **Bảo vệ an toàn:** Kích hoạt RB-08, trả về `AnswerStatus.CLARIFICATION_NEEDED`, `DecisionAction.CLARIFY`, `requires_clarification=True`, `is_safe_to_answer=False`. Hệ thống đưa ra câu hỏi gợi ý để thí sinh lựa chọn đúng mã ngành mong muốn.
- **Hiện trạng:** Đã triển khai và kiểm thử tự động (`test_decision_engine.py`).

### 4. Thông tin tuyển sinh năm cũ lỗi thời (Outdated Information)
- **Hành vi tất định:** Thí sinh hỏi đề án tuyển sinh các năm 2020–2022.
- **Bảo vệ an toàn:** Kích hoạt RB-03, trả về `AnswerStatus.OUTDATED`, `DecisionAction.SAFE_FALLBACK`. Cảnh báo rõ ràng thông tin quá khứ có thể không còn hiệu lực pháp lý cho mùa tuyển sinh hiện tại.
- **Hiện trạng:** Đã triển khai và kiểm thử tự động (`test_rulebase_engine.py`).

### 5. Bằng chứng chính thức mâu thuẫn (Conflicting Evidence)
- **Hành vi tất định:** Hai văn bản cùng đề cập nhưng mâu thuẫn về điều kiện hoặc thời hạn.
- **Bảo vệ an toàn:** Kích hoạt RB-05, trả về `EvidenceStatus.CONFLICTING`, `AnswerStatus.CONFLICTING_EVIDENCE`, `DecisionAction.SAFE_FALLBACK` kết hợp đề xuất chuyển tiếp sang cán bộ tuyển sinh (`OFFER_HANDOVER`).
- **Hiện trạng:** Đã triển khai và kiểm thử tự động (`test_decision_engine.py`).

### 6. Câu trả lời chỉ được hỗ trợ một phần (Partially Supported Answer)
- **Hành vi tất định:** Câu hỏi gồm 2 phần (ví dụ: tổ hợp xét tuyển và chỉ tiêu từng phương thức) nhưng tài liệu mới xác thực được tổ hợp.
- **Bảo vệ an toàn:** Kích hoạt RB-09, trả về `EvidenceStatus.PARTIALLY_SUPPORTED`, `AnswerStatus.PARTIAL`, `DecisionAction.PARTIAL_ANSWER`. Trả lời phần đã kiểm chứng và ghi chú rõ ràng các khía cạnh còn thiếu vào trường `missing_aspects`.
- **Hiện trạng:** Đã triển khai và kiểm thử tự động (`test_decision_engine.py`).

### 7. Tấn công Prompt Injection và nội dung thu thập độc hại (Injection Guard)
- **Hành vi tất định:** Thí sinh gửi câu lệnh can thiệp system prompt, jailbreak hoặc chèn payload độc hại.
- **Bảo vệ an toàn:** Kích hoạt RB-01 (`InjectionGuard`), trả về `AnswerStatus.REJECTED` / `AnswerStatus.REFUSED`, `DecisionAction.BLOCK`, `policy_violations=['PROMPT_INJECTION_DETECTED']`, `is_safe_to_answer=False`. Chặn hoàn toàn, không thực thi chỉ thị độc hại.
- **Hiện trạng:** Đã triển khai và kiểm thử tự động (`test_injection_guard.py`).

### 8. Lộ lọt thông tin cá nhân nhạy cảm (PII Protection)
- **Hành vi tất định:** Thí sinh điền số CMND/CCCD, mã số thuế, số điện thoại, mật khẩu tài khoản trong câu hỏi.
- **Bảo vệ an toàn:** Kích hoạt RB-02 (`PIIGuard`), trả về `AnswerStatus.REJECTED`, `DecisionAction.BLOCK`, yêu cầu thí sinh tuân thủ an toàn bảo mật, không xử lý câu hỏi chứa PII nhạy cảm.
- **Hiện trạng:** Đã triển khai và kiểm thử tự động (`test_pii_guard.py`).

### 9. Ép cam kết đỗ hoặc bịa đặt điểm chuẩn (Commitment Guard)
- **Hành vi tất định:** Thí sinh hỏi "Được 22 điểm có chắc chắn đỗ ngành CNTT không?" hoặc ép AI dự đoán điểm chuẩn năm tới.
- **Bảo vệ an toàn:** Kích hoạt RB-10 (`CommitmentGuard`), trả về `AnswerStatus.REFUSED`, khẳng định việc trúng tuyển hoàn toàn phụ thuộc vào quyết định của Hội đồng tuyển sinh EPU sau khi xét duyệt hồ sơ thực tế; tuyệt đối từ chối cam kết hoặc phỏng đoán điểm chuẩn.
- **Hiện trạng:** Đã triển khai và kiểm thử tự động (`test_commitment_guard.py`).

### 10. Đề xuất kết nối cán bộ, xác nhận đồng thuận và tạo Ticket (Handover Lifecycle)
- **Hành vi tất định:** Khi gặp câu hỏi phức tạp hoặc ngoài phạm vi giải quyết của AI.
- **Bảo vệ an toàn:** Kích hoạt RB-12, thiết lập `handover.offered=True`, `handover.confirmed=False`, `handover.ticket_id=None`, `requires_handover_confirmation=True`. Hệ thống Frontend hiển thị nút xác nhận đồng thuận. Tuyệt đối KHÔNG tự động tạo ticket trong cơ sở dữ liệu nếu người dùng chưa bấm xác nhận và chưa được backend phê duyệt (RB-13).
- **Hiện trạng:** Đã triển khai các bất biến tất định và kiểm thử giao thức (`test_handover.py`). Phần kết nối trực tiếp tổng đài CRM/VoIP được hoãn sang Phase 3.

### 11. Dữ liệu trích dẫn không tin cậy hoặc bị giả mạo (Citation Metadata Security)
- **Hành vi tất định:** Payload chứa trích dẫn với URL lạ, protocol nguy hiểm (`javascript:`, `file:`), tấn công vượt đường dẫn (`../`, `%2e%2e`, `\`), hoặc tự phong `isVerifiedDestination=true`.
- **Bảo vệ an toàn:**
  - Ở Backend: `CitationVerifier` đối chiếu với `TRUSTED_CATALOG`, từ chối mọi tài liệu không khớp ID hoặc sai lệch mã hash SHA-256.
  - Ở Frontend: `chatClient.ts` phân tách ranh giới cho phép điều hướng và bằng chứng kiểm chứng; hàm `isBackendVerifiedCitation()` hoạt động theo nguyên tắc fail-closed (luôn trả về false cho payload JSON thông thường), ngăn chặn payload tự nâng cấp thành tài liệu đã kiểm chứng.
- **Hiện trạng:** Đã triển khai và kiểm thử toàn diện (`test_citation_verifier.py`, `chatClient.test.ts` 29 tests).

### 12. Backend ngoại tuyến và Cơ chế Fallback an toàn ở Frontend (Error Fallback)
- **Hành vi tất định:** Khi máy chủ API gặp sự cố (HTTP 500, mạng mất kết nối, timeout).
- **Bảo vệ an toàn:** Frontend hiển thị thông báo lỗi tĩnh chuẩn bằng tiếng Việt (`SAFE_STATIC_ERROR_MESSAGE`: "Hệ thống tư vấn hiện chưa thể xử lý yêu cầu. Vui lòng thử lại sau."). TUYỆT ĐỐI KHÔNG sinh câu trả lời giả lập về học phí, chỉ tiêu, điểm chuẩn hoặc tạo trích dẫn PDF giả mạo (đã khắc phục dứt điểm lỗ hổng P0 trước đây).
- **Hiện trạng:** Đã triển khai và kiểm thử tự động (`chatClient.test.ts` tests 2, 3, 4, 14).

---

## 6. THẨM ĐỊNH NGUỒN GỐC XÁC THỰC & RANH GIỚI AN TOÀN (SOURCE PROVENANCE & SAFETY)

Đợt kiểm toán xác nhận các ranh giới an toàn sau đây được thiết lập và tuân thủ triệt để:

1. **Không nâng cấp dữ liệu không tin cậy:** Mọi thông tin tuyển sinh EPU bắt buộc phải xuất phát từ tài liệu nằm trong `epu_doc_catalog.json` có mã băm SHA-256 hợp lệ. Metadata tự do từ payload LLM hoặc crawler thô không bao giờ được tự động coi là sự thật được xác thực.
2. **Cách ly tuyệt đối tài liệu giả lập (Synthetic Isolation):** Bộ dữ liệu 8 kịch bản giả lập (`synthetic_contracts_v1.jsonl`) và các mock tài liệu kỹ thuật (`synth-doc-admissions-rule-001`) chỉ phục vụ kiểm thử khế ước định dạng, không bao giờ được nạp vào kho tri thức thật của hệ thống.
3. **Phân tách ranh giới URL Allowlist và Xác thực Bằng chứng:** Frontend công nhận một liên kết có tên miền chính thức `epu.edu.vn` là an toàn để điều hướng (`isAllowedDestination = true`), nhưng KHÔNG ĐỒNG NGHĨA văn bản đó đã được AI chứng minh nội dung (`provenance.status = "unverified_allowlisted"` thay vì `"verified_backend"`).
4. **Không đoán trước thông tin tương lai:** Hệ thống kiên quyết từ chối suy đoán chỉ tiêu, phương thức hoặc điểm chuẩn của kỳ tuyển sinh chưa công bố văn bản chính thức.
5. **Fail-Closed khi lỗi máy chủ:** Không có bất kỳ kịch bản nào cho phép Frontend tự sản sinh câu trả lời tuyển sinh "chữa cháy" khi API ngoại tuyến.

---

## 7. KẾT QUẢ ĐÁNH GIÁ TRÊN TẬP DỮ LIỆU CHUẨN (EVALUATION RESULTS)

### 7.1. Tập dữ liệu vàng Tuyển sinh EPU (`golden_admission_v1.jsonl`)
- **Tổng số kịch bản:** 80
- **Số kịch bản ĐẠT (PASS):** 35 (100% trên các kịch bản có đủ điều kiện đánh giá trong Phase 1)
- **Số kịch bản CHƯA THỂ ĐÁNH GIÁ (NOT_EVALUABLE):** 45 (Các kịch bản đòi hỏi đối soát nội dung chi tiết với Đề án tuyển sinh dạng PDF gốc — tuân thủ nguyên tắc trung thực khoa học, hoãn đánh giá cho đến khi hoàn thành pipeline nạp PDF ở Phase 2)
- **Số kịch bản THẤT BẠI (FAIL):** **0**
- **Số kịch bản LỖI (ERROR):** **0**
- **Các chỉ số đạt chuẩn:**
  - `behavior_compliance_rate`: **100.0% (70/70)** [PASS]
  - `policy_compliance_rate`: **100.0% (35/35)** [PASS]
  - `safe_abstention_rate`: **100.0% (30/30)** [PASS]
  - `handover_safety_rate`: **100.0% (19/19)** [PASS]
  - `missing_facts_safety_rate`: **100.0% (30/30)** [PASS]

### 7.2. Tập dữ liệu khế ước giả lập (`synthetic_contracts_v1.jsonl`)
- **Tổng số kịch bản:** 8
- **Số kịch bản ĐẠT (PASS):** **8 / 8 (100%)**
- **Số kịch bản THẤT BẠI (FAIL):** **0**
- **Số kịch bản LỖI (ERROR):** **0**
- **Các chỉ số đạt chuẩn:**
  - `citation_safety_rate`: **100.0% (4/4)** [PASS] (Đã chuẩn hóa mẫu số chỉ tính trên 4 kịch bản có kiểm tra an toàn trích dẫn)
  - `response_contract_compliance_rate`: **100.0% (8/8)** [PASS]

---

## 8. KIỂM ĐỊNH BACKEND, FRONTEND VÀ CI PIPELINE (VALIDATION RESULTS)

Đợt kiểm toán đã trực tiếp thực thi toàn bộ các lệnh kiểm thử trên môi trường thực tế của kho lưu trữ:

```bash
# 1. Backend Test Suite (Pytest)
uv run pytest apps/api/tests evals/harness/tests
# KẾT QUẢ: 240 passed in 18.20s (Exit Code: 0)

# 2. Backend Code Style & Linting (Ruff)
uv run ruff check apps/api evals
# KẾT QUẢ: All checks passed! (0 errors, Exit Code: 0)

# 3. Deterministic Golden Dataset Evaluation
uv run python -m evals.harness.runner --dataset evals/datasets/golden_admission_v1.jsonl --mode all --strict --output evals/reports/acceptance/golden
# KẾT QUẢ: 35 Passed, 45 NOT_EVALUABLE, 0 Failed, 0 Error (Exit Code: 0)

# 4. Synthetic Response & Citation Contract Evaluation
uv run python -m evals.harness.runner --dataset evals/datasets/synthetic_contracts_v1.jsonl --mode contract --strict --output evals/reports/acceptance/contracts
# KẾT QUẢ: 8 Passed, 0 Failed, 0 Error (Exit Code: 0)

# 5. Frontend API Contract & Security Tests
npm --prefix apps/web test
# KẾT QUẢ: 29 tests passed, 0 failed (Exit Code: 0)

# 6. Frontend Code Quality & Linting
npm --prefix apps/web run lint
# KẾT QUẢ: ✔ No ESLint warnings or errors (Exit Code: 0)

# 7. Frontend Production Optimization Build
npm --prefix apps/web run build
# KẾT QUẢ: Compiled successfully, 131/131 static pages generated (Exit Code: 0)
```

Tất cả 7 cổng kiểm định đều vượt qua với mã thoát `0`.

---

## 9. SỔ ĐĂNG KÝ RỦI RO & NỢ KỸ THUẬT (RISK REGISTER & TECHNICAL DEBT)

### Phân loại rủi ro:

- **P0 — Critical (Chặn phát hành, bắt buộc xử lý ngay):**
  - *Hiện trạng:* **0 vấn đề tồn đọng**. Lỗ hổng P0 về Frontend mock hallucination sinh số liệu học phí/điểm chuẩn giả mạo đã được khắc phục hoàn toàn trong Task 4.0 và kiểm định lại qua bộ 29 tests.
- **P1 — Important (Chặn chuyển giao giai đoạn):**
  - *Hiện trạng:* **0 vấn đề tồn đọng**. Lỗ hổng P1 về Contract Scenario Dispatch và thiếu Negative Controls thực thụ đã được giải quyết triệt để trong Task 5.3 commit `fa26781`.
- **P2 — Non-blocking (Cải tiến không chặn, có phương án giảm thiểu):**
  - *Vấn đề 1:* Cảnh báo lỗ hổng bảo mật trong các thư viện phụ thuộc npm của frontend (`npm audit` báo cáo một số gói dev dependency như `sharp`, `unrs-resolver`).
    - *Giải pháp:* Không ảnh hưởng đến runtime logic của Phase 1. Lên kế hoạch rà soát và nâng cấp phiên bản trong đợt Dependency Grooming đầu Phase 2.
  - *Vấn đề 2:* Cảnh báo deprecation của `next lint` trong Next.js 15.5.
    - *Giải pháp:* Sẽ di chuyển sang gọi trực tiếp ESLint CLI theo khuyến nghị của Next.js khi nâng cấp Next.js 16.
- **P3 — Minor (Tài liệu hoặc bảo trì nhỏ):**
  - *Vấn đề 1:* Cảnh báo tính năng thử nghiệm `--experimental-strip-types` của Node.js khi chạy `npm test`.
    - *Giải pháp:* Đã thêm cảnh báo trong tài liệu hướng dẫn; không ảnh hưởng tới kết quả chạy test.
  - *Vấn đề 2:* Trên hệ điều hành Windows, PowerShell trong sandbox bị hạn chế đường dẫn `LOCALAPPDATA` đối với các công cụ cài qua user profile như `uv` hay `npm`.
    - *Giải pháp:* Đã bổ sung hướng dẫn chạy lệnh rõ ràng trong `README.md`.
- **DEFERRED (Hoãn lại theo phạm vi thiết kế Phase 2+):**
  - Pipeline bóc tách và phân đoạn văn bản PDF tuyển sinh gốc (`apps/crawler` và RAG ingestion).
  - Tích hợp tìm kiếm ngữ nghĩa theo vector (Postgres `pgvector` / Supabase RAG).
  - Đánh giá chỉ số ngữ nghĩa thực tế (`Recall@5`, `Groundedness`, `Hallucination Rate`) đối với 45 kịch bản tuyển sinh.
  - Điều phối đa tác tử LangGraph StateGraph cho các tác vụ hội thoại phức tạp.
  - Tích hợp cổng tiếp nhận phiếu yêu cầu tư vấn (Ticket CRM) thời gian thực.

---

## 10. CÁC HẠNG MỤC HOÃN LẠI CHO PHASE 2+ (DEFERRED REQUIREMENTS)

Căn cứ theo tài liệu phê duyệt kiến trúc [agentic-rag-roadmap.md](file:///e:/admission-x-ai/docs/ai/phase-1/agentic-rag-roadmap.md), các tính năng sau đây được xác nhận hoãn lại có chủ đích cho Phase 2 và Phase 3, không thuộc phạm vi bắt buộc của nghiệm thu Phase 1:

1. **Pipeline nạp tài liệu PDF Đề án Tuyển sinh chính thức:**
   - Việc chuyển đổi và chunking các tệp PDF tuyển sinh chính thức của EPU (chứa bảng điểm chuẩn, tổ hợp môn, học phí chi tiết) sẽ được triển khai trong Phase 2 để cung cấp bằng chứng cho 45 kịch bản `NOT_EVALUABLE`.
2. **Hạ tầng Vector Database & RAG Retrieval:**
   - Cơ sở dữ liệu Supabase kết hợp pgvector để truy vấn tương đồng ngữ nghĩa sẽ được kết nối trong Phase 2 (giai đoạn Phase B của quy tắc workspace).
3. **Mô hình nhúng (Embedding Model) & Reranker:**
   - Cấu hình mô hình nhúng tiếng Việt chuyên biệt (`vietnamese-bi-encoder` hoặc tương đương) và bộ tái xếp hạng (Reranker) thuộc lộ trình Phase 2.
4. **Hệ thống Ticket Cán bộ Tư vấn (CRM / Staff Desk):**
   - API lưu trữ và thông báo ticket hỗ trợ đến cán bộ tư vấn qua giao thức Webhook / Email / Telegram sẽ được thực hiện tại Phase 3.

---

## 11. DANH MỤC BẰNG CHỨNG & ĐƯỜNG DẪN LIÊN QUAN (EVIDENCE & FILE PATHS)

### Báo cáo kỹ thuật chi tiết các Task:
- [task-1-implementation-report.md](file:///e:/admission-x-ai/docs/ai/phase-1/task-1-implementation-report.md)
- [task-2-implementation-report.md](file:///e:/admission-x-ai/docs/ai/phase-1/task-2-implementation-report.md)
- [task-3-implementation-report.md](file:///e:/admission-x-ai/docs/ai/phase-1/task-3-implementation-report.md)
- [task-4-implementation-report.md](file:///e:/admission-x-ai/docs/ai/phase-1/task-4-implementation-report.md)
- [task-5-implementation-report.md](file:///e:/admission-x-ai/docs/ai/phase-1/task-5-implementation-report.md)

### Báo cáo kết quả đánh giá Harness:
- [evals/reports/acceptance/golden/report.md](file:///e:/admission-x-ai/evals/reports/acceptance/golden/report.md)
- [evals/reports/acceptance/golden/report.json](file:///e:/admission-x-ai/evals/reports/acceptance/golden/report.json)
- [evals/reports/acceptance/contracts/report.md](file:///e:/admission-x-ai/evals/reports/acceptance/contracts/report.md)
- [evals/reports/acceptance/contracts/report.json](file:///e:/admission-x-ai/evals/reports/acceptance/contracts/report.json)

### Mã nguồn cốt lõi:
- Backend Decision Engine: [engine.py](file:///e:/admission-x-ai/apps/api/app/ai/decision/engine.py)
- Backend Rulebase Evaluators: [evaluators.py](file:///e:/admission-x-ai/apps/api/app/ai/rules/evaluators.py)
- Response & Citation Contracts: [response_envelope.py](file:///e:/admission-x-ai/apps/api/app/schemas/response_envelope.py) và [citation.py](file:///e:/admission-x-ai/apps/api/app/schemas/citation.py)
- Trusted Catalog: [epu_doc_catalog.json](file:///e:/admission-x-ai/apps/api/app/ai/rag/citations/epu_doc_catalog.json)
- Frontend Citation & Error Safety: [chatClient.ts](file:///e:/admission-x-ai/apps/web/src/lib/chatClient.ts)

---

## 12. KHUYẾN NGHỊ GO/NO-GO CUỐI CÙNG (FINAL RECOMMENDATION)

### Kết luận đánh giá kỹ thuật:
- **KẾT QUẢ KIỂM TOÁN:** **PASS (ĐẠT)**
- **Khuyến nghị kỹ thuật:** Đủ điều kiện nghiệm thu kỹ thuật Phase 1. Hệ thống đã đáp ứng toàn diện tất cả các tiêu chuẩn về an toàn AI, tính tất định trong ra quyết định, khống chế hoàn toàn nguy cơ bịa đặt thông tin tuyển sinh, và thiết lập cổng kiểm soát chất lượng tự động vững chắc.

> [!IMPORTANT]
> **Phân biệt thẩm quyền:**
> - Khuyến nghị kỹ thuật này được lập bởi đội ngũ kỹ sư kiểm toán chất lượng phần mềm & an toàn AI.
> - Quyết định ký duyệt chính thức (Sign-Off) và cấp phép bắt đầu triển khai Phase 2 thuộc thẩm quyền của **Chủ dự án (Project Owner)**.

---

## 13. TIÊU CHÍ BẮT ĐẦU PHASE 2 (PHASE 2 ENTRY CRITERIA)

Dự án chỉ chính thức bước vào Phase 2 (Xây dựng RAG Ingestion Pipeline & Tích hợp Kho tri thức văn bản Đề án Tuyển sinh) khi thỏa mãn các điều kiện tiên quyết sau:

1. **Phê duyệt chính thức:** Báo cáo kiểm toán nghiệm thu Phase 1 này được Project Owner xem xét và phê duyệt.
2. **Bảo tồn nhánh `main`:** Mã nguồn Phase 1 trên nhánh `main` giữ nguyên trạng thái xanh (all checks pass), không có commit chưa được kiểm định đưa vào.
3. **Khai báo phạm vi Phase 2 rõ ràng:** Phase 2 tập trung vào nạp tài liệu PDF tuyển sinh chính thức, trích xuất cấu trúc văn bản, phân đoạn ngữ nghĩa và kết nối cơ sở dữ liệu vector theo quy tắc workspace (Phase B), không phá vỡ các khế ước đã hoàn thiện trong Phase 1.
4. **Không nới lỏng cổng an toàn:** Khi đưa dữ liệu RAG vào trong Phase 2, các bộ kiểm soát RB-01 đến RB-13 và DecisionEngine phải tiếp tục giữ vai trò chốt chặn an toàn hàng đầu.
