"""/api/v1/conversations — the saved conversations of the signed-in user.

Only the owner reaches a conversation: anything else answers 404 conversation_not_found
(docs/chat/01-chat-and-faq.md).
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import auth_error, get_auth_db, get_current_user
from app.db.models import ChatConversation, ChatMessage, MessageFeedback, User
from app.schemas.chat import (
    Citation,
    ConversationCreate,
    ConversationDetail,
    ConversationOut,
    ConversationPage,
    ConversationRename,
    FeedbackIn,
    MessageOut,
)
from app.services import chat_service
from app.services.knowledge_document_service import DocumentError

router = APIRouter(prefix="/conversations")


def _http_error(exc: DocumentError) -> HTTPException:
    return auth_error(exc.status_code, exc.code, exc.message)


def _out(row: ChatConversation) -> ConversationOut:
    return ConversationOut(
        id=row.id,
        title=row.title,
        message_count=row.message_count,
        created_at=row.created_at,
        last_message_at=row.last_message_at,
    )


def message_out(row: ChatMessage) -> MessageOut:
    return MessageOut(
        id=row.id,
        role=row.role,
        content=row.content,
        citations=[Citation(**citation) for citation in row.citations or []],
        source=row.source,
        handover=row.handover,
        feedback=row.feedback,
        created_at=row.created_at,
        **(row.details or {}),
    )


@router.get("", response_model=ConversationPage)
async def list_conversations(
    limit: int = Query(default=30, ge=1, le=100),
    cursor: str | None = Query(default=None, max_length=120),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> ConversationPage:
    """Most recent first; pass `next_cursor` back for the next page."""
    rows, next_cursor = await chat_service.list_conversations(
        db, user.id, limit=limit, cursor=cursor
    )
    return ConversationPage(items=[_out(row) for row in rows], next_cursor=next_cursor)


@router.post("", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    payload: ConversationCreate | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> ConversationOut:
    """Named after its first message unless a title is given."""
    row = await chat_service.create_conversation(
        db, user.id, title=payload.title if payload else None
    )
    return _out(row)


@router.get("/{conversation_id}", response_model=ConversationDetail)
async def get_conversation(
    conversation_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> ConversationDetail:
    """The conversation with its latest 200 messages, oldest first."""
    try:
        row = await chat_service.get_conversation(db, user.id, conversation_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    messages = await chat_service.list_messages(db, row.id)
    return ConversationDetail(
        **_out(row).model_dump(), messages=[message_out(message) for message in messages]
    )


@router.patch("/{conversation_id}", response_model=ConversationOut)
async def rename_conversation(
    conversation_id: uuid.UUID,
    payload: ConversationRename,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> ConversationOut:
    try:
        return _out(
            await chat_service.rename_conversation(db, user.id, conversation_id, payload.title)
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(
    conversation_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> Response:
    try:
        await chat_service.delete_conversation(db, user.id, conversation_id)
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{conversation_id}/messages", response_model=ConversationOut)
async def clear_messages(
    conversation_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> ConversationOut:
    """Remove every message, keeping the conversation."""
    try:
        return _out(await chat_service.clear_messages(db, user.id, conversation_id))
    except DocumentError as exc:
        raise _http_error(exc) from exc


@router.put("/{conversation_id}/messages/{message_id}/feedback", response_model=MessageOut)
async def set_feedback(
    conversation_id: uuid.UUID,
    message_id: uuid.UUID,
    payload: FeedbackIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_auth_db),
) -> MessageOut:
    """Like or dislike an answer; `feedback: null` removes it."""
    feedback = MessageFeedback(payload.feedback) if payload.feedback else None
    try:
        message = await chat_service.set_feedback(
            db, user.id, conversation_id, message_id, feedback
        )
    except DocumentError as exc:
        raise _http_error(exc) from exc
    return message_out(message)
