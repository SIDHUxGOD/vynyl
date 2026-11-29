#!/bin/bash
set -e

echo "================================================="
echo "🎵 Starting Vynyl on Hugging Face Spaces"
echo "================================================="

# Start Python yt-dlp HTTP daemon in background on port 8080
echo "🚀 Starting yt-dlp daemon on port 8080..."
PORT=8080 python3 /app/artifacts/api-server/scripts/ytdlp_http_daemon.py &
YTDLP_PID=$!

# Start Node.js Express server on the assigned port (Render assigns PORT, fallback to 10000)
SERVER_PORT="${PORT:-10000}"
echo "🚀 Starting Vynyl Web Server on port ${SERVER_PORT}..."
PORT="${SERVER_PORT}" node --max-old-space-size=128 --max-http-header-size=65536 /app/artifacts/api-server/dist/index.mjs &
NODE_PID=$!

# Trap signals for graceful container shutdown
trap 'kill $YTDLP_PID $NODE_PID 2>/dev/null; exit 0' SIGTERM SIGINT

# Wait for any process to exit
wait -n $YTDLP_PID $NODE_PID
