# Runs Boardnotes as a website, for example on Railway.
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    BOARDNOTES_DATA_DIR=/data

WORKDIR /app
COPY server.py ./
COPY boardnotes ./boardnotes
COPY public ./public

# Boards are saved in /data. On Railway, add a volume mounted at /data so they
# survive deploys.
CMD ["python", "server.py", "--host", "0.0.0.0", "--no-browser"]
