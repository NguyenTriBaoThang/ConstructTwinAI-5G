FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev curl && \
    rm -rf /var/lib/apt/lists/*

COPY services/api/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt "psycopg[binary]>=3.2.0" "redis>=5.0.0"

COPY services/ /app/services/
COPY ai/ /app/ai/
COPY iot/ /app/iot/
COPY network/ /app/network/
COPY digital-twin/ /app/digital-twin/

RUN mkdir -p /app/storage && useradd -m -u 1000 ctai && chown -R ctai:ctai /app
USER ctai

WORKDIR /app/services/api
EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
