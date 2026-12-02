# Personal Cloud Storage System

A self-hosted, Google-Drive-style file manager that runs as **a single Docker
image on one server**. No cloud account required.

## Features

- Email/password accounts with JWT sessions
- File uploads, folder hierarchy (create / move / rename / delete)
- Sharing to specific users with permission (read / download / edit) + expiry
- Public links with optional password and expiry, plus a no-login download page
- Bulk ZIP download of selected files/folders (async, in-process worker)
- Name search across the whole drive (folders and files)
- Grid/list views, item menus and a selection bar (no right-click needed),
  drag/drop move, drag/drop or picker upload, progress + cancel
- Light and dark themes, a phone layout, and WCAG 2.2 AA contrast and focus

## Stack

- **Frontend:** React + TypeScript + MUI (served by the backend in production)
- **Backend:** FastAPI (Python 3.14), one router per domain
- **Database:** PostgreSQL (SQLite for local dev/tests) via SQLAlchemy
- **Storage:** local filesystem, accessed through short-lived signed URLs
- **Packaging:** one Docker image; all state on a mounted volume

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how this maps from the
original AWS serverless design.

## Quick start (Docker)

```bash
git clone https://github.com/nasko05/cloud-storage-system.git
cd cloud-storage-system

{
  echo "DRIVE_SECRET_KEY=$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')"
  echo "DRIVE_PG_PASSWORD=$(python3 -c 'import secrets; print(secrets.token_urlsafe(16))')"
} > .env

docker compose up -d --build
```

Open <http://localhost:8000>, register, and start uploading. The app and its
PostgreSQL database run as two containers; data persists in the `db_data` and
`blob_data` volumes across rebuilds. Full server setup, HTTPS, backups and
migration: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**. For a provider-specific
walkthrough with antivirus and an auto-deploy pipeline, see
**[docs/DEPLOYMENT_CONTABO.md](docs/DEPLOYMENT_CONTABO.md)**.

## AI assistant

The drive ships an optional in-app **AI organizer** ("Organize with AI" in the
top bar). Describe how you'd like things tidied — "sort everything into
folders by type", "group my 2026 tax documents" — and it proposes a plan of new
folders, moves, and renames that you **approve before anything changes**.

Two things are deliberate:

- **You approve every change.** The assistant reads and searches on its own, but
  any folder it creates, or file it moves or renames, is shown to you as a
  proposal first. An approved plan is applied in one transaction through the same
  validated operations the UI uses — so an invalid step rolls the whole plan back
  and nothing is ever half-applied. Deleting is intentionally not available to
  the assistant; it only creates folders, moves, and renames.
- **Privacy.** To group files well the assistant can read their contents (text,
  PDF, and Word documents). When it does, that text is sent to your configured
  model provider (OpenRouter). If that trade-off isn't for you, leave the key
  unset — the assistant stays hidden and nothing leaves the server.

It runs as a server-side tool-using agent against an
[OpenRouter](https://openrouter.ai)-compatible chat model. Enable it by setting a
key and restarting:

```bash
DRIVE_OPENROUTER_API_KEY=sk-or-... docker compose up -d
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `DRIVE_OPENROUTER_API_KEY` | _(unset → assistant off)_ | OpenRouter API key. |
| `DRIVE_AGENT_MODEL` | `qwen/qwen3.6-27b` | Any tool-calling model id on OpenRouter. |
| `DRIVE_OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | Point at any OpenAI-compatible endpoint. |
| `DRIVE_AGENT_MAX_STEPS` | `8` | Max tool rounds the agent runs per message. |

## Local development

Backend (SQLite, auto-reload):

```bash
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
DRIVE_SECRET_KEY=dev DRIVE_SERVE_FRONTEND=false uvicorn app.main:app --reload
```

Frontend (against the backend above):

```bash
cd frontend
cp .env.example .env        # VITE_API_ENDPOINT=http://localhost:8000
npm install
npm run dev                 # http://localhost:3000 (Vite)
```

## Tests

```bash
cd backend && python -m pytest tests/ -q      # backend API/contract tests
cd frontend && npm run build                   # frontend type-check (tsc) + Vite build
```

## Repository layout

```text
cloud-storage-system/
├── Dockerfile              # slim app-only image
├── docker-compose.yml      # app + PostgreSQL, each with a persistent volume
├── backend/                # FastAPI application + tests
│   └── app/                # config, models, routers, services, cli, ...
├── frontend/               # React + TypeScript UI
└── docs/                   # ARCHITECTURE.md, DEPLOYMENT.md
```

## License

MIT
