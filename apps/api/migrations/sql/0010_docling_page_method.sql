-- Alembic revision 0010_docling_page_method — DOCX is extracted with Docling instead of MarkItDown.
-- 'markitdown' stays allowed: pages extracted before keep it as provenance.

alter table document_pages drop constraint if exists document_pages_method_chk;

alter table document_pages add constraint document_pages_method_chk
  check (method in ('pymupdf', 'markitdown', 'docling', 'gemini', 'none'));
