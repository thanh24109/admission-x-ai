"""Extraction router of the document pipeline (architecture doc §3; docs/ingestion/01-audit.md).

Pure functions over the file bytes: no DB, storage or network. The worker
(app/services/extraction_service.py) feeds them the original file and stores what they return.
"""
