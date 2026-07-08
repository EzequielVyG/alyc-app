#!/bin/bash
set -e
echo "=== alycApp ==="

# Backend
cd /home/ezequiel/alycApp/backend
if [ ! -d ".venv" ]; then
  python3 -m venv .venv
  .venv/bin/pip install -r requirements.txt
fi
cp -n .env.example .env 2>/dev/null || true
.venv/bin/uvicorn app.main:app --reload --port 8000 &
BACKEND_PID=$!

# Frontend
cd /home/ezequiel/alycApp/frontend
if [ ! -d "node_modules" ]; then
  npm install
fi
npm run dev &
FRONTEND_PID=$!

echo "Backend: http://localhost:8000"
echo "Frontend: http://localhost:5173"
echo "API docs: http://localhost:8000/docs"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
wait
