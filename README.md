# Kavach-X

Kavach-X is a Firebase-backed soldier health and equipment monitoring prototype. It provides a live dashboard, alerts, personnel and equipment administration, and an experimental historical Random Forest forecast. It is **not** a certified medical device, command-and-control system, or production-ready military deployment.

## Features

- Live sensor dashboard with device status, vital signs, panic alerts, maps, and soldier profiles.
- Health-alert and individual soldier detail pages.
- Analytics views for health, alerts, equipment, and units.
- Health forecasts from a backend Random Forest service, with explicit status when data is insufficient.
- Admin-only management for soldiers, equipment, thresholds, panic logs, live feed, map, and export.
- Firebase Authentication role checks and Realtime Database rules.
- A separately deployed HTTPS telemetry ingestion function that authenticates devices and validates incoming measurements.

## IDEX Open Challenge proposal

### Proposed solution

Soldiers operating in extreme and remote environments, especially high-altitude glacial regions, face harsh weather, limited communications, and delayed access to medical assistance. A fall, injury, or sudden health emergency may go unnoticed if the soldier cannot call for help.

KavachX proposes a vest-integrated wearable that continuously monitors heart rate, blood oxygen saturation (SpO₂), temperature, movement, and GPS location. A dedicated panic button lets the soldier raise an emergency alert independently of any machine-learning result. An ESP32-based wearable is intended to send readings over a long-range LoRa link to a receiving station, avoiding dependence on cellular or internet connectivity for the wearable-to-station link. The station is intended to analyze incoming readings and present health status, device connectivity, alerts, and the last available location to authorized personnel.

The longer-term goal is to build on the existing proof of concept with hardware optimization, wearable integration, model validation, and supervised field trials. The intended benefits are earlier identification of possible health risks, reduced emergency-response delays, better situational awareness, and improved safety and readiness in challenging environments.

This is the proposed field-system architecture, not a claim that the repository already contains or deploys the wearable hardware:

```text
Vest sensors + panic button + GPS
  └─ ESP32 wearable
       └─ SX1278 / RA-02 LoRa link (prototype target: 433 MHz)
            └─ ESP32 receiving station / gateway
                 ├─ Local monitoring and risk-assessment interface
                 └─ Optional Firebase synchronization
```

The current web application and backend paths documented below are the software proof of concept. This repository does not currently include ESP32 firmware, LoRa gateway firmware, hardware wiring diagrams, or field-trial results. Its Firebase HTTPS ingestion path is not itself a LoRa or offline receiver.

### Proposed technologies

| Technology | Intended role |
| --- | --- |
| ESP32 | Main controller for the wearable and, in the proposed receiver design, the gateway. |
| MAX30102 | Optical heart-rate and SpO₂ estimation. |
| DS18B20 | Temperature measurement for identifying abnormal changes. |
| MPU6050 | Acceleration and angular-velocity measurements for movement and position-related analysis. |
| SX1278 / RA-02 LoRa module | Long-range wearable-to-receiver communications; the prototype proposal specifies 433 MHz. |
| NEO-6M GPS | Latitude, longitude, and altitude for the soldier's last known position. |
| Panic button | Manual emergency trigger independent of the AI/ML prediction. |
| Python and scikit-learn Random Forest | Proposed sensor anomaly/emergency analysis. The proposal describes ten sensor input parameters; see the current implementation distinction under [Forecasting](#forecasting). |

### Proposed deliverables and repository status

| Deliverable | Intended contents | Current repository status |
| --- | --- | --- |
| Wearable prototype | Vest-mounted sensor unit, ESP32 firmware, GPS, panic button, LoRa transmitter, wiring diagram, and component list. | Hardware, firmware, wiring diagram, and component list are not included. |
| Receiver and monitoring dashboard | ESP32 gateway, local monitoring interface, optional Firebase synchronization, per-device status, alert history, last known location, and prototype risk assessment. | The web dashboard and Firebase-backed software are present; the LoRa receiver, ESP32 gateway, and offline local interface are not included. |
| Test and evaluation | Test procedures, anonymized results, model evaluation, known limitations, setup instructions, and operator guide. | Automated software tests and setup/limitations documentation are present. No anonymized field-trial results or validated operational model evaluation are included. |

## Application pages

| Path | Purpose | Access |
| --- | --- | --- |
| `/` | Soldier and sensor dashboard | Signed-in operator or admin |
| `/alerts` | Health alerts | Signed-in operator or admin |
| `/health-forecasts` | Published historical forecasts | Signed-in operator or admin |
| `/soldier/:id` | Soldier/device detail | Signed-in operator or admin |
| `/analytics` | Overview analytics | Signed-in operator or admin |
| `/analytics/health`, `/analytics/alerts` | Health and alert analytics | Signed-in operator or admin |
| `/analytics/equipment`, `/analytics/units` | Equipment and unit analytics | Signed-in operator or admin |
| `/settings` | User settings | Signed-in operator or admin |
| `/login`, `/admin/login` | Firebase sign-in | Public sign-in page |
| `/admin` | Admin dashboard | Admin claim required |
| `/admin/live`, `/admin/map`, `/admin/export` | Admin operational views | Admin claim required |
| `/admin/soldiers`, `/admin/soldiers/new` | View and add roster entries | Admin claim required |
| `/admin/equipment`, `/admin/settings`, `/admin/panic-logs` | Admin configuration and records | Admin claim required |

Successful sign-in returns to the main dashboard. Administrators can use the **Admin Panel** control in the dashboard header to open the admin area. The **Demo Login** button is rendered only in Vite development mode and uses the local `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` environment variables. No demo account credentials should be committed or used in production.

## Technology

- **Web app:** React, TypeScript, Vite, React Router, Zustand, Framer Motion, Recharts, Leaflet.
- **Identity and live data:** Firebase Authentication and Realtime Database.
- **Backend ingestion:** Firebase Cloud Functions for Firebase, TypeScript, Node.js 22.
- **Forecasting workers:** Python 3.12, Firebase Admin SDK, pandas, and scikit-learn.
- **Hosting:** Vercel can build and serve the static web app. Firebase Functions, database rules, and Python workers are deployed separately.

## Architecture and data flow

```text
Sensor device
  └─ HTTPS + per-device bearer token
       └─ ingestTelemetry (Firebase Function, us-central1)
            ├─ telemetry/{deviceId}/latest
            └─ telemetryEvents/{deviceId}/{sequence}

Dashboard ── authenticated Firebase reads ──> telemetry, roster, predictions
Historical Random Forest worker ──> predictions/{deviceId}/historicalLatest
```

### Realtime Database paths

| Path | Use |
| --- | --- |
| `telemetry/{deviceId}/latest` | Canonical latest reading written by the ingestion backend; read by signed-in operators and admins. |
| `telemetryEvents/{deviceId}/{sequence}` | Verified chronological event history; raw history is admin-readable and used by the forecasting worker. |
| `data/{deviceId}/Info/Latest` | Legacy compatibility source. The dashboard may display it when canonical data is absent, but marks it stale/unverified. Migrate devices to the gateway. |
| `admin/soldiers` | Personnel roster joined to telemetry by `deviceId`. Operators can read it; admins can manage it. |
| `admin/equipment`, `admin/settings/thresholds` | Admin-managed equipment and alert thresholds. |
| `predictions/{deviceId}/historicalLatest` | Latest per-device forecast published by the historical worker; readable by signed-in operators and admins. |

Database client rules deny root access and direct client telemetry writes. Admin SDK workloads bypass those client rules, so backend credentials must be protected and least-privileged. The legacy `src/services/soldierService.ts` history helper is not the dashboard's active telemetry source.

The dashboard joins a sensor to the existing `admin/soldiers` record with the same device ID; it does not infer personnel details from sensor data. The dashboard has a four-person target display and identifies unmatched devices as unassigned. Keep personnel records limited to operationally necessary fields; do not add contact details, home addresses, or other unnecessary personal data.

## Local development

### Requirements

- Node.js 24.12.0 as specified by `.nvmrc` (npm is included with Node).
- Python 3.12 for predictor development and tests.
- A non-production Firebase project with Realtime Database and email/password Authentication configured.
- Firebase CLI for emulator and deployment commands.

Firebase Functions use Node.js 22, independently of the web app's Node version.

### Configure and run

1. Copy `.env.example` to `.env.local` and fill in the `VITE_FIREBASE_*` values for your Firebase web app. The optional Google Maps API key enables Google Maps integrations; do not give it unrestricted API access.
2. Configure Firebase Authentication email/password sign-in. Provision accounts with `operator: true` or `admin: true` Firebase Auth custom claims using a trusted server-side process. The browser cannot grant roles; `admin: true` grants admin access.
3. Install dependencies and start Vite:

   ```sh
   npm ci
   npm run dev
   ```

   Vite serves the app at `http://localhost:3000`.
4. Optional development demo sign-in: create `.env.development.local` with `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` for a disposable Firebase test account that already has an operator or admin claim. These `VITE_*` values are exposed to the browser. Do not use production credentials or expose the development server to untrusted users.
5. To install Python dependencies for the predictor and Python tests:

   ```sh
   python -m venv .venv
   .venv/bin/python -m pip install -r requirements.txt
   ```

All `.env*` files other than `.env.example` are gitignored. Do not place service-account credentials, raw device tokens, or other secrets in frontend environment variables.

### Build and test

```sh
npm run build            # TypeScript project build and optimized Vite output in dist/
npm run lint             # ESLint
npm run functions:test   # Build Functions and run their Node tests
npm run test:python      # Predictor unit tests (requires requirements.txt dependencies)
npm run test:rules       # Realtime Database rules tests in the Firebase emulator
```

The rules test uses the Firebase demo project ID `demo-kavachx`; it does not deploy to a real project. CI runs dependency installation/audits, the web build, targeted ESLint, Functions tests, Python tests, and database-rules tests. `npm run preview` locally serves the production build for a smoke test.

## Telemetry ingestion

`functions/src/index.ts` exports the `ingestTelemetry` HTTPS function in `us-central1`. Devices send:

- `x-device-id`: provisioned ID matching `[A-Za-z0-9_-]{1,64}`.
- `Authorization: Bearer <device-token>`: a unique high-entropy token.
- JSON body containing `schemaVersion: 1`, the matching `deviceId`, a positive increasing safe-integer `sequence`, Unix-millisecond `recordedAt`, and boolean `panic`.
- At least one sensor measurement. Optional numeric fields and accepted bounds are: `heartRate` 20–250, `spo2` 50–100, `temp` 20–45, accelerometer `ax/ay/az` -100–100, gyroscope `gxr/gyr/gzr` -2000–2000, `lat` -90–90, `lon` -180–180, and `alt` -1000–10000. Latitude and longitude must be supplied together.

The function validates the device identity, token, schema, timestamp, bounds, and sequence before updating canonical latest data and appending a history event. Store only SHA-256 token digests in the Functions secret `KAVACHX_DEVICE_TOKEN_HASHES`, formatted as a JSON object mapping device IDs to digests. Never store or log raw device tokens. Provision sequence state through the backend.

Before deploying rules or functions, verify the selected Firebase project and review the changes:

```sh
npm --prefix functions ci
npm run functions:build
firebase deploy --only database,functions
```

Set Firebase Auth custom claims using a separately protected administrative workflow. Never expose service-account credentials or claim-setting code to the browser.

## Forecasting

### Historical Random Forest

`src/Predictions/historical_risk_predictor.py` reads verified event history for one configured canonical device and publishes its latest result to `predictions/{deviceId}/historicalLatest`. Run one worker process per device with Application Default Credentials and `KAVACHX_FIREBASE_DATABASE_URL` and `KAVACHX_DEVICE_ID` set:

```sh
python -m src.Predictions.historical_risk_predictor
```

The worker trains three Random Forest regressors using windows of the previous five valid heart-rate, oxygen, and temperature readings to estimate the next received reading. It requires at least 30 chronological training windows and a later validation set (at least 8 validation windows at the minimum size; normally 43 consecutive valid records total). It publishes validation MAE alongside the forecasts and reports an explicit insufficient-history status when there is not enough data. Risk labels apply configured safety thresholds to predicted values; this is experimental, not clinically validated.

This current forecasting worker does not implement the proposal's ten-input sensor model: it forecasts heart rate, SpO₂, and temperature, and does not use movement or GPS values in those forecasts. The separate heartbeat worker requires a trusted model artifact that is not shipped with this repository.

Legacy readings are excluded because they lack a trusted receipt timestamp and verified sequence. The forecast page can show clearly labeled synthetic previews on existing device cards when no real forecast is available. Those previews are not Firebase data, model output, or operational measurements and are excluded from model training and operational counts.

### Heartbeat model worker

`src/Predictions/heartbeat_predictor.py` uses Firebase Application Default Credentials and validates telemetry before inference. It requires `KAVACHX_FIREBASE_DATABASE_URL`, `KAVACHX_DEVICE_ID`, `KAVACHX_MODEL_PATH`, and `KAVACHX_MODEL_SHA256`; `KAVACHX_LOG_LEVEL` is optional. The model artifact is **not included** in the repository. Supply an artifact from a trusted release process and verify its SHA-256 against an independently trusted value. Computing a hash from an unverified artifact does not establish trust.

Run Python workers only as controlled backend workloads with a workload identity or least-privilege service identity that can read telemetry and write predictions. The Firebase Admin SDK bypasses client database rules.

## Deployment

### Vercel web app

- Framework preset: **Vite**.
- Build command: `npm run build`.
- Output directory: `dist`.
- Configure the `VITE_FIREBASE_*` web-app values in the Vercel project's environment settings. Add `VITE_GOOGLE_MAPS_API_KEY` only if needed, with API and referrer restrictions.
- The Vercel build deploys only the frontend. It does not deploy Firebase Functions, Realtime Database rules, or Python workers.

Never add device tokens, service-account credentials, model secrets, or demo-account passwords to Vercel `VITE_*` variables. Vite embeds these values in browser-delivered assets. Demo Login is intentionally unavailable in production builds.

### Firebase backend

Deploy database rules and Functions separately after selecting and verifying the intended Firebase project. Functions deploy on Node.js 22; Python predictors need their own controlled runtime and identity. Test rules and ingestion against emulators and the intended project before enabling devices.

## Project layout

```text
src/
  admin/                 Admin layout, route guard, and admin pages
  components/             Shared dashboard, layout, and alert UI
  contexts/               Authentication provider
  pages/                  Dashboard, alerts, analytics, forecasts, settings
  Predictions/            Python prediction workers and tests
  services/               Firebase and soldier-data services
  types/                  Shared TypeScript domain and telemetry types
  utils/                  Data normalization and personnel parsing
functions/
  src/                    HTTPS ingestion, authentication, and validation
database.rules.json       Realtime Database access rules and indexes
test/                     Realtime Database rules tests
requirements.txt          Python predictor dependencies
```

## Safety, security, and privacy

- This prototype is not a medical device and has not been clinically validated. Never use its predictions as the sole basis for medical, personnel, or operational decisions.
- Rotate any credential that has been exposed in source control or a shared workspace. Deleting a credential from the current file does not remove it from Git history or invalidate it.
- Use non-production Firebase accounts for local development. Restrict database access with reviewed rules; use MFA, monitoring, rate limiting, retention and backup policies, incident response, device attestation, and an offline/degraded-mode plan before operational use.
- Conduct independent threat modeling, penetration testing, privacy/legal review, reliability testing, clinical validation, and any required security/accreditation review.
- This repository does not provision Firebase projects, users, devices, credentials, or trusted model artifacts and does not certify the system for safety-critical use.
