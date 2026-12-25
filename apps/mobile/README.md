# WorldOSView Mobile

WorldOSView Mobile is the Android, iPhone, and iPad companion to the web app at
<https://osint.shez.app>. It is an Expo SDK 58 app kept in the same repository
as the web platform while retaining its own native release configuration and
store identity.

## Local setup

Requirements:

- Node.js 22.13 or newer
- npm
- a WorldOSView development build on a device, or Android Studio for an Android
  emulator
- macOS with Xcode only if you want to compile iOS locally

From `apps/mobile`:

```powershell
npm ci
Copy-Item .env.example .env.local
npm start
```

MapLibre is a native module, so WorldOSView cannot run inside Expo Go. Create
the development client first, install it on the target device or simulator, and
then use `npm start` to connect it to Metro:

```powershell
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform ios --profile development
```

The development profile produces an Android APK and an iOS Simulator build.
Windows can run Android locally. iOS local compilation requires macOS, but
Windows users can create the iOS development build with EAS Build in Expo's
cloud. `npm run android` generates, builds, and installs a local Android
development app; `npm run ios` does the same on macOS. After a compatible
development client is installed, use `npm start`, `npm run start:android`, or
`npm run start:ios` to connect it to Metro.

Useful checks:

```powershell
npm run typecheck
npm run lint
npm run doctor
npm run validate:config
```

## API configuration and secrets

The default public API base is:

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://osint.shez.app
```

The value is also set explicitly in every EAS build profile. All
`EXPO_PUBLIC_*` values are embedded in the shipped application and can be read
by an end user. Never put tokens, private API keys, signing credentials, or
service-account JSON in an `EXPO_PUBLIC_*` variable. Store build-only secrets
as EAS environment variables with an appropriate visibility level.

## EAS profiles

`eas.json` defines:

- `development`: MapLibre-capable development client, as an internal Android
  APK and an iOS Simulator build
- `preview`: installable Android APK and signed iOS device build for testers
- `production`: Android App Bundle (AAB) and iOS store build, with remote build
  numbers incremented automatically

Initialize the Expo project once, then build from Windows, macOS, or Linux:

```powershell
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile preview
npx eas-cli@latest build --platform all --profile production
```

An iOS Simulator build can only be installed on a Mac. The `preview` iOS build
targets registered physical devices and therefore uses `simulator: false`.

## Credential-free GitHub test builds

The repository also has a manual **Build native test artifacts** GitHub Actions
workflow. Open the repository's **Actions** tab, select that workflow, choose
**Run workflow**, and select `all`, `android`, or `ios`. It is intentionally
`workflow_dispatch`-only, so it consumes no runner minutes until someone starts
it explicitly. It does not log in to Expo and does not require EAS credentials.

Each run generates fresh native projects with Expo Prebuild and uploads:

- `worldosview-android-development-*`: an installable development APK that
  connects to Metro for interactive development
- `worldosview-android-release-test-*`: a standalone, installable release-mode
  APK signed with the generated debug key for testing only
- `worldosview-ios-simulator-*`: a ZIP containing the unsigned Release `.app`
  for an iOS Simulator on a Mac

These are test artifacts, not store submissions. The Android release-test APK
is not a Play-signed production AAB. The iOS archive is not a signed IPA, cannot
be installed on an iPhone or iPad, and cannot be sent to TestFlight or the App
Store. Physical-device and App Store iOS builds still require Apple credentials
and a signed EAS or Xcode build. The generated `android` and `ios` directories
exist only on the runner and remain uncommitted.

## Store credentials

EAS can generate and securely manage signing material, or you can supply your
own with `npx eas-cli@latest credentials`.

For Google Play you need:

- a Google Play Console developer account
- the `app.shez.worldosview` application created in Play Console
- an Android upload keystore (EAS can create it)
- for automated submission, a Google Play service-account JSON key kept out of
  Git and uploaded to EAS as a secret file

Google Play normally requires the first production release to be uploaded
manually before API-based submissions are accepted.

For Apple distribution you need:

- active Apple Developer Program membership
- an App Store Connect app using bundle ID `app.shez.worldosview`
- an Apple Distribution certificate and provisioning profile (EAS can manage
  both)
- an Apple ID with two-factor authentication for interactive setup, or an App
  Store Connect API key (`.p8`, key ID, and issuer ID) for CI submission

Never commit keystores, `.p8` files, service-account JSON, provisioning profiles,
or passwords.

## Permissions, privacy, and source limitations

The native config requests coarse or precise location only while WorldOSView is
open. It does not declare background location, motion tracking, or Android
location foreground-service permissions. Users can deny location and still use
features that do not depend on their position.

WorldOSView surfaces open-source and third-party information. Such information
can be incomplete, delayed, inaccurate, rate-limited, or subject to provider
terms and attribution requirements. It must not be treated as emergency,
safety-critical, legal, or identification-grade evidence. Use it lawfully; do
not use the app for stalking, harassment, unauthorized access, or decisions
that require verified primary evidence.

The steps, listing text and privacy answers for both stores are in
[`store/`](store/README.md). The privacy policy is at
<https://osint.shez.app/privacy>. Before each release, check the policy, the
Apple privacy labels, the Google Play Data safety form, the permissions and the
provider terms against the exact build.
