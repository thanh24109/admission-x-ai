from __future__ import annotations

import uuid

from pydantic import AliasChoices, BaseModel, Field

from app.core.passwords import MIN_PASSWORD_LENGTH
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
    # Set for accounts created or reset by an administrator (temporary password).
    must_change_password: bool = False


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


class GoogleLoginConfig(BaseModel):
    # OAuth client id (public); None when Google login is not configured.
    client_id: str | None


class GoogleLoginRequest(BaseModel):
    # ID token returned to the browser by Google Identity Services.
    credential: str = Field(min_length=1, max_length=8192)
    remember_me: bool = Field(
        default=True, validation_alias=AliasChoices("remember_me", "rememberMe")
    )


class DemoAccount(BaseModel):
    role: RoleCode
    email: str


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=MIN_PASSWORD_LENGTH, max_length=256)


class AuthErrorDetail(BaseModel):
    code: str
    message: str
