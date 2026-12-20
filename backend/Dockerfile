FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 appuser

FROM base AS builder
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install -r /tmp/requirements.txt

FROM builder AS training-builder
COPY backend/requirements-training.txt /tmp/requirements-training.txt
RUN pip install -r /tmp/requirements-training.txt

FROM base AS api
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONPATH=/app:/app/backend \
    PROJECT_ROOT=/app
WORKDIR /app/backend
COPY --from=builder /opt/venv /opt/venv
COPY backend/app /app/backend/app
COPY ml /app/ml
COPY models /app/models
COPY reports /app/reports
COPY data/processed /app/data/processed
USER appuser
EXPOSE 8317
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
    CMD python -c "import sys, urllib.request; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8317/api/health', timeout=4).status == 200 else 1)"
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8317"]

FROM base AS trainer
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONPATH=/app:/app/backend \
    PROJECT_ROOT=/app
WORKDIR /app
COPY --from=training-builder /opt/venv /opt/venv
COPY --chown=appuser:appuser backend/app /app/backend/app
COPY --chown=appuser:appuser ml /app/ml
COPY --chown=appuser:appuser tests /app/tests
COPY --chown=appuser:appuser pytest.ini /app/pytest.ini
RUN mkdir -p /app/data/raw /app/data/processed /app/models /app/reports/figures \
    && chown -R appuser:appuser /app
USER appuser
CMD ["python", "-m", "ml.run_pipeline"]
