#!/bin/bash
# ==============================================================================
# Vynyl Production VPS Deployment Script
# Target OS: Ubuntu 22.04 LTS / Ubuntu 24.04 LTS
# ==============================================================================

set -euo pipefail

echo "=========================================================="
echo "🚀 Starting Vynyl Production Deployment Setup"
echo "=========================================================="

APP_DIR="/var/www/vynyl"

# 1. Update system & install prerequisites
echo "📦 [1/7] Updating system and installing packages..."
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl wget git python3 python3-pip python3-venv nginx ffmpeg ufw

# 2. Install Node.js v22 and pnpm, pm2
if ! command -v node &> /dev/null; then
    echo "🟩 [2/7] Installing Node.js v22..."
    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
    sudo apt install -y nodejs
fi

if ! command -v pnpm &> /dev/null; then
    echo "📦 [2/7] Installing pnpm and pm2 globally..."
    npm install -g pnpm pm2
fi

cd "$APP_DIR" || { echo "❌ App directory $APP_DIR not found"; exit 1; }

# 3. Create Python Virtual Environment and install yt-dlp & ytmusicapi
echo "🐍 [3/7] Setting up Python virtual environment..."
python3 -m venv .venv
source .venv/bin/activate
pip install -U pip yt-dlp ytmusicapi

# Set up automated cron jobs
echo "⏰ Setting up crontab for yt-dlp auto-updates and daily DB backup..."
chmod +x scripts/backup-db.sh
(
  crontab -l 2>/dev/null | grep -v "yt-dlp" | grep -v "backup-db.sh" || true
  echo "0 2 * * 0 $APP_DIR/.venv/bin/pip install -U yt-dlp >> /var/log/ytdlp-update.log 2>&1"
  echo "0 3 * * * $APP_DIR/scripts/backup-db.sh >> /var/log/vynyl-db-backup.log 2>&1"
) | crontab -

# 4. Install Node dependencies
echo "📦 [4/7] Installing monorepo dependencies..."
pnpm install --frozen-lockfile || pnpm install

# 5. Build Frontend & Backend
echo "🏗️ [5/7] Building Frontend & Backend..."
mkdir -p .data/vynyl-db .backups

export NODE_ENV=production
export PORT=5173
export BASE_PATH=/
export VITE_API_URL="/api"

echo "Building frontend (Vite)..."
pnpm --filter @workspace/vynyl run build

echo "Building backend (esbuild)..."
pnpm --filter @workspace/api-server run build

# 6. Configure Nginx
echo "🌐 [6/7] Configuring Nginx reverse proxy..."

cat <<EOF | sudo tee /etc/nginx/sites-available/vynyl
server {
    listen 80;
    server_name _;

    root $APP_DIR/artifacts/vynyl/dist/public;
    index index.html;

    client_max_body_size 50M;

    # Serve static frontend assets
    location / {
        try_files \$uri \$uri/ /index.html;
    }

    # Proxy API calls to Node.js backend
    location /api/ {
        proxy_pass http://127.0.0.1:3001/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/vynyl /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl restart nginx

# 7. Start Processes via PM2
echo "🚀 [7/7] Starting processes via PM2..."
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup systemd -u root --hp /root | tail -n 1 | bash || true

# Setup UFW Firewall
echo "🛡️ Configuring Firewall (UFW)..."
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable || true

echo "=========================================================="
echo "✅ Vynyl Deployment Completed Successfully!"
echo "=========================================================="
echo "API status:     pm2 status"
echo "Logs:           pm2 logs"
echo "Frontend:       http://<YOUR_VPS_IP>"
echo ""
echo "➡️ To enable SSL/HTTPS with a domain:"
echo "sudo apt install -y certbot python3-certbot-nginx"
echo "sudo certbot --nginx -d yourdomain.com"
