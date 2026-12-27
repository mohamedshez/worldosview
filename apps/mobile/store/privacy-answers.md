# Privacy and content answers

Based on what version 1.0.0 sends. Check them again whenever the app gains an
SDK, an account, a new data source or a new permission. They must match
`/privacy` on the website and `ios.privacyManifests` in `app.json`.

## What leaves the device

| Data | Goes to | Why |
| --- | --- | --- |
| Typed place search | Our server, then Photon | Find the place |
| Coordinates of a place the user opened, rounded to 2 decimals | Our server, then Nominatim, Wikipedia and Wikidata | Region dossier |
| Map area in view | OpenFreeMap | Draw the map |
| Map area in view, only with the flood zones layer on | Copernicus Emergency Management Service (globalfloods.eu) | Draw the flood zones |
| IP address and device type of each request | Vercel (our host), OpenFreeMap and, with flood zones on, Copernicus | Unavoidable part of any request |

The device's position is never sent to our server. The map moves to it at a wide
zoom, so OpenFreeMap is asked for the surrounding area. Saved items, settings and
recent searches stay on the device.

## App Store: App Privacy

- Do you or your partners collect data? **Yes**
- **Search History**: used for App Functionality. Linked to the user: **No**.
  Used for tracking: **No**. Reason: search text is part of the request address,
  so it can stay in the host's logs and short-term cache.
- Nothing else is declared.
- Tracking (App Tracking Transparency): **No**.
- Export compliance: already answered in the app (`usesNonExemptEncryption` is
  `false`, because it uses only standard HTTPS).

## Google Play: Data safety

- Does the app collect or share any of the required data types? **Yes**
- Is all data encrypted in transit? **Yes**
- Can users ask for their data to be deleted? **No**: there are no accounts and
  records are not tied to a person.
- **App activity > In-app search history**: collected, not shared (the providers
  receive the search from our server to do the lookup the user asked for).
  Optional. Purpose: App functionality.
- Location: **not collected**.

## Google Play: App content

- Privacy policy: https://osint.shez.app/privacy
- Ads: **No**
- App access: everything is available without signing in
- Target audience: **18 and over**, or 13 and over if you want teenagers. Do not
  choose any group under 13: it brings the Families rules.
- News app: **No**
- Government app: **No**
- Financial features, health features: **None**
- Advertising ID: **not used**

## Age rating questionnaires (Apple and Google)

Answer **No / None** to violence, sexual content, language, drugs, gambling,
user-made content, messaging and purchases. Two to read with care:

- Unrestricted web access: **No**. Links open in the device's own browser.
- The place dossiers show short Wikipedia introductions, which can mention wars
  or disasters. If a question covers factual references to violence, answer
  "infrequent".
