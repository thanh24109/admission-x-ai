# API and ingestion worker (one image, two commands in compose.yml).
# Build context: repo root. Secrets and model weights are mounted at run time, never copied in.
FROM python:3.13-slim AS deps
COPY --from=ghcr.io/astral-sh/uv:0.13.0 /uv /bin/uv
WORKDIR /src
COPY pyproject.toml uv.lock ./
COPY apps/api/pyproject.toml apps/api/pyproject.toml
ENV UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1
# The locked torch for Linux pulls several GB of CUDA libraries the VPS cannot use: leave it out
# and install the same version from PyTorch's CPU index. Docling is no longer imported.
RUN uv export --frozen --no-dev --package admission-x-api --no-emit-workspace \
      --prune torch --prune docling -o /tmp/requirements.txt \
 && uv venv /venv \
 && uv pip install --python /venv --require-hashes -r /tmp/requirements.txt \
 && TORCH="$(awk '/^name = "torch"$/{getline; gsub(/version = |"|\r/, ""); print; exit}' uv.lock)" \
 && uv pip install --python /venv "torch==${TORCH}+cpu" \
      --index-url https://download.pytorch.org/whl/cpu

FROM python:3.13-slim
ENV PATH=/venv/bin:$PATH PYTHONPATH=/app/apps/api:/app PYTHONUNBUFFERED=1 \
    HF_HOME=/models/hf HF_HUB_OFFLINE=1
RUN useradd --uid 10001 --no-create-home app
WORKDIR /app
COPY --from=deps /venv /venv
COPY apps/api apps/api
COPY workers workers
COPY docs/ai docs/ai
COPY ml/phobert/artifacts/router ml/phobert/artifacts/router
USER app
EXPOSE 8000
# Only Caddy reaches this port, so its X-Forwarded-For is trusted (login log, rate limits).
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
