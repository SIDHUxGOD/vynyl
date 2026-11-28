module.exports = {
  apps: [
    {
      name: "vynyl-api",
      script: "artifacts/api-server/dist/index.mjs",
      cwd: "/var/www/vynyl",
      instances: 1, // PGlite is embedded and cannot be clustered across multiple processes
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: 3001,
        DATABASE_DIR: "/var/www/vynyl/.data/vynyl-db",
        YTDLP_DAEMON_URL: "http://127.0.0.1:8080",
      },
      time: true,
      max_memory_restart: "1G",
      restart_delay: 2000,
      autorestart: true,
    },
    {
      name: "ytdlp-daemon",
      script: "artifacts/api-server/scripts/ytdlp_http_daemon.py",
      interpreter: "/var/www/vynyl/.venv/bin/python3",
      cwd: "/var/www/vynyl",
      instances: 1,
      exec_mode: "fork",
      env: {
        PORT: 8080,
      },
      time: true,
      max_memory_restart: "500M",
      restart_delay: 2000,
      autorestart: true,
    },
  ],
};
