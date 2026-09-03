# Notices and data-source attribution

WorldOSView is derived from the MIT-licensed [OSIRIS](https://github.com/simplifaisoul/osiris) project.

Copyright (c) 2026 simplifaisoul. The complete MIT notice is retained in `LICENSE`.

WorldOSView branding and derivative modifications are separate from the upstream OSIRIS project. The project is not presented as an official OSIRIS service.

## Basemap

The default basemap is served by [OpenFreeMap](https://openfreemap.org/) and rendered by MapLibre. Required map attribution remains visible in the interface:

> OpenFreeMap © OpenMapTiles Data from OpenStreetMap

## Sanctions data

Sanctions lookups use the official public CSV exports from the U.S. Treasury Office of Foreign Assets Control Sanctions List Service. Results are informational and are not legal or compliance advice.

## External feeds

WorldOSView aggregates or links to third-party feeds. Each provider retains its own rights and terms. Before commercial distribution or public app-store submission, review the enabled CCTV, broadcast, routing, aviation, maritime, market, satellite, and threat-intelligence providers for the intended territory and usage volume.

The aviation route uses [OpenSky Network](https://opensky-network.org/) and may supplement or fall back to [adsb.fi](https://adsb.fi/). adsb.fi requires visible credit and limits its open-data feed to personal, non-commercial use. Replace or separately license that fallback before commercial distribution or a public app-store release.

Place autocomplete uses the [Photon](https://photon.komoot.io/) public demo by default. It is a best-effort shared service with no availability guarantee; caching and per-client limits are enabled, and sustained deployments should set `PHOTON_API_URL` to a self-hosted instance.
