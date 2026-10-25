-- Alembic revision 0003_document_categories — document categories and the minimal documents
-- table that references them (docs/document-categories/01-audit.md §3.2).
-- Executed statement by statement by migrations/versions/0003_document_categories.py.
--
-- Rules: documents reference a category by its uuid id (never by slug); a category that is
-- still referenced cannot be deleted (ON DELETE RESTRICT). Idempotent like 0001/0002.
-- Avoid ":name" tokens outside "::" casts: Alembic wraps each statement in sqlalchemy.text().

-- ---------------------------------------------------------------------------
-- 1. document_categories
-- ---------------------------------------------------------------------------
create table if not exists document_categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null,
  description text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index if not exists document_categories_slug_key on document_categories (slug);
create unique index if not exists document_categories_name_lower_key
  on document_categories (lower(name));

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'document_categories_slug_format_chk'
                    and conrelid = 'document_categories'::regclass) then
    alter table document_categories add constraint document_categories_slug_format_chk
      check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
  end if;
  if not exists (select 1 from pg_constraint
                  where conname = 'document_categories_name_not_blank_chk'
                    and conrelid = 'document_categories'::regclass) then
    alter table document_categories add constraint document_categories_name_not_blank_chk
      check (btrim(name) <> '');
  end if;
end $$;

drop trigger if exists document_categories_set_updated_at on document_categories;
create trigger document_categories_set_updated_at before update on document_categories
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. knowledge_documents — minimal for now: the anchor that references a category.
-- ---------------------------------------------------------------------------
create table if not exists knowledge_documents (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  category_id uuid not null references document_categories(id) on delete restrict,
  status      text not null default 'draft',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists knowledge_documents_category_id_idx on knowledge_documents (category_id);

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'knowledge_documents_status_chk'
                    and conrelid = 'knowledge_documents'::regclass) then
    alter table knowledge_documents add constraint knowledge_documents_status_chk
      check (status in ('draft', 'published', 'archived'));
  end if;
end $$;

drop trigger if exists knowledge_documents_set_updated_at on knowledge_documents;
create trigger knowledge_documents_set_updated_at before update on knowledge_documents
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Supabase Data API exposure: same policy as the auth tables.
-- ---------------------------------------------------------------------------
alter table document_categories enable row level security;
alter table knowledge_documents enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table document_categories, knowledge_documents from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on table document_categories, knowledge_documents from authenticated;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Default categories (the ones the admin UI started with). Existing rows are kept.
-- ---------------------------------------------------------------------------
insert into document_categories (name, slug, description) values
  ('Quy chế đào tạo', 'quy-che-dao-tao',
   'Quy chế đào tạo theo hệ thống tín chỉ, đăng ký học phần, đánh giá học tập, buộc thôi học...'),
  ('Học phí & học bổng', 'hoc-phi-hoc-bong',
   'Mức thu học phí, thời hạn nộp, miễn giảm, học bổng khuyến khích học tập...'),
  ('Lịch học & thi', 'lich-hoc-thi',
   'Kế hoạch năm học, lịch học, lịch thi, hoãn thi, thi lại, phúc khảo...'),
  ('Thủ tục hành chính', 'thu-tuc-hanh-chinh',
   'Giấy xác nhận, bảo lưu, chuyển ngành, cấp lại thẻ, bảng điểm...'),
  ('Tốt nghiệp', 'tot-nghiep',
   'Điều kiện xét tốt nghiệp, chuẩn đầu ra, khóa luận, cấp bằng...'),
  ('Rèn luyện & khen thưởng', 'ren-luyen-khen-thuong',
   'Đánh giá điểm rèn luyện, khen thưởng, kỷ luật sinh viên...'),
  ('Khác', 'khac', 'Các tài liệu học vụ khác.')
on conflict do nothing;
