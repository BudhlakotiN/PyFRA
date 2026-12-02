# Hugging Face Spaces Backend Dockerfile (FastAPI + PyFrair Engine)
FROM python:3.10-slim

# Prevent Python from writing .pyc files and buffer stdout/stderr
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Hugging Face Spaces runs containers as non-root user (UID 1000)
RUN useradd -m -u 1000 user
WORKDIR /app

# Install Python dependencies
COPY --chown=user:user requirements.txt ./
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy backend application package (includes backend/data/CombinedData.csv)
COPY --chown=user:user backend/ ./backend/

USER user

# Hugging Face Docker Spaces listen on port 7860 by default
EXPOSE 7860

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "7860"]
