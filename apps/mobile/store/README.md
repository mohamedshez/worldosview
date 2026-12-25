# Releasing WorldOSView to the stores

What is ready, what only you can do, and in which order.

| File | Use |
| --- | --- |
| [`listing.md`](listing.md) | Name, descriptions, keywords, links, review notes |
| [`privacy-answers.md`](privacy-answers.md) | Privacy labels, Data safety, age rating |
| `assets/feature-graphic.jpg` | Google Play feature graphic, 1024 × 500 |
| `assets/screenshots/` | iPhone 6.9-inch screenshots, ready to upload. iPad 13-inch ones (2064 x 2752) still have to be taken |
| `../assets/images/worldosview-icon.png` | Google Play icon, 512 × 512 |

## 1. Accounts

1. **Apple Developer Program**: <https://developer.apple.com/programs/enroll/>.
   A paid yearly membership. As an individual, your legal name is shown as the
   seller; a company name needs a company account and a D-U-N-S number.
2. **Google Play Console**: <https://play.google.com/console/signup>. A one-time
   fee and an identity check. **New personal accounts must first run a closed
   test with at least 12 testers for 14 days in a row** before they can publish,
   so start this one early.
3. **Expo**: <https://expo.dev/signup>, for the cloud builds.

Both stores ask for a contact email. Google shows it publicly, so consider an
address made for the app.

## 2. Before the first build

- The website with `/privacy` and `/support` must be live.
- From `apps/mobile`, connect the project to your Expo account. This writes a
  project ID into `app.json`; commit it.

```sh
npx eas-cli@latest login
npx eas-cli@latest init
```

## 3. Test on real devices

```sh
npx eas-cli@latest build --platform android --profile preview
```

Install the APK and check the map, feed, search, saved items, location and
offline mode. **Android has not been run on a device or emulator yet.**

## 4. Store builds

```sh
npx eas-cli@latest build --platform all --profile production
```

EAS creates the signing keys and raises the build numbers. Keep the Expo account
safe: it holds the Android upload key.

## 5. App Store

1. In App Store Connect, create an app with bundle ID `app.shez.worldosview`.
   If the name is taken, choose another store name; the app itself can keep its own.
2. Send the build: `npx eas-cli@latest submit --platform ios --profile production`
3. Try it through TestFlight.
4. Fill in the listing, privacy answers, age rating and screenshots, then submit
   for review.

## 6. Google Play

1. Create the app `WorldOSView`, free, not a game. The package
   `app.shez.worldosview` can never be changed after the first upload.
2. Complete App content and Data safety from `privacy-answers.md`.
3. Upload the first `.aab` by hand to **Testing > Closed testing** and invite at
   least 12 testers. Later builds can use `eas submit`.
4. Take 2 to 8 phone screenshots on Android; do not use the iPhone ones.
5. After 14 days, apply for production access, then release.

## Things to keep in mind

- `NOTICE.md` at the root lists provider terms. This app uses none of the
  aviation, CCTV or maritime feeds. Adding aviation data means replacing
  adsb.fi, which is for non-commercial use only.
- Place search and dossiers use the free public Photon and Nominatim servers.
  They limit heavy use. If the app becomes popular, host Photon yourself
  (`PHOTON_API_URL`).
