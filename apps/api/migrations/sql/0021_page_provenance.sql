-- Alembic revision 0021_page_provenance — how each page of an imported EPU document was read
-- (docs/rag-epu/PLAN.md R3, after crawldataepu's extract_pdf.py / correct.py / build.py).
--   tesseract    OCR of a scanned page (crawldataepu, Tesseract vie), confidence 0-100
--   transcribed  page, slide or image copied from the picture by hand or with a model
--   native       text of the file itself (DOCX, DOC, PPTX)
-- original_text keeps the text before correction (raw OCR) when it differs from the final one.
-- document_versions.provenance records where a version came from (empty for the web pipeline).

alter table document_pages drop constraint if exists document_pages_method_chk;

alter table document_pages add constraint document_pages_method_chk
  check (method in ('pymupdf', 'markitdown', 'docling', 'gemini', 'tesseract', 'transcribed', 'native', 'none'));

alter table document_pages add column if not exists confidence integer;

alter table document_pages add column if not exists original_text text;

alter table document_versions add column if not exists provenance jsonb not null default '{}'::jsonb;
