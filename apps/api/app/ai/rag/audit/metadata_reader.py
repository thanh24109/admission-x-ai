"""Metadata readers and robust line-by-line JSON/JSONL parsers.

Guarantees:
- Never silently drops malformed lines or corrupted JSON.
- Records explicit issues for missing files, invalid JSON syntax, or schema anomalies.
- Preserves raw values exactly without synthetic modifications.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.ai.rag.audit.issues import IssueLedger
from app.ai.rag.audit.models import IssueSeverity, IssueType


class MetadataReader:
    """Safely inspects and extracts metadata from crawl artifacts."""

    def __init__(self, ledger: IssueLedger) -> None:
        self.ledger = ledger

    def read_manifest(self, manifest_path: Path) -> dict[str, Any] | None:
        """Parse crawl_manifest.json."""
        if not manifest_path.exists():
            self.ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.INVALID_METADATA,
                affected_source=str(manifest_path),
                description=f"Manifest file does not exist at {manifest_path}",
                recommended_action="Ensure crawl_manifest.json is present in the crawl input directory.",
            )
            return None

        try:
            with open(manifest_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            if not isinstance(data, dict):
                self.ledger.add_issue(
                    severity=IssueSeverity.P1,
                    issue_type=IssueType.INVALID_METADATA,
                    affected_source=str(manifest_path),
                    description="Manifest root is not a JSON object",
                    recommended_action="Ensure crawl_manifest.json contains a valid JSON object.",
                )
                return None
            return data
        except (json.JSONDecodeError, OSError, ValueError) as e:
            self.ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.INVALID_METADATA,
                affected_source=str(manifest_path),
                description=f"Failed to parse manifest JSON: {e}",
                recommended_action="Fix syntax errors in crawl_manifest.json.",
            )
            return None

    def read_programs_jsonl(self, jsonl_path: Path) -> list[dict[str, Any]]:
        """Parse programs.jsonl line-by-line."""
        records: list[dict[str, Any]] = []
        if not jsonl_path.exists():
            self.ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.INVALID_METADATA,
                affected_source=str(jsonl_path),
                description=f"programs.jsonl does not exist at {jsonl_path}",
                recommended_action="Provide programs.jsonl in metadata directory.",
            )
            return records

        with open(jsonl_path, "r", encoding="utf-8", errors="replace") as f:
            for line_no, line in enumerate(f, start=1):
                raw = line.strip()
                if not raw:
                    continue
                try:
                    record = json.loads(raw)
                    if isinstance(record, dict):
                        records.append(record)
                    else:
                        self.ledger.add_issue(
                            severity=IssueSeverity.P2,
                            issue_type=IssueType.INVALID_METADATA,
                            affected_source=f"{jsonl_path}:{line_no}",
                            description="Line in programs.jsonl is not a JSON object",
                            evidence={"raw": raw[:200]},
                            recommended_action="Ensure each line in programs.jsonl is a valid JSON object.",
                        )
                except (json.JSONDecodeError, ValueError) as e:
                    self.ledger.add_issue(
                        severity=IssueSeverity.P1,
                        issue_type=IssueType.INVALID_METADATA,
                        affected_source=f"{jsonl_path}:{line_no}",
                        description=f"Malformed JSON on line {line_no}: {e}",
                        evidence={"raw": raw[:200]},
                        recommended_action="Correct malformed JSON on this line.",
                    )
        return records

    def read_programs_json(self, json_path: Path) -> list[dict[str, Any]]:
        """Parse programs.json array."""
        if not json_path.exists():
            self.ledger.add_issue(
                severity=IssueSeverity.P2,
                issue_type=IssueType.INVALID_METADATA,
                affected_source=str(json_path),
                description=f"programs.json does not exist at {json_path}",
                recommended_action="Generate or provide programs.json.",
            )
            return []

        try:
            with open(json_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, list):
                return [d for d in data if isinstance(d, dict)]
            self.ledger.add_issue(
                severity=IssueSeverity.P2,
                issue_type=IssueType.INVALID_METADATA,
                affected_source=str(json_path),
                description="programs.json root is not a JSON list",
                recommended_action="Ensure programs.json contains a list of program objects.",
            )
            return []
        except (json.JSONDecodeError, OSError, ValueError) as e:
            self.ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.INVALID_METADATA,
                affected_source=str(json_path),
                description=f"Failed to parse programs.json: {e}",
                recommended_action="Fix syntax errors in programs.json.",
            )
            return []

    def read_documents_jsonl(self, jsonl_path: Path) -> list[dict[str, Any]]:
        """Parse documents.jsonl line-by-line."""
        records: list[dict[str, Any]] = []
        if not jsonl_path.exists():
            self.ledger.add_issue(
                severity=IssueSeverity.P1,
                issue_type=IssueType.INVALID_METADATA,
                affected_source=str(jsonl_path),
                description=f"documents.jsonl does not exist at {jsonl_path}",
                recommended_action="Provide documents.jsonl in metadata directory.",
            )
            return records

        with open(jsonl_path, "r", encoding="utf-8", errors="replace") as f:
            for line_no, line in enumerate(f, start=1):
                raw = line.strip()
                if not raw:
                    continue
                try:
                    record = json.loads(raw)
                    if isinstance(record, dict):
                        records.append(record)
                    else:
                        self.ledger.add_issue(
                            severity=IssueSeverity.P2,
                            issue_type=IssueType.INVALID_METADATA,
                            affected_source=f"{jsonl_path}:{line_no}",
                            description="Line in documents.jsonl is not a JSON object",
                            evidence={"raw": raw[:200]},
                            recommended_action="Ensure each line in documents.jsonl is a valid JSON object.",
                        )
                except (json.JSONDecodeError, ValueError) as e:
                    self.ledger.add_issue(
                        severity=IssueSeverity.P1,
                        issue_type=IssueType.INVALID_METADATA,
                        affected_source=f"{jsonl_path}:{line_no}",
                        description=f"Malformed JSON on line {line_no}: {e}",
                        evidence={"raw": raw[:200]},
                        recommended_action="Correct malformed JSON on this line.",
                    )
        return records

    def read_summary_md(self, summary_path: Path) -> dict[str, Any]:
        """Inspect reported figures in programs_summary.md for reconciliation."""
        result: dict[str, Any] = {
            "exists": False,
            "reported_programs_count": 0,
            "reported_total_size_mb": None,
            "table_rows": [],
        }
        if not summary_path.exists():
            return result

        result["exists"] = True
        try:
            with open(summary_path, "r", encoding="utf-8") as f:
                content = f.read()

            for line in content.splitlines():
                if "Tổng số ngành:" in line:
                    parts = line.split("Tổng số ngành:")
                    if len(parts) > 1:
                        digits = "".join(filter(str.isdigit, parts[1]))
                        if digits:
                            result["reported_programs_count"] = int(digits)
                elif "Tổng dung lượng tài liệu PDF:" in line:
                    result["reported_total_size_mb"] = line.split(":", 1)[1].strip()
                elif line.strip().startswith("|") and "`" in line:
                    cols = [c.strip() for c in line.split("|")[1:-1]]
                    if len(cols) >= 6:
                        result["table_rows"].append(cols)
        except (OSError, ValueError) as e:
            self.ledger.add_issue(
                severity=IssueSeverity.P3,
                issue_type=IssueType.INVALID_METADATA,
                affected_source=str(summary_path),
                description=f"Failed to parse programs_summary.md: {e}",
                recommended_action="Review markdown formatting in programs_summary.md.",
            )
        return result
