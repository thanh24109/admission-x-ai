from __future__ import annotations

import uuid

from pydantic import AliasChoices, BaseModel, Field

from app.core.roles import RoleCode


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+$")
    password: str = Field(min_length=1, max_length=256)
    # The current frontend sends camelCase "rememberMe".
    remember_me: bool = Field(
        default=True, validation_alias=AliasChoices("remember_me", "rememberMe")
    )


class UserPublic(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: str
    status: str
    code: str | None = None
    department: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserPublic


class DemoLoginRequest(BaseModel):
    role: RoleCode
    remember_me: bool = Field(
        default=True, validation_alias=AliasChoices("remember_me", "rememberMe")
    )


class DemoAccount(BaseModel):
    role: RoleCode
    email: str


class AuthErrorDetail(BaseModel):
    code: str
    message: str
