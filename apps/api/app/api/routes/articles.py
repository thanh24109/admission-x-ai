"""Helpers of the article editor: /api/v1/articles (ADMIN and Công tác sinh viên).

Articles themselves are still sample data in the web app; only the AI summary is served here.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, status

from app.ai.vlm.pool import AllModelsBusy, VlmError
from app.api.deps import auth_error, require_roles
from app.core.config import settings
from app.core.roles import RoleCode
from app.db.models import User
from app.schemas.article import ArticleSummaryOut, ArticleSummaryRequest
from app.services import article_summary_service

router = APIRouter(prefix="/articles", tags=["articles"])


@router.post("/summary", response_model=ArticleSummaryOut)
async def summarize_article(
    payload: ArticleSummaryRequest,
    _: User = Depends(require_roles(RoleCode.ADMIN, RoleCode.STUDENT_AFFAIRS)),
) -> ArticleSummaryOut:
    """A short summary written by Gemini for the form; nothing is saved."""
    try:
        return await article_summary_service.summarize(
            settings, title=payload.title, content=payload.content
        )
    except article_summary_service.SummaryNotConfigured as exc:
        raise auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "gemini_not_configured",
            "Chưa cấu hình khóa Gemini nên chưa tạo được tóm tắt tự động.",
        ) from exc
    except AllModelsBusy as exc:
        raise auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "gemini_busy",
            "Gemini đang quá tải hoặc hết hạn mức. Thử lại sau ít phút hoặc tự viết tóm tắt.",
        ) from exc
    except VlmError as exc:
        raise auth_error(
            status.HTTP_502_BAD_GATEWAY,
            exc.code,
            "Gemini không tạo được tóm tắt cho bài này. Anh/chị có thể tự viết tóm tắt.",
        ) from exc
