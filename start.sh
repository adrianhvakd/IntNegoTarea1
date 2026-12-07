#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
VENV_UVICORN="$BACKEND_DIR/.venv/bin/uvicorn"

if [[ ! -x "$VENV_UVICORN" ]]; then
  echo "[DataShield AI] Error: No se encontró uvicorn en $VENV_UVICORN"
  exit 1
fi

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "[DataShield AI] Deteniendo servicios..."
  if [[ -n "$BACKEND_PID" ]] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    kill "$BACKEND_PID" 2>/dev/null || true
  fi
  if [[ -n "$FRONTEND_PID" ]] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    kill "$FRONTEND_PID" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
}

trap cleanup SIGINT SIGTERM EXIT

echo "============================================================"
echo "  DataShield AI — Inspector de Pureza y Antienvenenamiento"
echo "============================================================"
echo "  Backend API : http://localhost:8000"
echo "  Swagger Docs: http://localhost:8000/docs"
echo "  Frontend UI : http://localhost:5173"
echo "============================================================"

(
  cd "$BACKEND_DIR"
  exec "$VENV_UVICORN" app.main:app --host 0.0.0.0 --port 8000 --reload
) &
BACKEND_PID=$!

(
  cd "$FRONTEND_DIR"
  exec pnpm dev --host 0.0.0.0 --port 5173
) &
FRONTEND_PID=$!

wait "$BACKEND_PID" "$FRONTEND_PID"
