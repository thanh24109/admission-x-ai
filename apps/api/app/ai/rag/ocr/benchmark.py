"""OCR Benchmark and Quality Assessment Module for Task 2.2.1 Fix.

Provides:
- Exact Levenshtein distance calculation for CER (Character Error Rate).
- Word-level Levenshtein distance calculation for WER (Word Error Rate).
- Vietnamese diacritic and accent preservation audits.
- Controlled side-by-side evaluation of baseline vs candidate recognition models.
"""

from __future__ import annotations

import json
import logging
import unicodedata
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)


def normalize_text_nfc(text: str) -> str:
    """Normalize text into Unicode Canonical Composition (NFC)."""
    return unicodedata.normalize("NFC", text).strip()


def compute_levenshtein_distance(s1: str, s2: str) -> int:
    """Compute character-level Levenshtein edit distance."""
    m, n = len(s1), len(s2)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j

    for i in range(1, m + 1):
        for j in range(1, n + 1):
            cost = 0 if s1[i - 1] == s2[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,      # deletion
                dp[i][j - 1] + 1,      # insertion
                dp[i - 1][j - 1] + cost  # substitution
            )
    return dp[m][n]


def compute_word_levenshtein_distance(w1: list[str], w2: list[str]) -> int:
    """Compute word-level Levenshtein edit distance."""
    m, n = len(w1), len(w2)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j

    for i in range(1, m + 1):
        for j in range(1, n + 1):
            cost = 0 if w1[i - 1] == w2[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost
            )
    return dp[m][n]


def calculate_cer(reference: str, hypothesis: str) -> float:
    """Calculate Character Error Rate (CER).

    Formula: edit_distance(ref, hyp) / max(len(ref), 1)
    """
    ref_norm = normalize_text_nfc(reference)
    hyp_norm = normalize_text_nfc(hypothesis)
    if not ref_norm:
        return 0.0 if not hyp_norm else 1.0
    dist = compute_levenshtein_distance(ref_norm, hyp_norm)
    return min(1.0, float(dist) / len(ref_norm))


def calculate_wer(reference: str, hypothesis: str) -> float:
    """Calculate Word Error Rate (WER).

    Formula: word_edit_distance(ref_words, hyp_words) / max(len(ref_words), 1)
    """
    ref_norm = normalize_text_nfc(reference)
    hyp_norm = normalize_text_nfc(hypothesis)
    ref_words = ref_norm.split()
    hyp_words = hyp_norm.split()
    if not ref_words:
        return 0.0 if not hyp_words else 1.0
    dist = compute_word_levenshtein_distance(ref_words, hyp_words)
    return min(1.0, float(dist) / len(ref_words))


def count_vietnamese_accent_errors(reference: str, hypothesis: str) -> int:
    """Count how many accented Vietnamese characters in reference lost their diacritics or were mutated."""
    ref_norm = normalize_text_nfc(reference)
    hyp_norm = normalize_text_nfc(hypothesis)

    # All precomposed accented Vietnamese characters
    vn_accents = set(
        "àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ"
        "ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ"
    )

    errors = 0
    ref_chars = [c for c in ref_norm if c in vn_accents]
    hyp_char_set = set(hyp_norm)

    for c in ref_chars:
        if c not in hyp_char_set:
            errors += 1
    return errors


def evaluate_ocr_sample_pair(
    reference: str,
    hypothesis: str,
) -> dict[str, Any]:
    """Evaluate a single reference vs hypothesis pair."""
    cer = calculate_cer(reference, hypothesis)
    wer = calculate_wer(reference, hypothesis)
    accent_errors = count_vietnamese_accent_errors(reference, hypothesis)
    exact_match = (normalize_text_nfc(reference) == normalize_text_nfc(hypothesis))

    return {
        "reference": reference,
        "hypothesis": hypothesis,
        "exact_match": exact_match,
        "cer": round(cer, 4),
        "wer": round(wer, 4),
        "accent_errors": accent_errors,
        "ref_char_len": len(reference),
        "hyp_char_len": len(hypothesis),
    }


def find_matching_hypothesis_by_bbox(
    target_bbox: list[float],
    ocr_regions: list[Any],
    iou_threshold: float = 0.15,
) -> str:
    """Find recognized text from OCR regions matching the target bounding box.

    1. Check for regions with significant spatial overlap (IoU >= threshold or intersection/min_area >= 0.35).
    2. If found, sort overlapping regions by vertical/horizontal reading order and join.
    3. If none exceed threshold, pick the single closest region by center Euclidean distance (within 80px).
    """
    tx0, ty0, tx1, ty1 = target_bbox
    t_area = max(0.0, tx1 - tx0) * max(0.0, ty1 - ty0)
    tcx = (tx0 + tx1) / 2.0
    tcy = (ty0 + ty1) / 2.0

    overlapping: list[tuple[float, float, str]] = []

    for reg in ocr_regions:
        rx0, ry0, rx1, ry1 = reg.bbox
        r_area = max(0.0, rx1 - rx0) * max(0.0, ry1 - ry0)

        # Intersection
        ix0 = max(tx0, rx0)
        iy0 = max(ty0, ry0)
        ix1 = min(tx1, rx1)
        iy1 = min(ty1, ry1)
        inter_area = max(0.0, ix1 - ix0) * max(0.0, iy1 - iy0)

        union_area = t_area + r_area - inter_area
        iou = inter_area / max(union_area, 1e-6)
        overlap_ratio = inter_area / max(min(t_area, r_area), 1e-6)

        if iou >= iou_threshold or overlap_ratio >= 0.35:
            overlapping.append((ry0, rx0, reg.text.strip()))

    if overlapping:
        overlapping.sort(key=lambda item: (item[0], item[1]))
        return " ".join(item[2] for item in overlapping if item[2])

    # Fallback: pick the closest region by center Euclidean distance if within 80px
    if ocr_regions:
        best_candidate = None
        min_dist = float("inf")
        for reg in ocr_regions:
            rcx = (reg.bbox[0] + reg.bbox[2]) / 2.0
            rcy = (reg.bbox[1] + reg.bbox[3]) / 2.0
            dist = ((rcx - tcx) ** 2 + (rcy - tcy) ** 2) ** 0.5
            if dist < min_dist:
                min_dist = dist
                best_candidate = reg
        if best_candidate is not None and min_dist < 80.0:
            return best_candidate.text.strip()

    return ""


def run_ground_truth_benchmark(
    gt_file: Path,
    pages_ocr_results: dict[int, list[Any]],
) -> dict[str, Any]:
    """Run full benchmark against verified ground truth dataset."""
    with open(gt_file, "r", encoding="utf-8") as f:
        gt_data = json.load(f)

    samples = gt_data.get("samples", [])
    results: list[dict[str, Any]] = []

    total_ref_chars = 0
    total_char_dist = 0
    total_ref_words = 0
    total_word_dist = 0
    total_accent_errors = 0
    exact_matches = 0

    for sample in samples:
        p_num = sample["page_number"]
        ref_text = sample["ground_truth"]
        bbox = sample.get("bbox_approx", [0, 0, 0, 0])

        regions = pages_ocr_results.get(p_num, [])
        hyp_text = find_matching_hypothesis_by_bbox(bbox, regions)

        eval_res = evaluate_ocr_sample_pair(ref_text, hyp_text)
        eval_res["region_id"] = sample.get("region_id", "")
        eval_res["page_number"] = p_num
        eval_res["category"] = sample.get("category", "")

        results.append(eval_res)

        ref_norm = normalize_text_nfc(ref_text)
        hyp_norm = normalize_text_nfc(hyp_text)
        ref_len = len(ref_norm)
        total_ref_chars += ref_len
        total_char_dist += compute_levenshtein_distance(ref_norm, hyp_norm)

        ref_words = ref_norm.split()
        hyp_words = hyp_norm.split()
        total_ref_words += len(ref_words)
        total_word_dist += compute_word_levenshtein_distance(ref_words, hyp_words)

        total_accent_errors += eval_res["accent_errors"]
        if eval_res["exact_match"]:
            exact_matches += 1

    macro_cer = total_char_dist / max(total_ref_chars, 1)
    macro_wer = total_word_dist / max(total_ref_words, 1)

    return {
        "total_samples": len(samples),
        "exact_matches": exact_matches,
        "exact_match_rate": round(exact_matches / max(len(samples), 1), 4),
        "overall_cer": round(min(1.0, macro_cer), 4),
        "overall_wer": round(min(1.0, macro_wer), 4),
        "total_accent_errors": total_accent_errors,
        "total_ref_chars": total_ref_chars,
        "total_ref_words": total_ref_words,
        "sample_evaluations": results,
    }
