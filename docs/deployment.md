# Deployment Plan

## Frontend

Deploy `web/` to Vercel from GitHub.

Vercel project settings:

```text
Root Directory: web
Install Command: npm ci
Build Command: npm run build
Output Directory: dist
Framework Preset: Vite
```

Vercel environment:

```bash
VITE_API_BASE=https://api.example.com
```

The frontend must not receive `GITHUB_TOKEN`.

`web/vercel.json` keeps the Vite SPA fallback in place so direct page loads resolve to `index.html`.

## Backend

Run the FastAPI service on a private server behind nginx.

Example backend port:

```text
127.0.0.1:8890
```

Backend environment:

```bash
APP_ENV=production
DATA_SOURCE=mock
DATABASE_PATH=/srv/github-visualizer/backend/data/app.db
CORS_ORIGINS=https://your-vercel-domain.vercel.app,https://your-domain.example
GITHUB_TOKEN=
```

When the GitHub token is ready:

```bash
DATA_SOURCE=github
GITHUB_TOKEN=<github-token>
```

## systemd Unit Draft

```ini
[Unit]
Description=GitHub Visualizer API
After=network.target

[Service]
WorkingDirectory=/srv/github-visualizer/backend
EnvironmentFile=/srv/github-visualizer/backend/.env
ExecStart=/srv/github-visualizer/backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8890
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

## nginx Draft

Use a separate API host if possible:

```nginx
server {
    server_name api.example.com;

    location / {
        proxy_pass http://127.0.0.1:8890;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

If reusing an existing host, mount it under `/github-api/` and set `VITE_API_BASE` accordingly.
