import re
from pathlib import Path
from typing import Literal

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.exc import SQLAlchemyError

_REPO_ROOT = Path(__file__).resolve().parents[4]


def _names(value: str) -> list[str]:
    return list(dict.fromkeys(part.strip() for part in value.split(",") if part.strip()))


class Settings(BaseSettings):
    app_env: str = "development"
    log_level: str = "INFO"
    api_cors_origins: str = "http://localhost:3000"

    # Supabase credentials & URLs
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None
    supabase_anon_key: str | None = None
    supabase_secret_key: str | None = None
    supabase_service_role_key: str | None = None
    database_url: str | None = None

    # Supabase Storage for uploaded documents (docs/storage/01-supabase-storage.md).
    # Private bucket; `npm run storage:setup -- --apply` creates or updates it.
    storage_bucket: str = "knowledge-documents"
    storage_signed_url_ttl_seconds: int = 5 * 60
    # Separate private bucket for the Markdown of the pipeline (extracted/reviewed/curated .md).
    storage_markdown_bucket: str = "knowledge-markdown"
    # Private bucket for support ticket attachments (docs/tickets/PLAN.md): JPG, PNG, PDF.
    storage_ticket_bucket: str = "ticket-attachments"

    # Support tickets: an answered ticket the student does not react to closes after this many
    # days; at most this many attachments per ticket.
    ticket_auto_close_days: int = 7
    ticket_max_attachments: int = 10

    # Document pipeline worker (docs/ingestion/01-audit.md §2.6): `npm run dev:worker`.
    ingestion_poll_seconds: float = 5.0
    ingestion_lease_seconds: float = 120.0
    # Documents with more pages need an ADMIN confirmation before extraction.
    ingestion_max_pages_without_confirmation: int = 30

    # Gemini reads scanned pages and images (Task 3, docs/ingestion/03-gemini-vlm.md).
    # Without a key, pages sent to Gemini wait (`needs_vlm`) until it is set.
    gemini_api_key: str | None = None
    # Ordered, comma-separated: when a model hits its quota (429) the next one is used.
    gemini_vlm_models: str = "gemini-3.5-flash,gemini-3.8-flash,gemini-3.5-flash-lite"
    gemini_api_base: str = "https://generativelanguage.googleapis.com/v1beta"
    gemini_timeout_seconds: float = 180.0
    # Resolution PDF pages are rendered at before they are sent to Gemini.
    vlm_render_dpi: int = 200
    # Regions Gemini marked as hard to read are cropped and read again, at most this many a page.
    vlm_max_rereads_per_page: int = 4

    # Embeddings and answers of the RAG chat (docs/ingestion/04-review-index-chat.md).
    openai_api_key: str | None = None
    openai_api_base: str = "https://api.openai.com/v1"
    openai_timeout_seconds: float = 60.0
    # Embedding model: BGE-M3 run on this machine (app/ai/embeddings/bge_m3.py), loaded from the
    # local Hugging Face cache. Changing it means indexing the documents again.
    embedding_model: str = "BAAI/bge-m3"
    embedding_max_length: int = 2048
    embedding_batch_size: int = 8
    # Let the first run download the model (about 2.3 GB); off: cache only, nothing leaves.
    embedding_allow_download: bool = False
    # Load the model when the API starts, so the first question does not wait 10-20 s.
    embedding_preload: bool = True
    # Answer models (docs/rag-epu/PLAN.md R3): ordered, comma-separated lists per provider, tried
    # in the provider order of CHAT_MODEL_ORDER (the next one is used on 429/5xx/404). Measured on
    # the crawldataepu question sets: gpt-6-luna 53/54 and 18/19, gemini-3.1-flash-lite 53/54 and
    # 19/19, gpt-4o-mini 42/54 (and retired on 14/1/2027). A provider without a key is skipped.
    openai_chat_models: str = "gpt-5.4-mini,gpt-4.1-mini,gpt-4o-mini"
    gemini_chat_models: str = "gemini-3.1-flash-lite"
    chat_model_order: str = "openai,gemini"
    # A chat answer should not wait for the VLM's long timeout: past it the next model answers.
    gemini_chat_timeout_seconds: float = 30.0
    # Retrieval (docs/rag-epu/PLAN.md R2): chunks sent to the answer model, and the lowest cosine
    # similarity kept for a passage that matched no keyword.
    rag_top_k: int = 8
    rag_min_similarity: float = 0.3
    # hybrid = BM25 + vector fused by RRF (crawldataepu); vector or bm25 alone for benchmarks.
    rag_retrieval_mode: Literal["hybrid", "vector", "bm25"] = "hybrid"
    # Weight of the vector ranking in the fusion (keywords weigh 1), and whether questions typed
    # without accents also use the vector side. Measured on the crawldataepu question sets
    # (docs/rag-epu/PLAN.md R2): 0.3 + vectors for them finds 54/54, 19/19, 24/24 in the top 8;
    # at 1.0 weak vector ranks push keyword hits out (50/54).
    # Weight of the intent step's search queries together, against 1 for the question itself.
    rag_extra_query_weight: float = 0.5
    rag_vector_weight: float = 0.3
    rag_vector_unaccented: bool = True
    # Cohort (Dxx) assumed when neither the question, the conversation nor the profile names
    # one: the regulation most current students follow (D16–D21). rag_new_cohort: first cohort
    # of the newest training regulation, whose passages are added when the cohort is unknown.
    rag_default_cohort: int = 18
    rag_new_cohort: int = 22
    # Published FAQs this close to a question are candidates: the answer model picks the one whose
    # approved answer really answers it, if any. Below it no model call is spent on the FAQ.
    faq_min_similarity: float = 0.45

    # Agentic RAG router configuration (PLAN.md §Giai đoạn 1)
    # off (default since R3): every question goes to plain RAG, as in crawldataepu; rules and
    # phobert keep the router, the intent step and the agent (decision Q3 of docs/rag-epu/PLAN.md).
    router_mode: Literal["off", "rules", "phobert"] = "off"
    router_threshold: float = 0.75
    phobert_model_path: str = "ml/phobert/artifacts/router"
    # ONNX file inside phobert_model_path. The full-precision export is the default: the INT8
    # file made by the first export_onnx.py run lost 8 points of accuracy (95.6% -> 87.4% on the
    # test split) and took academic questions for out_of_scope. Falls back to the other file
    # (model_quantized.onnx <-> model.onnx) when the named one is missing.
    phobert_model_file: str = "model.onnx"

    # Intent recognition (docs/intent/DESIGN.md): off = old flow only; shadow = the understanding
    # step runs, its frame is traced and its rewrite replaces the follow-up rewrite, but answers
    # still take the old route; on = its search queries (the documents' own terms) are searched
    # together with the question, after PhoBERT let the question through.
    intent_mode: Literal["off", "shadow", "on"] = "off"

    # Academic ReAct Agent configuration (PLAN.md §Giai đoạn 2). Off by default (decided
    # 2026-12-27): the EPU corpus is small enough for one search, so multi-step questions take
    # plain RAG like the others and there is no escalation; the code stays for later measurements.
    agent_enabled: bool = False
    agent_max_steps: int = 3
    agent_max_tool_calls: int = 4
    agent_max_tokens: int = 6000
    agent_tool_timeout_seconds: float = 10.0

    # Connection pooling configuration (SQLAlchemy + asyncpg)
    db_pool_size: int = 5
    db_max_overflow: int = 10
    db_pool_timeout: int = 30
    db_pool_recycle: int = 1800  # 30 minutes
    db_connect_timeout: int = 10

    # Auth (docs/auth/03-auth-implementation.md). JWT_SECRET is required for /auth endpoints.
    jwt_secret: SecretStr | None = None
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "admission-x-api"
    jwt_audience: str = "admission-x-web"
    access_token_ttl_seconds: int = 15 * 60
    refresh_token_ttl_seconds: int = 7 * 24 * 60 * 60
    refresh_cookie_name: str = "epu_refresh_token"
    refresh_cookie_path: str = "/api/v1/auth"
    refresh_cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    # None = Secure everywhere except APP_ENV=development (plain http://localhost).
    refresh_cookie_secure: bool | None = None
    login_max_failed_attempts: int = 5
    login_lockout_seconds: int = 15 * 60

    # Demo quick login (POST /api/v1/auth/demo-login): signs in the seeded dev accounts
    # without a password. Only active when APP_ENV=development AND DEMO_LOGIN_ENABLED=true.
    demo_login_enabled: bool = False
    dev_admin_email: str = "admin@dev.epu.local"
    dev_staff_email: str = "staff@dev.epu.local"
    dev_student_affairs_email: str = "ctsv@dev.epu.local"
    dev_it_support_email: str = "cntt@dev.epu.local"
    dev_student_email: str = "student@dev.epu.local"

    # Google login for students (docs/auth/04-google-login.md): OAuth client id of type "Web
    # application" from Google Cloud Console. Empty = the feature is off.
    google_client_id: str = ""

    # Admin user management (docs/admin-users): password given to accounts created or reset by
    # an administrator. Users must change it after signing in (must_change_password).
    admin_temp_password: SecretStr = SecretStr("123456789")

    model_config = SettingsConfigDict(
        env_file=(".env", str(_REPO_ROOT / ".env")),
        extra="ignore",
    )

    @property
    def cors_origins(self) -> list[str]:
        return [x.strip() for x in self.api_cors_origins.split(",") if x.strip()]

    @property
    def openai_models(self) -> list[str]:
        """The OpenAI chat models (the agent's tool calling uses only these)."""
        if not self.openai_api_key:
            return []
        return _names(self.openai_chat_models)

    @property
    def gemini_chat_model_list(self) -> list[str]:
        return _names(self.gemini_chat_models) if self.gemini_api_key else []

    @property
    def chat_models(self) -> list[str]:
        """Every usable answer model, in the provider order of CHAT_MODEL_ORDER."""
        lists = {"openai": self.openai_models, "gemini": self.gemini_chat_model_list}
        order = [p for p in _names(self.chat_model_order.lower()) if p in lists]
        order += [p for p in lists if p not in order]
        return list(dict.fromkeys(m for provider in order for m in lists[provider]))

    @property
    def vlm_models(self) -> list[str]:
        return list(
            dict.fromkeys(m.strip() for m in self.gemini_vlm_models.split(",") if m.strip())
        )

    @field_validator("refresh_cookie_secure", mode="before")
    @classmethod
    def _blank_means_default(cls, value: object) -> object:
        # "REFRESH_COOKIE_SECURE=" in .env means "use the default", not an invalid boolean.
        return None if isinstance(value, str) and not value.strip() else value

    @property
    def demo_login_active(self) -> bool:
        return self.is_development and self.demo_login_enabled

    @property
    def is_development(self) -> bool:
        return self.app_env.strip().lower() == "development"

    @property
    def effective_refresh_cookie_secure(self) -> bool:
        if self.refresh_cookie_secure is not None:
            return self.refresh_cookie_secure
        return not self.is_development

    @property
    def effective_publishable_key(self) -> str | None:
        return self.supabase_publishable_key or self.supabase_anon_key

    @property
    def effective_secret_key(self) -> str | None:
        return self.supabase_secret_key or self.supabase_service_role_key

    @property
    def async_database_url(self) -> str | None:
        """Convert database_url to postgresql+asyncpg://, normalize password encoding,

        and automatically route IPv4-only networks to the Supabase pooler if needed.
        """
        if not self.database_url:
            return None
        url = self.database_url.strip()
        prefix = ""
        for s in ("postgresql+asyncpg://", "postgresql://", "postgres://"):
            if url.startswith(s):
                prefix = s
                break
        if not prefix:
            return url
        rest = url[len(prefix) :]
        if "@" in rest:
            userinfo, hostinfo = rest.rsplit("@", 1)
            if ":" in userinfo:
                from urllib.parse import quote_plus, unquote_plus

                user, password = userinfo.split(":", 1)
                raw_password = unquote_plus(password)
                encoded_password = quote_plus(raw_password)
                userinfo = f"{user}:{encoded_password}"

                # Handle direct Supabase host on IPv4-only networks
                m = re.match(r"^db\.([a-z0-9]+)\.supabase\.co(?::(\d+))?(.*)$", hostinfo)
                if m:
                    import socket

                    ref = m.group(1)
                    port = m.group(2) or "5432"
                    suffix = m.group(3) or ""
                    try:
                        socket.getaddrinfo(f"db.{ref}.supabase.co", int(port))
                    except socket.gaierror:
                        # Direct IPv6 endpoint unreachable; route to Supabase pooler (IPv4)
                        pooler_host = "aws-0-ap-northeast-1.pooler.supabase.com"
                        if user == "postgres":
                            userinfo = f"postgres.{ref}:{encoded_password}"
                        hostinfo = f"{pooler_host}:{port}{suffix}"

            rest = f"{userinfo}@{hostinfo}"
        return "postgresql+asyncpg://" + rest

    @property
    def masked_database_url(self) -> str:
        """Return database URL with password masked to prevent credential leaks in logs."""
        if not self.database_url:
            return "None (not configured)"
        try:
            from sqlalchemy.engine.url import make_url

            parsed = make_url(self.async_database_url or self.database_url)
            return parsed.render_as_string(hide_password=True)
        except (SQLAlchemyError, ValueError):
            return re.sub(r"://([^:]+):([^@]+)@", r"://\1:***@", self.database_url)


settings = Settings()
