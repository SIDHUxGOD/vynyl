FROM node:22-bookworm-slim

# Install system dependencies: Python 3, pip, venv, ffmpeg, curl
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    python3-venv \
    ffmpeg \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Install pnpm v9 (matching lockfileVersion 9.0)
RUN npm install -g pnpm@9

WORKDIR /app

# Set up Python virtual environment
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
RUN pip install --no-cache-dir --upgrade pip yt-dlp ytmusicapi

# Copy monorepo workspace manifests first for efficient layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY artifacts/vynyl/package.json ./artifacts/vynyl/
COPY artifacts/api-server/package.json ./artifacts/api-server/
COPY lib/db/package.json ./lib/db/
COPY lib/api-zod/package.json ./lib/api-zod/
COPY lib/api-client-react/package.json ./lib/api-client-react/

# Install dependencies
RUN pnpm install --no-frozen-lockfile

# Copy the rest of the application source code
COPY . .

# Build frontend and backend bundles
ENV NODE_ENV=production
ENV PORT=5173
ENV BASE_PATH=/
ENV VITE_API_URL="/api"
ENV VITE_SUPABASE_URL="https://jazargoufutioutepcmi.supabase.co"
ENV VITE_SUPABASE_ANON_KEY="sb_publishable_2tLIfLaodKwT4blXPrmO9Q_7G2fcv6D"

RUN pnpm --filter @workspace/vynyl run build
RUN pnpm --filter @workspace/api-server run build

# Ensure data directories exist and set file permissions for non-root user (node, UID 1000)
RUN mkdir -p /app/.data/vynyl-db /app/.backups && \
    chmod +x /app/start.sh && \
    chown -R node:node /app /opt/venv

# Hugging Face Spaces runs containers as non-root user (UID 1000)
USER node

# Expose default port
EXPOSE 10000

# Default runtime environment variables
ENV PORT=10000
ENV YTDLP_DAEMON_URL=http://127.0.0.1:8080
ENV DATABASE_DIR=/app/.data/vynyl-db

CMD ["/app/start.sh"]
