# WorldOSView

WorldOSView is a fast, map-first open-source intelligence workspace for live aviation, maritime, weather, seismic, infrastructure, news, and cyber-risk signals. Its dark glass HUD keeps the interaction model of the OSIRIS project while adding a distinct identity, privacy-safe defaults, an installable PWA shell, and a phone-friendly five-action navigation bar.

## Current delivery

- Responsive Next.js 16 web application
- Installable PWA with a branded offline screen
- MapLibre globe/map powered by OpenFreeMap with visible attribution
- Dozens of server-side API routes for public data aggregation and optional integrations
- OSINT, market, route, alert, layer, search, drawing, camera, and live-feed panels
- No hidden visitor-IP telemetry
- Optional scanner and AI integrations remain disabled unless configured

## Run locally

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/mohamedshez/worldosview.git
cd worldosview
npm ci
copy .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

The core public feeds work without keys. Add only the integrations you intend to use to `.env.local`; never commit that file.

## Quality checks

```bash
npm test
npm run typecheck
npm run build
npm audit
```

The deterministic release gates are tests, type checking, the production build, and dependency audit. The inherited repo-wide strict ESLint backlog is still being refactored and is not presented as a passing release gate. The `test:live` command contacts external providers and is intentionally separate from deterministic CI.

## Deployment

The web application is prepared for the dedicated Vercel project at `https://osint.shez.app`. Set `NEXT_PUBLIC_SITE_URL=https://osint.shez.app` in Vercel for production, preview, and development so metadata, links, sitemap entries, and sharing remain canonical. Optional long-running scanner, ASTRA, ontology, and live AIS ship-stream services need a persistent Node/Docker runtime and are not silently enabled by the web deployment. A serverless Vercel preview still serves the maritime ports and chokepoints, but it must not be treated as a reliable live-vessel receiver.

## Mobile strategy

The responsive PWA remains available on phone, tablet, and desktop. A separate Expo native client now lives in [`apps/mobile`](apps/mobile) for Android, iPhone, and iPad, with the same public API and its own mobile navigation, offline cache, saved intelligence, search, region dossiers, and MapLibre map experience. See the [mobile README](apps/mobile/README.md) for development-client setup, automated checks, credential-free test artifacts, and the credentials still required for store-signed releases. Active network scanning remains ownership-gated or omitted from public store builds. The default adsb.fi fallback is limited to personal, non-commercial use and must be replaced or licensed before a commercial or public-store release.

## Responsible use

Use WorldOSView only with lawful public data and on infrastructure you own or are explicitly authorized to assess. Do not use it for unauthorized access, harassment, stalking, or invasive profiling. See [SECURITY.md](SECURITY.md).

## Attribution and license

WorldOSView is derived from simplifaisoul. The upstream MIT copyright and permission notice is preserved in [LICENSE](LICENSE). Additional source and service notices are in [NOTICE.md](NOTICE.md).
