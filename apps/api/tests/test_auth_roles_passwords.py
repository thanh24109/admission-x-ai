import pytest

from app.core.passwords import WeakPasswordError, hash_password, needs_rehash, verify_password
from app.core.roles import SYSTEM_ROLES, RoleCode, normalize_role_code


def test_system_roles_are_exactly_the_supported_roles() -> None:
    assert [r.code for r in SYSTEM_ROLES] == [
        RoleCode.STUDENT,
        RoleCode.ACADEMIC_STAFF,
        RoleCode.STUDENT_AFFAIRS,
        RoleCode.IT_SUPPORT,
        RoleCode.ADMIN,
    ]
    assert all(r.name and r.description for r in SYSTEM_ROLES)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        # canonical
        ("STUDENT", RoleCode.STUDENT),
        ("ACADEMIC_STAFF", RoleCode.ACADEMIC_STAFF),
        ("ADMIN", RoleCode.ADMIN),
        # apps/web/src/types/mockAuth.ts
        ("CANDIDATE", RoleCode.STUDENT),
        # apps/web/src/lib/auth.ts
        ("candidate", RoleCode.STUDENT),
        ("staff", RoleCode.ACADEMIC_STAFF),
        ("admin", RoleCode.ADMIN),
        # apps/web/src/types/user.ts
        ("student", RoleCode.STUDENT),
        ("officer", RoleCode.ACADEMIC_STAFF),
        # apps/web/src/types/role.ts
        ("academic_officer", RoleCode.ACADEMIC_STAFF),
        ("  Admin  ", RoleCode.ADMIN),
    ],
)
def test_normalize_role_code_maps_legacy_vocabularies(raw: str, expected: RoleCode) -> None:
    assert normalize_role_code(raw) is expected


@pytest.mark.parametrize("raw", [None, "", "lecturer", "guest", "superuser"])
def test_normalize_role_code_rejects_unsupported(raw: str | None) -> None:
    assert normalize_role_code(raw) is None


def test_password_hash_roundtrip_uses_argon2id() -> None:
    hashed = hash_password("correct horse battery")
    assert hashed.startswith("$argon2id$")
    assert "correct horse battery" not in hashed
    assert verify_password(hashed, "correct horse battery")
    assert not verify_password(hashed, "wrong password")
    assert not needs_rehash(hashed)


def test_password_hash_is_salted() -> None:
    assert hash_password("same-password") != hash_password("same-password")


def test_verify_password_rejects_garbage_hash() -> None:
    assert not verify_password("not-a-hash", "whatever")


def test_weak_password_is_rejected() -> None:
    with pytest.raises(WeakPasswordError):
        hash_password("short")
