FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends stockfish && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN pip install --no-cache-dir uv==0.13.8
COPY ai/pyproject.toml ai/uv.lock ./
RUN uv sync --frozen --no-dev --no-editable && chmod -R a+rX /app/.venv
ENV PATH="/app/.venv/bin:$PATH"
COPY ai/chessmind ./chessmind
RUN useradd --system --uid 10002 chessmind
USER chessmind
EXPOSE 8000
CMD ["uvicorn", "chessmind.worker:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
