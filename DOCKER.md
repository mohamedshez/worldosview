# Self-hosting WorldOSView with Docker

WorldOSView ships as a Next.js standalone build plus an optional entity-graph
service. The supplied Compose file builds both from this repository so the UI,
API routes, and intelligence service stay on the same revision.

## Quick start

```bash
git clone https://github.com/mohamedshez/worldosview.git
cd worldosview
cp .env.example .env
docker compose up -d --build
```

Open `http://localhost:3000`. Most public feeds work without API keys. Leave an
optional integration blank if you do not use it; the corresponding endpoint
returns a clear unavailable response instead of blocking the rest of the app.

## Services

- `osiris`: the WorldOSView web app and Next.js API routes on container port
  `3000`. `OSIRIS_PORT` changes only the published host port and is retained for
  compatibility with the upstream project.
- `osiris-intel`: the bundled, internal-only entity-graph service on container
  port `4000`. Compose sets `INTEL_URL=http://osiris-intel:4000` automatically.
- `osiris-cache`: an optional Nginx cache/reverse proxy on port `8080`.

The internal service names deliberately remain stable so existing self-hosted
Compose upgrades do not lose their containers or configuration.

## Configuration

Copy `.env.example` to `.env`, then set only the integrations you need. The
important variables are:

| Variable | Purpose |
| --- | --- |
| `OSIRIS_PORT` | Host port for the web UI; default `3000`. |
| `SCANNER_URL` | Optional separate RECON scanner endpoint. |
| `SCANNER_KEY` | Shared secret for the RECON scanner. |
| `INTEL_URL` | Optional externally hosted entity-graph service; Compose supplies its own value. |
| `CLOUDFLARE_API_TOKEN` | Enables Cloudflare Radar layers. |
| `ETHERSCAN_API_KEY` | Adds richer Ethereum transaction data. |
| `HELIUS_API_KEY` | Adds parsed Solana transfers. |

Never commit `.env`. Provider keys and scanner secrets belong on the server,
not in browser-exposed `NEXT_PUBLIC_*` variables.

## Operations

```bash
docker compose ps
docker compose logs -f osiris
docker compose pull
docker compose up -d --build
docker compose down
```

Persistent Nginx cache data lives in the named `nginx-cache` volume. A normal
`docker compose down` preserves it; add `--volumes` only when you intentionally
want to delete that cache.

## Health checks

```bash
curl -f http://localhost:3000/api/health
docker compose exec osiris-intel wget -qO- http://localhost:4000/health
```

For public hosting, terminate TLS at your reverse proxy and keep the
intelligence service private unless you add authentication and rate limiting at
the edge. The default Content Security Policy, request validation, and
allow-lists are a baseline, not a replacement for perimeter controls.

## Vercel note

The Next.js application can run on Vercel. The sibling `osiris-intel` container
does not deploy with it automatically; configure an HTTPS `INTEL_URL` to an
independently hosted instance or leave entity expansion disabled. All other
keyless Next.js API routes remain available according to their upstream source
health and rate limits.

WorldOSView is derived from the MIT-licensed OSIRIS project. See `LICENSE` and
`NOTICE.md` for attribution.
