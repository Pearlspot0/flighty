# Flighty

**Flighty** is a dark-cockpit flight tracking, EFB/PFD aviation telemetry, ACARS/CPDLC messaging, and aviation weather app built with React, TypeScript, Vite, Tailwind CSS, MapLibre GL JS, Recharts, Zustand, TanStack Query, and a native Swift iOS `WKWebView` wrapper engineered specifically for **SideStore** and **LiveContainer**.

It runs **out-of-the-box** with a built-in global live flight simulator (70+ realistic great-circle tracks, historical flight trails, replay scrubber, synchronized ACARS/CPDLC messages, and fallback weather) and uses a **pluggable adapter architecture** (`src/services/providers/`) to swap in OpenSky Network, Flightradar24, Airframes.io, NOAA AviationWeather.gov, or a local `readsb`/`dump1090` ADS-B receiver without changing the UI.

---

## Sideloading on iPhone / iPad via SideStore & LiveContainer

Flighty's native iOS wrapper (`ios/`) is intentionally built as a **single arm64 Swift binary with zero embedded third-party frameworks and zero restricted entitlements** — avoiding nested dylib signing errors inside LiveContainer and free Apple ID App ID limits.

Inside the iOS app, [`LocalAssetServer.swift`](ios/Flighty/Sources/LocalAssetServer.swift) starts an embedded `127.0.0.1` loopback server via Apple's `Network.framework` so ES modules, MapLibre GL v6 Web Workers, WebGL, NOAA weather feeds, and LAN `readsb`/`dump1090` endpoints work cleanly inside `WKWebView` without CORS errors.

### Option 1 — Build `Flighty.ipa` Automatically with GitHub Actions (No Mac Needed)

1. Push this repository to GitHub (public or private).
2. Open the **Actions** tab → **Build Flighty iOS IPA (SideStore & LiveContainer)** → click **Run workflow** (or push a tag like `v1.0.0` to also publish a GitHub Release).
3. Download the generated **`Flighty-iOS-IPA`** artifact and unzip **`Flighty.ipa`** on your iPhone (or AirDrop / iCloud Drive it to Files).

### Option 2 — Build `Flighty.ipa` Locally on macOS (Xcode 15+)

```bash
npm install
chmod +x scripts/build-ipa.sh
./scripts/build-ipa.sh
# Outputs: build/Flighty.ipa
```

### Installing `Flighty.ipa` into LiveContainer (via SideStore)

1. Ensure **SideStore** (`0.6.0+`) and **LiveContainer** (standalone or `LiveContainer+SideStore`) are installed and refreshed on your iPhone/iPad (iOS/iPadOS 15+).
2. Open **LiveContainer** on your device.
3. Tap the **`+`** button in the top-right corner → **Import IPA** → select **`Flighty.ipa`** from the Files app.
4. *(Optional)* To install directly with SideStore instead of LiveContainer: open **SideStore** → **My Apps** → **`+`** → select **`Flighty.ipa`**.
5. Tap **Flighty** in LiveContainer to launch!
   - If you use **LiveContainer without JIT**, LiveContainer automatically signs Flighty's single binary with your SideStore certificate (no nested frameworks to fail signing).
   - For OTA updates in SideStore, replace `<OWNER>/<REPO>` in `sidestore-source.json` and add the raw JSON URL as a source in SideStore.

---

## Running the Web App Locally

**Prerequisites:** Node.js 20+ and npm 10+

```bash
cd flighty
npm install
cp .env.example .env.local   # Optional: add API keys or local readsb URL
npm run dev
```

To build the production bundle and sync assets into `ios/Flighty/web/`:

```bash
npm run ios:sync
```

---

## Connecting a Local `readsb` / `dump1090` / `tar1090` ADS-B Receiver

Flighty consumes `aircraft.json` from any LAN RTL-SDR receiver (`readsb`, `dump1090-fa`, `tar1090`) or public `adsb.lol` endpoint:

- **On iPhone / iPad (LiveContainer / SideStore)**:
  1. Connect your iPhone to the same Wi-Fi network as your Raspberry Pi ADS-B receiver.
  2. Tap the **Provider Pill** in the top-right bar → select **Local readsb / dump1090 / ADSB.lol**.
  3. Enter `http://<receiver-ip>:8080/data/aircraft.json` (e.g., `http://192.168.1.50:8080/data/aircraft.json`) and allow Local Network access when iOS prompts. Flighty's embedded Swift proxy fetches it natively without CORS issues.
- **On Desktop (`.env.local`)**:
  ```env
  LOCAL_READSB_URL=http://192.168.1.50:8080/data/aircraft.json
  VITE_DEFAULT_POLL_INTERVAL_MS=2000
  ```

---

## Optional API Keys (`.env.local` or In-App Settings)

| Variable | Provider | Notes |
| --- | --- | --- |
| `OPENSKY_USER` / `OPENSKY_PASS` | OpenSky Network | Optional; anonymous free tier also works via `/api/opensky`. Use `10s–15s` poll interval. |
| `FR24_API_KEY` | Flightradar24 API | Commercial bearer token (`VITE_FR24_API_URL` overrides endpoint). |
| `AIRFRAMES_API_KEY` | Airframes.io | Live VHF ACARS, VDL2, SATCOM, and HFDL datalink frames. |
| `LOCAL_READSB_URL` | Local ADS-B Feeder | `http://<host>:8080/data/aircraft.json` or `adsb.lol` endpoint. |
| `VITE_DEFAULT_POLL_INTERVAL_MS` | Polling Rate | Default `2500` ms; tunable live in Settings. |

---

## Keyboard Shortcuts (Desktop / iPad Hardware Keyboard)

| Shortcut | Action |
| --- | --- |
| `Cmd / Ctrl + K` | Global Command Palette (search flights, tails, airports, actions) |
| `M` / `D` / `A` / `B` | Switch between **Live Map**, **FlightDeck**, **ACARS Feed**, and **Fleet DB** |
| `F` / `L` | Toggle **Traffic Filters** or **Weather & Map Layers** sidebar |
| `3` | Toggle **3D Chase / Follow Camera** on selected aircraft |
| `?` | Show Keyboard Shortcuts dialog |
| `Esc` | Close active modal, weather popup, or Flight Replay bar |
