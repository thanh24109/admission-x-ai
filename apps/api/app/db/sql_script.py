"""Split a trusted, repo-owned SQL script into individual statements.

asyncpg runs each statement as a prepared statement, which cannot contain several commands,
so Alembic revisions that ship plain .sql files execute them one statement at a time.

Supported subset (enough for files under apps/api/migrations/sql/):
- statements end with ";" at the end of a line;
- "--" line comments, including trailing comments;
- dollar-quoted bodies ($$ ... $$) spanning several lines.
Not supported: tagged dollar quotes ($tag$), ";" inside string literals at end of line.
"""

from __future__ import annotations


def _strip_line_comment(line: str) -> str:
    in_string = False
    for i, ch in enumerate(line):
        if ch == "'":
            in_string = not in_string
        elif ch == "-" and not in_string and line.startswith("--", i):
            return line[:i]
    return line


def split_sql_statements(sql: str) -> list[str]:
    statements: list[str] = []
    buffer: list[str] = []
    in_dollar = False

    for raw_line in sql.splitlines():
        line = raw_line if in_dollar else _strip_line_comment(raw_line)
        if not buffer and not line.strip():
            continue
        buffer.append(line.rstrip())
        if line.count("$$") % 2 == 1:
            in_dollar = not in_dollar
        if not in_dollar and line.rstrip().endswith(";"):
            statement = "\n".join(buffer).strip()
            statements.append(statement[:-1].rstrip())
            buffer = []

    leftover = "\n".join(buffer).strip()
    if in_dollar:
        raise ValueError("Unterminated $$ block in SQL script.")
    if leftover:
        raise ValueError(f"SQL script ends without ';': {leftover[:80]!r}")
    return statements
