"""Input inventory loading, cryptographic hash verification, and security path containment.

Ensures:
- Authorized PDF-root path containment (rejects traversal, outside absolute paths, symlink escapes).
- Streaming SHA-256 recomputation in 64KB chunks.
- Magic signature check (%PDF-).
- Provenance linking to Task 2.1 inventory records and program mappings.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.ai.rag.audit.integrity import compute_streaming_sha256


class SecurityPathViolation(Exception):
    """Raised when a file path escapes the authorized root directory."""


def resolve_contained_pdf_path(candidate_path: str | Path, authorized_root: Path) -> Path:
    """Resolve and enforce that candidate_path strictly resides within authorized_root.

    Rejects path traversal, unauthorized absolute paths, and escaping symlinks.
    """
    auth_resolved = authorized_root.resolve()
    cand_obj = Path(candidate_path)

    if cand_obj.is_absolute():
        resolved_cand = cand_obj.resolve()
    else:
        # Check if relative path is from cwd (repo root) or from authorized_root
        cand_from_cwd = (Path.cwd() / cand_obj).resolve()
        if cand_from_cwd.is_relative_to(auth_resolved):
            resolved_cand = cand_from_cwd
        else:
            resolved_cand = (auth_resolved / cand_obj).resolve()

    if not resolved_cand.is_relative_to(auth_resolved):
        raise SecurityPathViolation(
            f"Path escape attempt rejected: {candidate_path} resolves outside {auth_resolved}"
        )

    # Check symlink target if candidate is a symlink
    if resolved_cand.is_symlink():
        target = resolved_cand.readlink().resolve()
        if not target.is_relative_to(auth_resolved):
            raise SecurityPathViolation(
                f"Symlink escape attempt rejected: {candidate_path} links outside {auth_resolved}"
            )

    return resolved_cand


def verify_source_pdf_bytes(
    file_path: Path,
    expected_hash: str | None = None,
) -> tuple[bool, str | None, int, str | None]:
    """Verify physical presence, magic header (%PDF-) and streaming SHA-256.

    Returns:
        (is_valid, computed_sha256, file_size_bytes, error_message)
    """
    if not file_path.exists() or not file_path.is_file():
        return False, None, 0, f"File does not exist on disk: {file_path}"

    file_size = file_path.stat().st_size
    if file_size == 0:
        return False, None, 0, f"File is empty (0 bytes): {file_path}"

    try:
        with open(file_path, "rb") as f:
            header = f.read(5)
            if not header.startswith(b"%PDF-"):
                return (
                    False,
                    None,
                    file_size,
                    f"File lacks valid '%PDF-' signature: {header!r}",
                )
    except OSError as err:
        return False, None, file_size, f"Failed to read file header: {err}"

    computed_hash = compute_streaming_sha256(file_path)

    if expected_hash and computed_hash.lower() != expected_hash.lower():
        return (
            False,
            computed_hash,
            file_size,
            f"SHA-256 mismatch: expected {expected_hash}, computed {computed_hash}",
        )

    return True, computed_hash, file_size, None


def load_candidate_documents(
    inventory_path: Path,
    mapping_path: Path,
    pdf_root: Path,
) -> list[dict[str, Any]]:
    """Load and reconcile eligible PDF curriculum documents from Task 2.1 inventory.

    Returns a list of dicts with:
    - document_id
    - expected_byte_sha256
    - resolved_file_path
    - relative_file_path
    - program_codes
    - source_url
    """
    # 1. Load program mappings
    doc_to_programs: dict[str, list[str]] = {}
    if mapping_path.exists():
        with open(mapping_path, "r", encoding="utf-8") as f:
            for line in f:
                if not line.strip():
                    continue
                data = json.loads(line)
                d_id = data.get("document_id")
                p_code = data.get("program_code")
                if d_id and p_code:
                    doc_to_programs.setdefault(d_id, []).append(p_code)

    # 2. Load source inventory
    candidates = []
    if inventory_path.exists():
        with open(inventory_path, "r", encoding="utf-8") as f:
            for line in f:
                if not line.strip():
                    continue
                data = json.loads(line)
                d_type = data.get("document_type")
                file_rel = data.get("file_path")
                doc_id = data.get("document_id")

                # Filter strictly for curriculum PDFs
                if d_type != "curriculum" or not file_rel:
                    continue

                if not file_rel.lower().endswith(".pdf"):
                    continue

                # Locate physical file
                # If file_path is relative to repo root (e.g. data/crawled/raw/pdf/...)
                p_cand = Path(file_rel)
                filename = p_cand.name
                resolved_pdf = pdf_root / filename

                candidates.append(
                    {
                        "document_id": doc_id,
                        "expected_byte_sha256": data.get("byte_sha256"),
                        "source_url": data.get("source_url"),
                        "raw_relative_path": file_rel,
                        "resolved_path": resolved_pdf,
                        "program_codes": sorted(set(doc_to_programs.get(doc_id, []))),
                    }
                )

    # Deterministic sort by document_id
    candidates.sort(key=lambda c: c["document_id"])
    return candidates
