# Flighty

**Flighty** is a dark-cockpit flight tracking, EFB/PFD aviation telemetry, ACARS/CPDLC messaging, and aviation weather app engineered specifically to run as a guest `.ipa` inside **LiveContainer** on iPhone and iPad (without installing apps onto normal SideStore app slots).

It runs **out-of-the-box** with a built-in global live flight simulator (70+ realistic great-circle tracks, historical trails, replay scrubber, synchronized ACARS/CPDLC messages, and fallback weather) and uses a **pluggable adapter architecture** (`src/services/providers/`) to swap in OpenSky Network, Flightradar24, Airframes.io, NOAA AviationWeather.gov, or a local `readsb`/`dump1090` ADS-B receiver.

---

## LiveContainer Architecture Highlights

Flighty's native Swift iOS host (`ios/Flighty/`) is built specifically around LiveContainer's guest-app loader (`dlopen` + on-device JIT-less signing):

- **Single arm64 Swift binary, zero embedded third-party frameworks**: Prevents nested `.framework`/`.dylib` code-signing failures inside LiveContainer.
- **Full `UIScene` / `SceneDelegate` lifecycle** (`UIApplicationSupportsMultipleScenes = true`): Supports LiveContainer **Fullscreen**, LiveContainer **Multitasking** (resizable floating windows), and mandatory iOS 27 scene adoption.
- **LiveContainer-safe bundle loading**: Resolves `Flighty.app/web` via `Bundle(for: AppDelegate.self)` with `Bundle.main` fallback so assets always load inside LiveContainer's guest container.
- **Ephemeral `127.0.0.1` loopback server (`LocalAssetServer.swift`)**: Uses Apple's `Network.framework` (`NWListener` on port `0`) so ES modules, MapLibre GL v6 Web Workers, and multiple concurrent LiveContainer instances never hit port collisions or WKWebView CORS errors.
- **Built-in CORS-free Aviation & LAN Proxy**: Proxies NOAA AviationWeather.gov (`/api/awc/`), RainViewer (`/api/rainviewer/`), OpenSky (`/api/opensky/`), and local LAN `readsb`/`dump1090` feeders (`/api/proxy?target=...`) natively via `URLSession`.

---

## Installing Flighty in LiveContainer (No Normal SideStore App Slot Used)

### Method 1 — Direct IPA Import (Fastest)
1. On your iPhone/iPad, open the latest GitHub Release:
   `https://github.com/Pearlspot0/flighty/releases/latest`
2. Tap **`Flighty.ipa`** to download it to the Files app.
3. Open **LiveContainer** → tap **`+`** (top-right) → **Import IPA** → choose **`Flighty.ipa`**.
4. Tap **Flighty** in LiveContainer to launch (long-press → **Multitask** if you want floating window mode).

### Method 2 — Add Directly to LiveContainer Sources (1-Tap Updates)
1. Open **LiveContainer** → **Sources** → tap **`+`**.
2. Paste this source URL:
   ```text
   https://raw.githubusercontent.com/Pearlspot0/flighty/main/livecontainer-source.json
   ```
3. Tap **Flighty** → **Install** (installs directly inside LiveContainer).

> **Tip for LiveContainer JIT-less mode:** Make sure you have imported your certificate in **LiveContainer → Settings → Import Certificate from SideStore** (or run with JIT via StikDebug). Because Flighty ships as a single unsigned binary with zero entitlements and zero nested frameworks, LiveContainer signs and launches it directly out of the box.

---

## Connecting a Local `readsb` / `dump1090` / `tar1090` Receiver on iPhone

1. Connect your iPhone/iPad to the same Wi-Fi as your Raspberry Pi ADS-B receiver.
2. Tap the **Provider Pill** in the top-right bar → select **Local readsb / dump1090 / ADSB.lol**.
3. Enter `http://<receiver-ip>:8080/data/aircraft.json` (or an `adsb.lol` endpoint) and allow Local Network access when iOS prompts.

---

## Building Locally (Web Dev or macOS IPA)

```bash
npm install
npm run dev              # Local web development server
npm run ios:sync         # Build Vite dist/ and sync into ios/Flighty/web/
./scripts/build-ipa.sh   # macOS (Xcode 15+) local unsigned arm64 Flighty.ipa build
```

Optional API keys can be configured in-app via the **Provider Pill** or in `.env.local` (see `.env.example` for `FR24_API_KEY`, `OPENSKY_USER`, `OPENSKY_PASS`, `AIRFRAMES_API_KEY`, and `LOCAL_READSB_URL`).
