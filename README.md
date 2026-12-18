# AI Radar

AI Radar is a dark, reading-first knowledge dashboard for daily AI trend briefs. It turns ranked signals, model momentum, research, GitHub projects, and long-form media into a calm morning scan.

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The dashboard shows the latest local snapshot or an empty feed until one is available. To collect a local snapshot from the project root:

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
PYTHONPATH=backend .venv/bin/python -m app.export_trends data/trends.json
```

## Architecture

- `app/page.tsx` and `app/dashboard.tsx` — snapshot loading and the interactive dashboard.
- `lib/types.ts` — shared domain types for trends, models, papers, repositories, and media.
- `lib/seed-data.ts` — safe, local seed content based on the September 2026 daily AI briefs.
- `lib/services.ts` — typed `TrendService` interface, mock implementation, and API client boundary.
- `backend/app/` — FastAPI ingestion API, public-source adapters, SQLite persistence, hotness ranking, and daily scheduler.
- `.github/workflows/deploy-pages.yml` — static GitHub Pages deployment for the frontend.
- `app/globals.css` — dark/night visual system and responsive layout, using Tailwind CSS v4 plus a small set of named component styles for the dense dashboard surfaces.

The visual language is inspired by current shadcn-style dashboard patterns: dark inset navigation, compact command/search header, KPI cards, ranked feed, and modular panels. The layout is intentionally typography-led for reading rather than a chart-heavy admin console.

## Planned backend integration

The intended production path is a Python/FastAPI service behind `NEXT_PUBLIC_API_BASE_URL`:

1. Scheduled ingestion gathers official lab blogs, Hugging Face trending models, GitHub repositories, arXiv papers, podcasts, and videos.
2. PostgreSQL stores normalized metadata, source history, deduplication keys, and user bookmarks.
3. Qdrant stores embeddings for semantic search, related-topic discovery, and “what changed?” retrieval.
4. Redis handles ingestion locks, cached ranking results, and short-lived feed responses.
5. A ranking pipeline scores recency, source quality, velocity, novelty, and user topic affinity while suppressing repeated stories unless there is a material update.

Store provider credentials in macOS Keychain for local use or a hosting provider's runtime secret manager for a hosted backend. Use `NEXT_PUBLIC_*` only for browser-safe settings. Git ignores local `.env` files and the generated snapshot.

## Run the FastAPI service locally

```bash
AI_RADAR_INGESTION_TOKEN="$(security find-generic-password -a "$USER" -s ai-radar.local-ingestion-token -w)" \
  PYTHONPATH=backend .venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The macOS command loads the local ingestion token from Keychain. The token protects `POST /api/ingestion/run` and belongs in the `X-Ingestion-Token` header when triggering that route. The API also exposes `/health`, `/api/trends`, and `/api/ingestion/status`. Set `AI_RADAR_INGESTION_ON_STARTUP=true` for an immediate run during local testing. To connect the local dashboard to FastAPI, set `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api` in `.env.local`.

The ranking score is intentionally transparent: 25% freshness, 25% momentum, 20% novelty, 15% source quality, 10% cross-source corroboration, and 5% user affinity, minus a repeat penalty. Exact URL/title duplicates are removed before ranking, and engagement is used as a tie-breaker for model and repository momentum.

## Deploy the frontend to GitHub Pages

The repository includes a GitHub Actions workflow. Enable GitHub Pages in repository Settings → Pages with “GitHub Actions” as the source, then push to `main`. The workflow builds a static export and publishes it at:

`https://shijingli0206.github.io/daily-ai-news/`

The workflow collects public news, Hugging Face, and GitHub results at 7:17 a.m. Auckland time each day, on pushes to `main`, and when run manually from the Actions tab. The news feed shows the past seven days of publisher announcements, newest first, with original links and publication dates in UTC. The dashboard highlights the latest available announcement from [Anthropic](https://www.anthropic.com/news/announcements), [Meta](https://about.fb.com/news/tag/ai/feed/), [xAI](https://grok.com/news), and [DeepSeek](https://api-docs.deepseek.com/).

Grok supplies dates on its individual announcements. DeepSeek supplies dates in its API Docs news index alongside links to the original releases. Items without publication dates are skipped. The dashboard also displays arXiv preprints, models selected by download count, and recently created GitHub repositories. If collection produces zero usable items, the build fails and Pages keeps serving the previous deployment. The workflow requires no provider API credentials.

## Verification

```bash
npm run lint
npm run typecheck
npm run build
PYTHONPATH=backend pytest -q backend/tests
```
