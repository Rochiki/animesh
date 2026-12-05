#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "=========================================================="
echo "  Menyalakan Studio Produksi Video & Film AI Lokal..."
echo "=========================================================="

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
fi

if [ ! -x "backend/.venv/bin/python3" ]; then
  echo "[1/4] Menyiapkan lingkungan Python lokal..."
  python3 -m venv backend/.venv
  backend/.venv/bin/pip install -r backend/requirements.txt
fi

if [ ! -d "frontend/node_modules" ]; then
  echo "[2/4] Menyiapkan antarmuka Studio..."
  (cd frontend && npm install)
fi

cleanup() {
  echo ""
  echo "Menghentikan server Studio Video AI..."
  kill "${BACKEND_PID:-}" "${FRONTEND_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

if [ ! -d "frontend/.next" ]; then
  echo "[2b/4] Membangun tampilan Studio mode cepat (sekali saja)..."
  (cd frontend && npm run build)
fi

echo "[3/4] Menyalakan mesin Studio (http://127.0.0.1:8000)..."
(cd backend && .venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000) &
BACKEND_PID=$!

sleep 2

echo "[4/4] Menyalakan tampilan Studio mode cepat (http://localhost:3000)..."
(cd frontend && npm run start) &
FRONTEND_PID=$!

sleep 3

if command -v open >/dev/null 2>&1; then
  open "http://localhost:3000"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:3000"
fi

echo ""
echo "Studio Video AI aktif di http://localhost:3000"
echo "Tekan Ctrl+C di jendela ini untuk menutup Studio."
wait
