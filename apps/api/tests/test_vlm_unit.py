"""Gemini page reading without network: model fallback, HTTP error mapping, JSON → Markdown,
re-reading unclear regions (Task 3, docs/ingestion/03-gemini-vlm.md)."""

from __future__ import annotations

import io
import json

import httpx
import pytest
from PIL import Image

from app.ai.ingestion.models import (
    WARN_MERGED_CELLS,
    WARN_TABLE_SHAPE,
    WARN_VLM_NO_TEXT,
    WARN_VLM_UNCLEAR,
    PageResult,
)
from app.ai.ingestion.router import build_markdown, split_draft
from app.ai.ingestion.vlm import (
    PAGE_PROMPT,
    REGION_PROMPT,
    Block,
    GeminiPageReader,
    VlmPageFailed,
    compose_markdown,
    crop_region,
    prepare_image,
)
from app.ai.vlm.gemini import GeminiClient
from app.ai.vlm.pool import (
    AllModelsBusy,
    ImagePart,
    ModelPool,
    NoUsableModel,
    VlmAuthError,
    VlmModelUnavailable,
    VlmQuotaExceeded,
    VlmRejected,
)
from app.db.models import PageKind, PageMethod, PageStatus

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def _png(size=(400, 300)) -> ImagePart:
    buffer = io.BytesIO()
    Image.new("RGB", size, "white").save(buffer, format="PNG")
    return ImagePart(buffer.getvalue(), "image/png")


# --- model pool -------------------------------------------------------------------------------


async def test_pool_skips_a_model_over_quota_until_its_quota_returns() -> None:
    clock = Clock()
    pool = ModelPool(["flash", "pro"], clock=clock)
    calls: list[str] = []

    async def call(model: str) -> str:
        calls.append(model)
        if model == "flash":
            raise VlmQuotaExceeded("flash: 429", retry_after=40)
        return "{}"

    reply = await pool.generate(call)
    assert (reply.model, [(s.model, s.reason) for s in reply.switches]) == (
        "pro",
        [("flash", "quota")],
    )
    # flash rests: the next page goes straight to pro.
    calls.clear()
    assert (await pool.generate(call)).model == "pro" and calls == ["pro"]
    clock.now += 41
    calls.clear()
    await pool.generate(call)
    assert calls == ["flash", "pro"]


async def test_pool_reports_the_shortest_wait_when_every_model_is_busy() -> None:
    clock = Clock()
    pool = ModelPool(["flash", "pro", "old"], clock=clock)

    async def call(model: str) -> str:
        if model == "old":
            raise VlmModelUnavailable("old: 404", missing=True)
        raise VlmQuotaExceeded(f"{model}: 429", retry_after=90 if model == "flash" else 20)

    with pytest.raises(AllModelsBusy) as busy:
        await pool.generate(call)
    assert busy.value.retry_after == 20
    assert [(s.model, s.reason) for s in busy.value.switches] == [
        ("flash", "quota"),
        ("pro", "quota"),
        ("old", "missing"),
    ]
    assert busy.value.reasons == ("quota", "quota", "missing")
    # Nothing is called while every model rests.
    with pytest.raises(AllModelsBusy):
        await pool.generate(call)


async def test_pool_stops_at_once_when_no_model_exists_for_the_key() -> None:
    """Retired models answer 404 (e.g. gemini-2.5-* for new keys): no point waiting."""
    pool = ModelPool(["gemini-2.5-flash", "gemini-2.5-pro"])

    async def call(model: str) -> str:
        raise VlmModelUnavailable(f"{model}: 404", missing=True)

    with pytest.raises(NoUsableModel) as none:
        await pool.generate(call)
    assert none.value.code == "gemini_models_unavailable"
    assert [s.reason for s in none.value.switches] == ["missing", "missing"]
    with pytest.raises(NoUsableModel):  # still resting: reported again without a call
        await pool.generate(call)


async def test_pool_does_not_switch_models_on_a_bad_key_or_a_refused_page() -> None:
    pool = ModelPool(["flash", "pro"])
    calls: list[str] = []

    async def bad_key(model: str) -> str:
        calls.append(model)
        raise VlmAuthError("flash: HTTP 400 INVALID_ARGUMENT")

    with pytest.raises(VlmAuthError):
        await pool.generate(bad_key)
    assert calls == ["flash"]

    async def refused(model: str) -> str:
        raise VlmRejected("blocked")

    with pytest.raises(VlmRejected):
        await pool.generate(refused)


# --- HTTP client ------------------------------------------------------------------------------


def _client(handler) -> GeminiClient:
    return GeminiClient("test-key", transport=httpx.MockTransport(handler))


async def _call(client: GeminiClient) -> str:
    return await client.generate_json(
        "gemini-x", system="s", prompt="p", image=_png((4, 4)), schema={"type": "OBJECT"}
    )


async def test_client_sends_the_key_in_a_header_and_reads_the_json_text() -> None:
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["key"] = request.headers["x-goog-api-key"]
        seen["body"] = json.loads(request.content)
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [{"text": "thinking", "thought": True}, {"text": "{}"}]
                        },
                        "finishReason": "STOP",
                    }
                ]
            },
        )

    async with _client(handler) as client:
        assert await _call(client) == "{}"
    assert seen["url"].endswith("/v1beta/models/gemini-x:generateContent")
    assert "key=" not in seen["url"] and seen["key"] == "test-key"
    config = seen["body"]["generationConfig"]
    assert config["responseMimeType"] == "application/json" and config["temperature"] == 0
    assert seen["body"]["contents"][0]["parts"][0]["inline_data"]["mime_type"] == "image/png"


@pytest.mark.parametrize(
    ("status", "body", "error", "check"),
    [
        (
            429,
            {
                "error": {
                    "status": "RESOURCE_EXHAUSTED",
                    "details": [
                        {"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "37s"}
                    ],
                }
            },
            VlmQuotaExceeded,
            lambda exc: exc.retry_after == 37,
        ),
        (404, {"error": {"status": "NOT_FOUND"}}, VlmModelUnavailable, lambda exc: exc.missing),
        (
            503,
            {"error": {"status": "UNAVAILABLE"}},
            VlmModelUnavailable,
            lambda exc: not exc.missing,
        ),
        (
            400,
            {"error": {"status": "INVALID_ARGUMENT", "details": [{"reason": "API_KEY_INVALID"}]}},
            VlmAuthError,
            lambda exc: True,
        ),
        (403, {"error": {"status": "PERMISSION_DENIED"}}, VlmAuthError, lambda exc: True),
        (400, {"error": {"status": "INVALID_ARGUMENT"}}, VlmRejected, lambda exc: True),
        (200, {"promptFeedback": {"blockReason": "SAFETY"}}, VlmRejected, lambda exc: True),
        (
            200,
            {"candidates": [{"finishReason": "SAFETY", "content": {"parts": []}}]},
            VlmRejected,
            lambda exc: True,
        ),
    ],
)
async def test_client_maps_gemini_errors(status, body, error, check) -> None:
    async with _client(lambda request: httpx.Response(status, json=body)) as client:
        with pytest.raises(error) as raised:
            await _call(client)
    assert check(raised.value)
    assert "test-key" not in raised.value.message


async def test_client_timeout_lets_the_pool_try_another_model() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    async with _client(handler) as client:
        with pytest.raises(VlmModelUnavailable):
            await _call(client)


# --- JSON → Markdown --------------------------------------------------------------------------


def test_blocks_become_markdown_in_reading_order() -> None:
    blocks = [
        Block(type="heading", level=1, text="QUYẾT ĐỊNH", unclear=False),
        Block(type="heading", level=2, text="Điều 2.  Hiệu lực", unclear=False),
        Block(type="paragraph", text="Áp dụng từ học kỳ 2 năm học 2025–2026.", unclear=False),
        Block(type="list", items=["a) Không hoàn thành chương trình;", "b) Vi phạm kỷ luật."]),
        Block(type="other", text="   ", unclear=False),
    ]
    markdown, warnings = compose_markdown(blocks)
    assert markdown == (
        "## QUYẾT ĐỊNH\n\n### Điều 2. Hiệu lực\n\n"
        "Áp dụng từ học kỳ 2 năm học 2025–2026.\n\n"
        "- a) Không hoàn thành chương trình;\n- b) Vi phạm kỷ luật."
    )
    assert warnings == []


def test_tables_keep_every_cell_and_flag_merged_or_uneven_rows() -> None:
    table = Block(
        type="table",
        rows=[["TT", "Nội dung", "Điểm"], ["1", "Ý thức học tập\nchuyên cần", "20"], ["", "Cộng"]],
        merged_cells=True,
        unclear=False,
    )
    markdown, warnings = compose_markdown([table])
    assert markdown.splitlines() == [
        "| TT | Nội dung | Điểm |",
        "| --- | --- | --- |",
        "| 1 | Ý thức học tập<br>chuyên cần | 20 |",
        "|  | Cộng |  |",
    ]
    assert set(warnings) == {WARN_MERGED_CELLS, WARN_TABLE_SHAPE}


def test_unclear_text_and_empty_pages_are_flagged() -> None:
    _, warnings = compose_markdown([Block(type="paragraph", text="Mức [?] đồng", unclear=False)])
    assert warnings == [WARN_VLM_UNCLEAR]
    assert compose_markdown([]) == ("", [WARN_VLM_NO_TEXT])


def test_regions_are_normalized_or_dropped() -> None:
    assert Block(type="paragraph", region=[0.1, 0.2, 0.5, 0.6]).region == (0.1, 0.2, 0.5, 0.6)
    assert Block(type="paragraph", region=[100, 200, 500, 600]).region == (0.1, 0.2, 0.5, 0.6)
    assert Block(type="paragraph", region=[0.5, 0.5, 0.1, 0.1]).region is None
    assert Block(type="paragraph", region=[1, 2]).region is None


def test_images_are_scaled_down_and_regions_cropped_larger() -> None:
    small = _png((40, 30))
    assert prepare_image(small.data) == small
    big = prepare_image(_png((5000, 1000)).data)
    with Image.open(io.BytesIO(big.data)) as image:
        assert max(image.size) == 3072
    crop = crop_region(_png((1000, 1000)), (0.1, 0.1, 0.3, 0.2))
    with Image.open(io.BytesIO(crop.data)) as image:
        assert image.width > 200  # 240 px with the margin, enlarged


def test_split_draft_reads_back_build_markdown() -> None:
    pages = [
        PageResult(
            1, PageKind.TEXT, PageMethod.PYMUPDF, PageStatus.EXTRACTED, markdown="## A\n\nx"
        ),
        PageResult(2, PageKind.SCAN, PageMethod.NONE, PageStatus.NEEDS_VLM),
        PageResult(3, PageKind.TEXT, PageMethod.PYMUPDF, PageStatus.EXTRACTED, markdown="y"),
    ]
    assert split_draft(build_markdown("Tài liệu", pages)) == {1: "## A\n\nx", 2: "", 3: "y"}


# --- reader -----------------------------------------------------------------------------------


def _reply(*blocks: dict) -> str:
    return json.dumps({"blocks": list(blocks)}, ensure_ascii=False)


class FakeGemini:
    def __init__(self, *replies) -> None:
        self.replies = list(replies)
        self.prompts: list[str] = []

    async def __call__(self, model, *, system, prompt, image, schema) -> str:
        self.prompts.append(prompt)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply


async def test_reader_reads_again_once_after_a_bad_reply() -> None:
    gemini = FakeGemini(
        "{not json", _reply({"type": "paragraph", "text": "Điều 1.", "unclear": False})
    )
    reading = await GeminiPageReader(gemini, ModelPool(["flash"])).read(_png())
    assert reading.markdown == "Điều 1." and reading.model == "flash"

    broken = FakeGemini("{", '{"blocks": [{"type": "poem"}]}')
    with pytest.raises(VlmPageFailed) as failed:
        await GeminiPageReader(broken, ModelPool(["flash"])).read(_png())
    assert failed.value.code == "vlm_bad_output"


async def test_reader_crops_unclear_regions_and_replaces_them() -> None:
    gemini = FakeGemini(
        _reply(
            {"type": "heading", "level": 1, "text": "Học bổng", "unclear": False},
            {
                "type": "paragraph",
                "text": "Mức [?] đồng",
                "unclear": True,
                "region": [0.1, 0.5, 0.4, 0.6],
            },
        ),
        _reply({"type": "paragraph", "text": "Mức 2.000.000 đồng", "unclear": False}),
    )
    reading = await GeminiPageReader(gemini, ModelPool(["flash"])).read(_png())
    assert gemini.prompts == [PAGE_PROMPT, REGION_PROMPT]
    assert reading.markdown == "## Học bổng\n\nMức 2.000.000 đồng"
    assert reading.rereads == 1 and reading.warnings == []


async def test_reader_keeps_the_first_reading_when_the_region_pass_fails() -> None:
    gemini = FakeGemini(
        _reply(
            {"type": "paragraph", "text": "Mức [?]", "unclear": True, "region": [0, 0, 0.2, 0.2]}
        ),
        VlmRejected("blocked"),
    )
    reading = await GeminiPageReader(gemini, ModelPool(["flash"])).read(_png())
    assert reading.markdown == "Mức [?]" and reading.warnings == [WARN_VLM_UNCLEAR]


async def test_reader_turns_a_refused_page_into_a_page_failure() -> None:
    gemini = FakeGemini(VlmRejected("flash: dừng (SAFETY)"))
    with pytest.raises(VlmPageFailed) as failed:
        await GeminiPageReader(gemini, ModelPool(["flash"])).read(_png())
    assert failed.value.code == "gemini_rejected"


def test_schema_requires_the_content_fields() -> None:
    """With text/rows optional, Gemini returned blocks with no text at all (QĐ 543 v2)."""
    from app.ai.ingestion.vlm import PAGE_SCHEMA

    block = PAGE_SCHEMA["properties"]["blocks"]["items"]
    assert {"type", "text", "items", "rows", "unclear"} <= set(block["required"])
    assert set(block["required"]) <= set(block["properties"])
