import pytest
from scripts.seed_dev_accounts import (
    DevSeedSettings,
    SeedConfigError,
    assert_seed_allowed,
    build_dev_accounts,
    main,
)

from app.core.roles import RoleCode


def _cfg(**overrides) -> DevSeedSettings:
    # _env_file=None: never read the developer's real .env in tests.
    return DevSeedSettings(_env_file=None, **overrides)


@pytest.mark.parametrize("env", [None, "", "production", "staging", "test"])
def test_seed_refused_outside_development(env: str | None) -> None:
    with pytest.raises(SeedConfigError):
        assert_seed_allowed(env)


def test_seed_allowed_in_development() -> None:
    assert_seed_allowed("development")
    assert_seed_allowed(" Development ")


def test_accounts_without_password_env_are_skipped() -> None:
    accounts, warnings = build_dev_accounts(_cfg(dev_admin_password="admin-pass-123"))
    assert [a.role for a in accounts] == [RoleCode.ADMIN]
    assert len(warnings) == 4
    assert any("DEV_STAFF_PASSWORD" in w for w in warnings)
    assert any("DEV_STUDENT_AFFAIRS_PASSWORD" in w for w in warnings)
    assert any("DEV_IT_SUPPORT_PASSWORD" in w for w in warnings)
    assert any("DEV_STUDENT_PASSWORD" in w for w in warnings)


def test_all_roles_seeded_when_passwords_present() -> None:
    accounts, warnings = build_dev_accounts(
        _cfg(
            dev_admin_password="admin-pass-123",
            dev_staff_password="staff-pass-123",
            dev_student_affairs_password="ctsv-pass-123",
            dev_it_support_password="cntt-pass-123",
            dev_student_password="student-pass-123",
            dev_staff_email="  cb@dev.epu.local ",
        )
    )
    assert warnings == []
    assert [a.role for a in accounts] == [
        RoleCode.ADMIN,
        RoleCode.ACADEMIC_STAFF,
        RoleCode.STUDENT_AFFAIRS,
        RoleCode.IT_SUPPORT,
        RoleCode.STUDENT,
    ]
    assert accounts[1].email == "cb@dev.epu.local"


def test_short_password_is_rejected() -> None:
    with pytest.raises(SeedConfigError, match="DEV_STUDENT_PASSWORD"):
        build_dev_accounts(_cfg(dev_student_password="short"))


def test_password_not_exposed_in_repr() -> None:
    accounts, _ = build_dev_accounts(_cfg(dev_admin_password="admin-pass-123"))
    assert "admin-pass-123" not in repr(accounts[0])


def test_main_dry_run_does_not_touch_database(monkeypatch, capsys) -> None:
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("DEV_ADMIN_PASSWORD", "admin-pass-123")
    monkeypatch.setattr(
        "scripts.seed_dev_accounts._apply",
        lambda *_: pytest.fail("dry run must not connect to the database"),
    )
    assert main([]) == 0
    out = capsys.readouterr().out
    assert "would seed" in out
    assert "admin-pass-123" not in out


def test_main_refuses_production(monkeypatch) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("DEV_ADMIN_PASSWORD", "admin-pass-123")
    assert main(["--apply"]) == 2
