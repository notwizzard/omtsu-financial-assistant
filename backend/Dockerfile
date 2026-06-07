FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Copy the whole project first — the package build (setuptools, packages=["app"])
# needs the app/ directory present at install time.
COPY . .
RUN pip install --upgrade pip && pip install .

EXPOSE 8000
CMD ["./entrypoint.sh"]
