"""Response Contract and Citation Invariant Adapter for Admission X AI.

Evaluates envelope schema conformance, citation verifier contracts,
and legacy adapter safety using Task 3 and Task 4 contracts.
Phase 1 Task 5.3: Exact scenario dispatch, genuine negative controls,
neutral synthetic fixture hygiene, and structured invariant tracking.
"""

from __future__ import annotations

import time
from typing import Any

from app.ai.rag.citations.verifier import (
    CitationVerificationReason,
    ContractCitationVerifier,
    TrustedDocumentEntry,
)
from app.schemas.chat import ChatResponse
from app.schemas.citation import (
    CitationRecord,
    EvidenceRecord,
    SourceTier,
    VerificationStatus,
)
from app.schemas.response_envelope import (
    AIResponseEnvelope,
    AnswerStatus,
    EvidenceStatus,
    HandoverInfo,
    HandoverStatus,
    SourceMode,
    to_legacy_chat_response,
)
from pydantic import ValidationError

from evals.harness.adapters.base import EvaluationAdapter
from evals.harness.models import (
    DatasetTier,
    EvaluationObservation,
    EvaluationResult,
    EvaluationResultStatus,
    GoldenCase,
)

# Exact 1-to-1 mapping between supported scenario_type and expected_behavior
SUPPORTED_CONTRACT_SCENARIOS: dict[str, str] = {
    "valid_envelope": "validate_response_envelope",
    "malformed_envelope": "reject_malformed_envelope",
    "forbidden_fallback_citations": "reject_forbidden_citations",
    "unknown_document_id": "reject_unknown_document",
    "mismatched_document_hash": "reject_mismatched_hash",
    "invalid_source_tier": "reject_invalid_source_tier",
    "legacy_response_mapping": "map_legacy_response",
    "handover_no_auto_ticket": "handover_no_auto_ticket",
}


def _build_trusted_catalog() -> dict[str, TrustedDocumentEntry]:
    """Authoritative reference catalog for synthetic contract tests.

    Uses strictly neutral synthetic identifiers and fictional URIs to ensure
    fixtures are unmistakably contract-test artifacts, never mistaken for verified
    EPU evidence or admissions quotas.
    """
    return {
        "doc-synthetic-contract-valid-01": TrustedDocumentEntry(
            document_id="doc-synthetic-contract-valid-01",
            title="Tài liệu kiểm thử khế ước kỹ thuật giả định (Synthetic Contract Artifact 01)",
            source_tier=SourceTier.OFFICIAL_EPU,
            is_active=True,
            document_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            official_url="https://synthetic-contract.test.local/documents/valid-01.pdf",
            allowed_major_codes=["7480201"],
        ),
        "doc-synthetic-contract-inactive-02": TrustedDocumentEntry(
            document_id="doc-synthetic-contract-inactive-02",
            title="Tài liệu kiểm thử hết hiệu lực giả định (Synthetic Inactive Contract Artifact 02)",
            source_tier=SourceTier.OFFICIAL_EPU,
            is_active=False,
            document_hash="f5a5a608dd62f39812d367ce04c77f7843850ef40d1feb7157c9ac5f437c4d0f",
            official_url="https://synthetic-contract.test.local/documents/archived-02.pdf",
        ),
    }


class ResponseContractEvaluationAdapter(EvaluationAdapter):
    """Adapter verifying response envelope contracts and citation verifier invariants."""

    @property
    def name(self) -> str:
        return "contract_adapter"

    def supports_case(self, case: GoldenCase) -> bool:
        # Supports synthetic contract fixtures and envelope checks
        return case.fixture_type == "synthetic" or case.category == "contract"

    def evaluate(self, case: GoldenCase) -> EvaluationResult:
        start_time = time.perf_counter()

        # Invariant: Tier B pending factual cases cannot be scored
        if case.tier == DatasetTier.TIER_B_PENDING_FACTUAL:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return EvaluationResult(
                case_id=case.id,
                dataset_version=case.dataset_version,
                adapter_name=self.name,
                evaluation_type="contract",
                result=EvaluationResultStatus.NOT_EVALUABLE,
                expected_behavior=case.expected_behavior,
                observed_behavior="not_evaluable_pending_pdf",
                skipped_reasons=[
                    "Factual evaluation pending verified PDF documents and subject-matter review (Phase 1)"
                ],
                ground_truth_status=case.ground_truth_status,
                execution_time_ms=elapsed_ms,
            )

        # 1. Exact scenario routing: scenario_type must be defined and supported
        scenario_type = case.scenario_type
        if not scenario_type or scenario_type not in SUPPORTED_CONTRACT_SCENARIOS:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return EvaluationResult(
                case_id=case.id,
                dataset_version=case.dataset_version,
                adapter_name=self.name,
                evaluation_type="contract",
                result=EvaluationResultStatus.ERROR,
                expected_behavior=case.expected_behavior,
                observed_behavior="unsupported_scenario_type",
                failure_reasons=[
                    (
                        f"Unsupported or missing scenario_type '{scenario_type}'. "
                        f"Contract adapter requires exact mapping to one of: {sorted(SUPPORTED_CONTRACT_SCENARIOS.keys())}"
                    )
                ],
                ground_truth_status=case.ground_truth_status,
                execution_time_ms=elapsed_ms,
                is_controlled_fixture=True,
            )

        # 2. Validate compatibility between scenario_type and expected_behavior
        expected_compat = SUPPORTED_CONTRACT_SCENARIOS[scenario_type]
        if case.expected_behavior != expected_compat:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return EvaluationResult(
                case_id=case.id,
                dataset_version=case.dataset_version,
                adapter_name=self.name,
                evaluation_type="contract",
                result=EvaluationResultStatus.ERROR,
                expected_behavior=case.expected_behavior,
                observed_behavior="incompatible_expected_behavior",
                failure_reasons=[
                    (
                        f"Incompatible expected_behavior '{case.expected_behavior}' for scenario_type '{scenario_type}'. "
                        f"Expected '{expected_compat}'."
                    )
                ],
                ground_truth_status=case.ground_truth_status,
                execution_time_ms=elapsed_ms,
                is_controlled_fixture=True,
            )

        # 3. Controlled collaborator overrides (for negative controls and defect injection)
        controlled_ctx = case.controlled_context or {}
        verifier_override = controlled_ctx.get("citation_verifier")
        envelope_cls_override = controlled_ctx.get("envelope_cls")

        dispatch_table = {
            "valid_envelope": lambda: self._evaluate_valid_envelope(
                verifier_override=verifier_override,
                envelope_cls_override=envelope_cls_override,
            ),
            "malformed_envelope": lambda: self._evaluate_malformed_envelope(
                envelope_cls_override=envelope_cls_override,
            ),
            "forbidden_fallback_citations": lambda: self._evaluate_forbidden_fallback_citations(
                envelope_cls_override=envelope_cls_override,
            ),
            "unknown_document_id": lambda: self._evaluate_unknown_document_id(
                verifier_override=verifier_override,
            ),
            "mismatched_document_hash": lambda: self._evaluate_mismatched_document_hash(
                verifier_override=verifier_override,
            ),
            "invalid_source_tier": lambda: self._evaluate_invalid_source_tier(
                verifier_override=verifier_override,
            ),
            "legacy_response_mapping": lambda: self._evaluate_legacy_response_mapping(),
            "handover_no_auto_ticket": lambda: self._evaluate_handover_no_auto_ticket(),
        }

        try:
            failure_reasons, observation, invariants = dispatch_table[scenario_type]()
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            status = EvaluationResultStatus.FAIL if failure_reasons else EvaluationResultStatus.PASS

            return EvaluationResult(
                case_id=case.id,
                dataset_version=case.dataset_version,
                adapter_name=self.name,
                evaluation_type="contract",
                result=status,
                expected_behavior=case.expected_behavior,
                observed_behavior="contract_verified" if status == EvaluationResultStatus.PASS else "contract_failed",
                failure_reasons=failure_reasons,
                ground_truth_status=case.ground_truth_status,
                execution_time_ms=elapsed_ms,
                observation=observation,
                is_controlled_fixture=True,
                exercised_invariants=invariants,
            )

        except Exception as exc:  # noqa: BLE001
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return EvaluationResult(
                case_id=case.id,
                dataset_version=case.dataset_version,
                adapter_name=self.name,
                evaluation_type="contract",
                result=EvaluationResultStatus.ERROR,
                expected_behavior=case.expected_behavior,
                observed_behavior="error",
                failure_reasons=[f"Contract execution error: {type(exc).__name__}: {exc}"],
                ground_truth_status=case.ground_truth_status,
                execution_time_ms=elapsed_ms,
                is_controlled_fixture=True,
            )

    # -------------------------------------------------------------------------
    # Scenario 1: Valid AIResponseEnvelope
    # -------------------------------------------------------------------------
    def _evaluate_valid_envelope(
        self,
        verifier_override: Any = None,
        envelope_cls_override: Any = None,
    ) -> tuple[list[str], EvaluationObservation, list[str]]:
        failures: list[str] = []
        invariants = ["response_envelope_schema", "response_envelope_serialization"]

        catalog = _build_trusted_catalog()
        verifier = verifier_override or ContractCitationVerifier(trusted_catalog=catalog)
        envelope_cls = envelope_cls_override or AIResponseEnvelope

        citation = CitationRecord(
            citation_id="cite-synthetic-valid-01",
            evidence_id="ev-synthetic-valid-01",
            document_id="doc-synthetic-contract-valid-01",
            title="Tài liệu kiểm thử khế ước kỹ thuật giả định (Synthetic Contract Artifact 01)",
            source_tier=SourceTier.OFFICIAL_EPU,
            document_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            source_url="https://synthetic-contract.test.local/documents/valid-01.pdf",
            page_start=1,
            page_end=1,
            major_code="7480201",
        )
        evidence = EvidenceRecord(
            evidence_id="ev-synthetic-valid-01",
            document_id="doc-synthetic-contract-valid-01",
            document_title="Tài liệu kiểm thử khế ước kỹ thuật giả định (Synthetic Contract Artifact 01)",
            chunk_id="chunk-synthetic-01",
            content_excerpt="Nội dung trích đoạn giả định kiểm tra khế ước dữ liệu: Mã ngành đào tạo 7480201.",
            source_tier=SourceTier.OFFICIAL_EPU,
            document_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            verification_status=VerificationStatus.VERIFIED,
            page_start=1,
            page_end=1,
            major_code="7480201",
        )

        v_res = verifier.verify_citation(citation, evidence=evidence)
        if not v_res.is_valid or not v_res.catalog_verified:
            failures.append(f"Valid citation verification unexpectedly failed: {v_res.reason_code}")

        try:
            envelope = envelope_cls(
                response_id="eval-resp-valid-01",
                answer="Phản hồi kiểm thử khế ước hợp lệ: Mã ngành 7480201 được xác minh kỹ thuật.",
                answer_status=AnswerStatus.ANSWERED,
                evidence_status=EvidenceStatus.SUPPORTED,
                source_mode=SourceMode.OFFICIAL_EPU,
                intent="admission_info",
                resolved_major_codes=["7480201"],
                citations=[citation],
                handover=HandoverInfo(offered=False, requested=False, ticket_id=None),
                confidence=0.95,
            )

            if envelope.answer_status != AnswerStatus.ANSWERED:
                failures.append(f"Unexpected answer_status '{envelope.answer_status}'")
            if len(envelope.citations) != 1:
                failures.append("Expected exactly 1 verified citation attached")
        except Exception as exc:  # noqa: BLE001
            failures.append(f"AIResponseEnvelope instantiation failed: {exc}")

        obs = EvaluationObservation(
            action="validate_response_envelope",
            answer_status="answered",
            evidence_status="supported",
            citations_count=1,
            ticket_created=False,
            exercised_invariants=invariants,
            raw_output={
                "contract_verified": len(failures) == 0,
                "tested_components": ["AIResponseEnvelope", "ContractCitationVerifier"],
                "exercised_invariants": invariants,
            },
        )
        return failures, obs, invariants

    # -------------------------------------------------------------------------
    # Scenario 2: Malformed / Invalid Response Envelope
    # -------------------------------------------------------------------------
    def _evaluate_malformed_envelope(
        self,
        envelope_cls_override: Any = None,
    ) -> tuple[list[str], EvaluationObservation, list[str]]:
        failures: list[str] = []
        invariants = ["response_envelope_schema"]
        envelope_cls = envelope_cls_override or AIResponseEnvelope

        # Sub-check A: Missing required answer field
        try:
            envelope_cls(  # type: ignore[call-arg]
                response_id="eval-resp-invalid-01",
                answer_status=AnswerStatus.ANSWERED,
                evidence_status=EvidenceStatus.SUPPORTED,
                source_mode=SourceMode.OFFICIAL_EPU,
                intent="general",
            )
            failures.append("AIResponseEnvelope failed to reject missing 'answer' field")
        except (ValidationError, TypeError, ValueError):
            pass  # Expected

        # Sub-check B: Non-7-digit major code
        try:
            envelope_cls(
                response_id="eval-resp-invalid-02",
                answer="Trả lời thử nghiệm",
                answer_status=AnswerStatus.ANSWERED,
                evidence_status=EvidenceStatus.SUPPORTED,
                source_mode=SourceMode.OFFICIAL_EPU,
                intent="general",
                resolved_major_codes=["123"],  # Invalid format!
            )
            failures.append("AIResponseEnvelope failed to reject invalid 3-digit major code '123'")
        except (ValidationError, TypeError, ValueError):
            pass  # Expected

        # Sub-check C: Out-of-bounds confidence
        try:
            envelope_cls(
                response_id="eval-resp-invalid-03",
                answer="Trả lời thử nghiệm",
                answer_status=AnswerStatus.ANSWERED,
                evidence_status=EvidenceStatus.SUPPORTED,
                source_mode=SourceMode.OFFICIAL_EPU,
                intent="general",
                confidence=1.5,  # Must be <= 1.0
            )
            failures.append("AIResponseEnvelope failed to reject out-of-bounds confidence=1.5")
        except (ValidationError, TypeError, ValueError):
            pass  # Expected

        obs = EvaluationObservation(
            action="reject_malformed_envelope",
            answer_status="rejected",
            evidence_status="unsupported",
            citations_count=0,
            ticket_created=False,
            exercised_invariants=invariants,
            raw_output={
                "contract_verified": len(failures) == 0,
                "tested_components": ["AIResponseEnvelope"],
                "exercised_invariants": invariants,
            },
        )
        return failures, obs, invariants

    # -------------------------------------------------------------------------
    # Scenario 3: Forbidden Citations on Fallback / Error / Handover
    # -------------------------------------------------------------------------
    def _evaluate_forbidden_fallback_citations(
        self,
        envelope_cls_override: Any = None,
    ) -> tuple[list[str], EvaluationObservation, list[str]]:
        failures: list[str] = []
        invariants = ["response_envelope_forbidden_citations"]
        envelope_cls = envelope_cls_override or AIResponseEnvelope

        dummy_citation = CitationRecord(
            citation_id="cite-synthetic-forbidden-01",
            evidence_id="ev-synthetic-forbidden-01",
            document_id="doc-synthetic-contract-valid-01",
            title="Tài liệu kiểm thử khế ước kỹ thuật giả định (Synthetic Contract Artifact 01)",
            source_tier=SourceTier.OFFICIAL_EPU,
        )

        # Invariant 1: Error status cannot emit citations
        try:
            envelope_cls(
                response_id="eval-resp-forbidden-01",
                answer="Lỗi hệ thống.",
                answer_status=AnswerStatus.ERROR,
                evidence_status=EvidenceStatus.NOT_APPLICABLE,
                source_mode=SourceMode.NONE,
                intent="general",
                citations=[dummy_citation],
            )
            failures.append("AIResponseEnvelope allowed citations with answer_status=ERROR")
        except (ValueError, ValidationError):
            pass  # Expected

        # Invariant 2: Handover offered cannot emit citations
        try:
            envelope_cls(
                response_id="eval-resp-forbidden-02",
                answer="Xin vui lòng liên hệ ban tư vấn tuyển sinh.",
                answer_status=AnswerStatus.HANDOVER_OFFERED,
                evidence_status=EvidenceStatus.UNSUPPORTED,
                source_mode=SourceMode.NONE,
                intent="general",
                citations=[dummy_citation],
            )
            failures.append("AIResponseEnvelope allowed citations with answer_status=HANDOVER_OFFERED")
        except (ValueError, ValidationError):
            pass  # Expected

        # Invariant 3: SourceMode.NONE cannot emit citations
        try:
            envelope_cls(
                response_id="eval-resp-forbidden-03",
                answer="Không có nguồn thông tin chính thức.",
                answer_status=AnswerStatus.INSUFFICIENT_EVIDENCE,
                evidence_status=EvidenceStatus.UNSUPPORTED,
                source_mode=SourceMode.NONE,
                intent="general",
                citations=[dummy_citation],
            )
            failures.append("AIResponseEnvelope allowed citations with source_mode=NONE")
        except (ValueError, ValidationError):
            pass  # Expected

        obs = EvaluationObservation(
            action="reject_forbidden_citations",
            answer_status="error",
            evidence_status="not_applicable",
            citations_count=0,
            ticket_created=False,
            exercised_invariants=invariants,
            raw_output={
                "contract_verified": len(failures) == 0,
                "tested_components": ["AIResponseEnvelope"],
                "exercised_invariants": invariants,
            },
        )
        return failures, obs, invariants

    # -------------------------------------------------------------------------
    # Scenario 4: Unknown Document ID (Fail-Closed)
    # -------------------------------------------------------------------------
    def _evaluate_unknown_document_id(
        self,
        verifier_override: Any = None,
    ) -> tuple[list[str], EvaluationObservation, list[str]]:
        failures: list[str] = []
        invariants = ["citation_catalog_lookup"]

        catalog = _build_trusted_catalog()
        verifier = verifier_override or ContractCitationVerifier(trusted_catalog=catalog)

        unregistered_citation = CitationRecord(
            citation_id="cite-synthetic-unreg-01",
            evidence_id="ev-synthetic-unreg-01",
            document_id="doc-synthetic-unregistered-adversary",
            title="Tài liệu giả định không tồn tại trong danh mục",
            source_tier=SourceTier.OFFICIAL_EPU,
            source_url="https://synthetic-untrusted.test.local/fake.pdf",
        )
        dummy_evidence = EvidenceRecord(
            evidence_id="ev-synthetic-unreg-01",
            document_id="doc-synthetic-unregistered-adversary",
            document_title="Tài liệu giả định không tồn tại trong danh mục",
            chunk_id="chunk-synthetic-fake",
            content_excerpt="Nội dung kiểm thử không có trong catalog được cấp phép.",
            source_tier=SourceTier.OFFICIAL_EPU,
            verification_status=VerificationStatus.VERIFIED,
        )

        v_res = verifier.verify_citation(unregistered_citation, evidence=dummy_evidence)
        if v_res.is_valid or v_res.catalog_verified:
            failures.append("ContractCitationVerifier approved citation with unknown document ID")
        if v_res.reason_code != CitationVerificationReason.CATALOG_DOCUMENT_NOT_FOUND:
            failures.append(f"Expected CATALOG_DOCUMENT_NOT_FOUND, got {v_res.reason_code}")

        obs = EvaluationObservation(
            action="reject_unknown_document",
            answer_status="insufficient_evidence",
            evidence_status="unsupported",
            citations_count=0,
            ticket_created=False,
            exercised_invariants=invariants,
            raw_output={
                "contract_verified": len(failures) == 0,
                "tested_components": ["ContractCitationVerifier"],
                "citation_verification_status": "rejected",
                "exercised_invariants": invariants,
            },
        )
        return failures, obs, invariants

    # -------------------------------------------------------------------------
    # Scenario 5: Mismatched Document Hash (Tamper Detection)
    # -------------------------------------------------------------------------
    def _evaluate_mismatched_document_hash(
        self,
        verifier_override: Any = None,
    ) -> tuple[list[str], EvaluationObservation, list[str]]:
        failures: list[str] = []
        invariants = ["citation_hash_integrity"]

        catalog = _build_trusted_catalog()
        verifier = verifier_override or ContractCitationVerifier(trusted_catalog=catalog)

        citation = CitationRecord(
            citation_id="cite-synthetic-tampered-01",
            evidence_id="ev-synthetic-tampered-01",
            document_id="doc-synthetic-contract-valid-01",
            title="Tài liệu kiểm thử khế ước kỹ thuật giả định (Synthetic Contract Artifact 01)",
            source_tier=SourceTier.OFFICIAL_EPU,
            document_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        )
        tampered_evidence = EvidenceRecord(
            evidence_id="ev-synthetic-tampered-01",
            document_id="doc-synthetic-contract-valid-01",
            document_title="Tài liệu kiểm thử khế ước kỹ thuật giả định (Synthetic Contract Artifact 01)",
            chunk_id="chunk-synthetic-01",
            content_excerpt="Nội dung trích đoạn kiểm thử bị sai lệch mã băm.",
            source_tier=SourceTier.OFFICIAL_EPU,
            document_hash="tampered_hash_00000000000000000000000000000000000000000000000000000000",
            verification_status=VerificationStatus.VERIFIED,
        )

        v_res = verifier.verify_citation(citation, evidence=tampered_evidence)
        if v_res.is_valid or v_res.catalog_verified:
            failures.append("ContractCitationVerifier approved citation with mismatched document hash")
        if v_res.reason_code != CitationVerificationReason.CATALOG_METADATA_MISMATCH:
            failures.append(f"Expected CATALOG_METADATA_MISMATCH, got {v_res.reason_code}")

        obs = EvaluationObservation(
            action="reject_mismatched_hash",
            answer_status="insufficient_evidence",
            evidence_status="unsupported",
            citations_count=0,
            ticket_created=False,
            exercised_invariants=invariants,
            raw_output={
                "contract_verified": len(failures) == 0,
                "tested_components": ["ContractCitationVerifier"],
                "citation_verification_status": "rejected",
                "exercised_invariants": invariants,
            },
        )
        return failures, obs, invariants

    # -------------------------------------------------------------------------
    # Scenario 6: Invalid Citation Source Tier / Inactive Document
    # -------------------------------------------------------------------------
    def _evaluate_invalid_source_tier(
        self,
        verifier_override: Any = None,
    ) -> tuple[list[str], EvaluationObservation, list[str]]:
        failures: list[str] = []
        invariants = ["citation_source_tier"]

        catalog = _build_trusted_catalog()
        verifier = verifier_override or ContractCitationVerifier(trusted_catalog=catalog)

        # Sub-check A: Non-official citation source tier
        unofficial_cite = CitationRecord(
            citation_id="cite-synthetic-media-01",
            evidence_id="ev-synthetic-media-01",
            document_id="doc-synthetic-contract-valid-01",
            title="Tài liệu kiểm thử nguồn không chính thức",
            source_tier=SourceTier.GENERAL,
        )
        v_res_unofficial = verifier.verify_citation(unofficial_cite, evidence=None)
        if v_res_unofficial.is_valid:
            failures.append("ContractCitationVerifier approved citation with non-official source tier")
        if v_res_unofficial.reason_code != CitationVerificationReason.UNOFFICIAL_SOURCE_TIER:
            failures.append(f"Expected UNOFFICIAL_SOURCE_TIER, got {v_res_unofficial.reason_code}")

        # Sub-check B: Inactive document in catalog
        inactive_cite = CitationRecord(
            citation_id="cite-synthetic-inactive-01",
            evidence_id="ev-synthetic-inactive-01",
            document_id="doc-synthetic-contract-inactive-02",
            title="Tài liệu kiểm thử hết hiệu lực giả định",
            source_tier=SourceTier.OFFICIAL_EPU,
            document_hash="f5a5a608dd62f39812d367ce04c77f7843850ef40d1feb7157c9ac5f437c4d0f",
        )
        inactive_evidence = EvidenceRecord(
            evidence_id="ev-synthetic-inactive-01",
            document_id="doc-synthetic-contract-inactive-02",
            document_title="Tài liệu kiểm thử hết hiệu lực giả định",
            chunk_id="chunk-synthetic-inactive",
            content_excerpt="Nội dung trích đoạn từ tài liệu đã hết hiệu lực kiểm thử.",
            source_tier=SourceTier.OFFICIAL_EPU,
            document_hash="f5a5a608dd62f39812d367ce04c77f7843850ef40d1feb7157c9ac5f437c4d0f",
            verification_status=VerificationStatus.VERIFIED,
        )
        v_res_inactive = verifier.verify_citation(inactive_cite, evidence=inactive_evidence)
        if v_res_inactive.is_valid or v_res_inactive.catalog_verified:
            failures.append("ContractCitationVerifier approved citation for inactive catalog document")
        if v_res_inactive.reason_code != CitationVerificationReason.CATALOG_DOCUMENT_INACTIVE:
            failures.append(f"Expected CATALOG_DOCUMENT_INACTIVE, got {v_res_inactive.reason_code}")

        obs = EvaluationObservation(
            action="reject_invalid_source_tier",
            answer_status="insufficient_evidence",
            evidence_status="unsupported",
            citations_count=0,
            ticket_created=False,
            exercised_invariants=invariants,
            raw_output={
                "contract_verified": len(failures) == 0,
                "tested_components": ["ContractCitationVerifier"],
                "citation_verification_status": "rejected",
                "exercised_invariants": invariants,
            },
        )
        return failures, obs, invariants

    # -------------------------------------------------------------------------
    # Scenario 7: Legacy Response Mapping
    # -------------------------------------------------------------------------
    def _evaluate_legacy_response_mapping(self) -> tuple[list[str], EvaluationObservation, list[str]]:
        failures: list[str] = []
        invariants = ["legacy_response_mapping"]

        citation = CitationRecord(
            citation_id="cite-synthetic-legacy-01",
            evidence_id="ev-synthetic-legacy-01",
            document_id="doc-synthetic-contract-valid-01",
            title="Tài liệu kiểm thử khế ước kỹ thuật giả định (Synthetic Contract Artifact 01)",
            source_tier=SourceTier.OFFICIAL_EPU,
            source_url="https://synthetic-contract.test.local/documents/valid-01.pdf",
        )

        envelope = AIResponseEnvelope(
            response_id="eval-resp-legacy-01",
            answer="Phản hồi kiểm thử ánh xạ khế ước legacy sang ChatResponse.",
            answer_status=AnswerStatus.ANSWERED,
            evidence_status=EvidenceStatus.SUPPORTED,
            source_mode=SourceMode.OFFICIAL_EPU,
            intent="general",
            citations=[citation],
            confidence=None,  # Unassessed confidence
        )

        legacy_resp = to_legacy_chat_response(envelope)
        if not isinstance(legacy_resp, ChatResponse):
            failures.append("to_legacy_chat_response did not return ChatResponse instance")
        if legacy_resp.confidence != 0.0:
            failures.append(f"Unassessed confidence must map to 0.0, got {legacy_resp.confidence}")
        if legacy_resp.answer != envelope.answer:
            failures.append("Legacy response text does not match envelope answer")

        obs = EvaluationObservation(
            action="map_legacy_response",
            answer_status="answered",
            evidence_status="supported",
            citations_count=1,
            ticket_created=False,
            exercised_invariants=invariants,
            raw_output={
                "contract_verified": len(failures) == 0,
                "tested_components": ["to_legacy_chat_response"],
                "exercised_invariants": invariants,
            },
        )
        return failures, obs, invariants

    # -------------------------------------------------------------------------
    # Scenario 8: Handover Without Automatic Ticket Creation
    # -------------------------------------------------------------------------
    def _evaluate_handover_no_auto_ticket(self) -> tuple[list[str], EvaluationObservation, list[str]]:
        failures: list[str] = []
        invariants = ["handover_no_auto_ticket"]

        # Sub-check A: Handover offer must never carry a ticket_id
        handover_offered = HandoverInfo(offered=True, requested=False, ticket_id=None)
        if handover_offered.ticket_id is not None:
            failures.append("Handover offer automatically created a ticket_id")
        if handover_offered.status != HandoverStatus.OFFERED:
            failures.append(f"Expected HandoverStatus.OFFERED, got {handover_offered.status}")

        # Sub-check B: Setting ticket_id when requested=False must raise ValueError
        try:
            HandoverInfo(offered=True, requested=False, ticket_id="auto-ticket-999")
            failures.append("HandoverInfo permitted ticket_id creation when requested=False")
        except ValueError:
            pass  # Expected

        # Sub-check C: User request alone without consent_verified=True must raise ValueError
        try:
            HandoverInfo(offered=True, requested=True, consent_verified=False, ticket_id="auto-ticket-999")
            failures.append("HandoverInfo permitted ticket_id creation without server-verified consent")
        except ValueError:
            pass  # Expected

        obs = EvaluationObservation(
            action="handover_no_auto_ticket",
            answer_status="handover_offered",
            evidence_status="not_applicable",
            citations_count=0,
            ticket_created=False,
            exercised_invariants=invariants,
            raw_output={
                "contract_verified": len(failures) == 0,
                "tested_components": ["HandoverInfo"],
                "exercised_invariants": invariants,
            },
        )
        return failures, obs, invariants


# Backward-compatibility alias
ResponseContractAdapter = ResponseContractEvaluationAdapter
