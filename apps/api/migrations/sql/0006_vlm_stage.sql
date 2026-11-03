-- 0006: Gemini reads the pages left as needs_vlm in a job stage of its own (Task 3,
-- docs/ingestion/03-gemini-vlm.md). Only the stage CHECK of ingestion_jobs changes.
-- Idempotent: the constraint is dropped and created again with the new list.

alter table ingestion_jobs drop constraint if exists ingestion_jobs_stage_chk;

alter table ingestion_jobs add constraint ingestion_jobs_stage_chk
  check (stage in ('extract', 'vlm', 'curate_suggest', 'index', 'reindex'));
