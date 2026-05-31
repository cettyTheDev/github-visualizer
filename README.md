# GitHub Visualizer

GitHub Visualizer turns public GitHub contribution data into a shareable 3D builder profile card. It combines a FastAPI backend, a Vite/React frontend, and a Three.js scene to render a lightweight identity card for developers and open-source maintainers.

The project is designed as an open-source maintainer workflow demo: the backend normalizes contribution signals, the frontend renders a visual card, and the deployment docs keep token-protected GitHub API calls on the server.

## Repository Layout

- `web/`: Vite, React, Three.js, and React Three Fiber frontend.
- `backend/`: FastAPI API service, profile scoring, GitHub GraphQL adapter, and SQLite render leaderboard.
- `docs/`: deployment notes, product notes, and asset references.
- `.github/`: issue templates, pull request template, and CI workflow.

## Features

- Input a GitHub username and render a builder profile.
- Generate a score and rank from contribution activity, repositories, stars, followers, and streaks.
- Use deterministic mock data for local demos or GitHub GraphQL data in production.
- Record render events for a lightweight leaderboard.
- Keep `GITHUB_TOKEN` on the backend only.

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
npm ci
npm run dev -- --host 0.0.0.0 --port 5173
```

Local dev uses Vite's `/api` proxy by default. Set `web/.env.local` only when the backend is not reached through the proxy:

```bash
VITE_API_BASE=http://127.0.0.1:8890
```

## GitHub Data Mode

The default backend mode is deterministic mock data:

```bash
DATA_SOURCE=mock
```

To use real GitHub data, create `backend/.env` from `backend/.env.example` and set:

```bash
DATA_SOURCE=github
GITHUB_TOKEN=<server-side-github-token>
```

The frontend must never receive `GITHUB_TOKEN`.

## Tests and CI

Backend:

```bash
cd backend
PYTHONPATH=. python3 -m unittest discover -s tests
```

Frontend:

```bash
cd web
npm run lint
npm run build
```

GitHub Actions runs backend tests plus frontend type-check and build on pull requests and pushes to `main`.

## Deployment

Deploy `web/` to Vercel with:

```text
Root Directory: web
Install Command: npm ci
Build Command: npm run build
Output Directory: dist
```

Run the backend on a private server behind nginx or another reverse proxy. See [docs/deployment.md](docs/deployment.md) for the systemd and nginx outline.

## Contributing

Contributions are welcome for scoring logic, GitHub data quality, accessibility, visual polish, deployment docs, CI hardening, and tests. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening larger changes.

Good first maintenance tasks include:

- Add regression tests for scoring edge cases.
- Improve GitHub GraphQL error handling.
- Add accessible fallbacks for the 3D scene.
- Extend deployment documentation.
- Add screenshots or preview assets to the README.

## Security

Report suspected vulnerabilities privately. Do not open public issues for token exposure or backend authorization problems. See [SECURITY.md](SECURITY.md).

## License

MIT
