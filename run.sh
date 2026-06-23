#!/usr/bin/env bash
set -e

PYTHON="C:/Users/sayan/AppData/Local/Programs/Python/Python312/python.exe"
BUN="$HOME/.bun/bin/bun"

echo "==> Starting NETRA backend on :8002 ..."
cd "$(dirname "$0")/backend"
"$PYTHON" -m uvicorn main:app --host 0.0.0.0 --port 8002 &
BACKEND_PID=$!

echo "==> Waiting for backend to warm up ..."
sleep 8

echo "==> Generating offline fallback data ..."
curl -s http://localhost:8002/data -o ../frontend/public/netra_data.json && echo "    netra_data.json refreshed"

echo "==> Starting NETRA frontend on :3000 ..."
cd "../frontend"
"$BUN" run start &
FRONTEND_PID=$!

echo ""
echo "======================================================"
echo "  NETRA // BENGALURU TRAFFIC COMMAND"
echo "======================================================"
echo "  Frontend : http://localhost:3000"
echo "  Backend  : http://localhost:8002"
echo "  API docs : http://localhost:8002/docs"
echo "======================================================"
echo ""
echo "Press Ctrl+C to stop both services."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM
wait
