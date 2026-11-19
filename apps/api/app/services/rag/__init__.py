"""Answering academic questions from the indexed documents (docs/chat/02-rag-pipeline.md).

One module per step of the question pipeline:

    pipeline.py    one chat turn: FAQ → follow-up rewrite → FAQ check → RAG; model wiring
    query.py       step 2: rewrite a follow-up as a standalone question
    faq_match.py   step 3: the model picks the FAQ that really answers, or none
    retrieval.py   step 4: closest passages in pgvector (current, approved, indexed versions)
    generation.py  step 5: answer only from the retrieved passages, or hand over
    citations.py   citations built from the passages the answer used
    prompts.py     every prompt, JSON schema and fixed answer

The indexing side (chunks and their embeddings) lives in `services/index_service.py` and
`ai/ingestion/sections.py`; FAQ storage and candidates in `services/faq_service.py`.
Note: `app/ai/rag/` is the older admissions-era toolkit, not this pipeline.
"""
