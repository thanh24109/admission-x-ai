"""Data quality issue ledger and severity classification."""

from __future__ import annotations

from typing import Any

from app.ai.rag.audit.models import AuditIssue, IssueSeverity, IssueType


class IssueLedger:
    """Deterministic collection and registry of data quality issues."""

    def __init__(self) -> None:
        self._issues: list[AuditIssue] = []
        self._counter: int = 0
        self._seen_keys: set[str] = set()

    def add_issue(
        self,
        severity: IssueSeverity,
        issue_type: IssueType,
        affected_source: str,
        description: str,
        recommended_action: str,
        program_code: str | None = None,
        document_id: str | None = None,
        evidence: dict[str, Any] | str | None = None,
    ) -> AuditIssue:
        """Create and register a new structured audit issue."""
        # Deduplication key to prevent identical issues from being recorded multiple times
        dedup_key = f"{severity.value}:{issue_type.value}:{affected_source}:{program_code or ''}:{document_id or ''}:{description}"
        if dedup_key in self._seen_keys:
            # Return existing issue with matching key
            for existing in self._issues:
                key = f"{existing.severity.value}:{existing.issue_type.value}:{existing.affected_source}:{existing.program_code or ''}:{existing.document_id or ''}:{existing.description}"
                if key == dedup_key:
                    return existing

        self._counter += 1
        issue_id = f"ISS-{self._counter:04d}"
        issue = AuditIssue(
            issue_id=issue_id,
            severity=severity,
            issue_type=issue_type,
            affected_source=affected_source,
            program_code=program_code,
            document_id=document_id,
            description=description,
            evidence=evidence,
            recommended_action=recommended_action,
            status="open",
        )
        self._seen_keys.add(dedup_key)
        self._issues.append(issue)
        return issue

    def get_issues(self) -> list[AuditIssue]:
        """Return all issues sorted deterministically by severity and issue ID."""
        severity_order = {
            IssueSeverity.P0: 0,
            IssueSeverity.P1: 1,
            IssueSeverity.P2: 2,
            IssueSeverity.P3: 3,
        }
        return sorted(
            self._issues,
            key=lambda x: (severity_order.get(x.severity, 99), x.issue_id),
        )

    def count_by_severity(self) -> dict[str, int]:
        """Count issues grouped by severity."""
        counts = {sev.value: 0 for sev in IssueSeverity}
        for iss in self._issues:
            counts[iss.severity.value] += 1
        return counts

    def has_blocking_issues(self, strict: bool = False) -> bool:
        """Determine whether issues represent a blocking failure.

        In strict mode, any P0 or P1 issue is blocking.
        In non-strict mode, only P0 issues are blocking.
        """
        for iss in self._issues:
            if iss.severity == IssueSeverity.P0:
                return True
            if strict and iss.severity == IssueSeverity.P1:
                return True
        return False
