# GitHub Visualizer

Visual builder identity cards from GitHub contribution data.

This repo is intentionally split for the planned deployment:

- `web/`: Vite + React frontend, deployable on Vercel.
- `backend/`: FastAPI service, deployable on a private server.

The first version uses deterministic mock GitHub data. The backend API shape is already designed so the data adapter can later be swapped to GitHub GraphQL without changing the frontend.

## Local Development

Backend:

```bash
cd backend
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8890
```

Frontend:

```bash
cd web
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```

Local dev uses Vite's `/api` proxy by default. Set `web/.env.local` only when the backend is not reached through the proxy:

```bash
VITE_API_BASE=http://127.0.0.1:8890
```

## Vercel Frontend

Import the GitHub repository into Vercel with `web/` as the root directory. Use `npm ci`, `npm run build`, and `dist`; set `VITE_API_BASE` to the public backend API origin.

## MVP Scope

- Input a GitHub username.
- Generate a builder profile from normalized contribution data.
- Render a shareable builder mech card experience.
- Record render events for a lightweight leaderboard.
- Keep token-protected GitHub calls on the backend only.
