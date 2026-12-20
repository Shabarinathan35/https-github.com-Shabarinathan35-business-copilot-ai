FROM python:3.12-slim

WORKDIR /app

# Runtime libs required by RapidOCR / OpenCV / pdfplumber on slim Debian
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 libgl1 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY microservices ./microservices

# Respect $PORT on Render (10000), Hugging Face Spaces (7860), Railway, or local (8000)
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
