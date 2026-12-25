# Kavach-X

Kavach-X is a React dashboard and Firebase-backed telemetry prototype. It is not a certified medical device, command-and-control system, or production-ready armed-forces deployment.

## Local development

1. Install Node.js 24.12 or newer for the dashboard/tooling and Python 3.12 for the predictor. Firebase Functions deploy on Node.js 22.
2. Copy `.env.example` to `.env` and configure the `VITE_FIREBASE_*` values for a non-production Firebase project. Never commit `.env` files.
3. Configure Firebase Authentication email/password sign-in and provision trusted accounts with the custom claims `operator: true` or `admin: true` using a privileged, server-side process. The browser cannot assign roles.
4. For local testing, optionally create `.env.development.local` with a throwaway test user's `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD`. The development-only **Demo Login** button uses normal Firebase sign-in and still requires the account's operator/admin claim. Do not use production accounts or credentials here; these values are available to anyone who can access the local dev server.
5. Install and start the dashboard:

   ```sh
   npm ci
   npm run dev
   ```

5. To build and run the focused tests:

   ```sh
   npm run build
   npm run functions:test
   npm run test:python
   npm run test:rules
   ```

## Firebase telemetry

The browser prefers canonical records at `telemetry/{deviceId}/latest`; direct client writes are denied by `database.rules.json`. For compatibility with existing devices, the dashboard also reads `data/{deviceId}/Info/Latest` for signed-in operators/admins, but labels those values stale/unverified because they lack a trusted server receipt timestamp. Migrate devices to the gateway before relying on live status or alerts. Devices should post version 1 telemetry to the deployed `ingestTelemetry` HTTPS function with:

- `x-device-id`: provisioned device ID
- `Authorization: Bearer <unique device token>`
- JSON body: `schemaVersion`, matching `deviceId`, increasing positive `sequence`, Unix-millisecond `recordedAt`, boolean `panic`, and bounded sensor fields

Personnel details use the existing `admin/soldiers` roster (`name`, `age`, `rank`, `unit`, `specialty`, `assignment`, and `deviceId`). The dashboard joins each existing roster entry to the sensor with the same device ID; profiles are not inferred from telemetry. Administrators manage this roster through **Admin → Soldiers**. Operators can read the roster for dashboard display, but only admins can write it. Other admin resources remain admin-only. Keep the roster limited to operationally necessary details; do not add contact, home-address, or other unnecessary personal information. Devices without a matching roster entry remain labeled unassigned.

The forecast page may show clearly labeled synthetic preview values on matching existing device cards when a real model forecast is unavailable. These previews are not Firebase records, are not model predictions, and are excluded from operational counts and model training.

Provision one high-entropy token per device, store only its SHA-256 digest in the `KAVACHX_DEVICE_TOKEN_HASHES` Functions secret as a JSON map from device ID to digest, and provision its initial sequence state server-side. Do not put raw device tokens in Realtime Database, browser variables, source control, or logs. Deploy rules and functions only after reviewing the target Firebase project and region:

```sh
npm --prefix functions ci
npm run functions:build
firebase deploy --only database,functions
```

Set Firebase Auth custom claims through a separately protected administrative workflow; never expose service-account credentials or claim-setting code to the browser. The default database rules deny root reads and writes; signed-in operator/admin claims grant telemetry reads, and admin claims grant event-history reads.

## Predictor service

`src/Predictions/heartbeat_predictor.py` uses Application Default Credentials; it does not load a service-account JSON file. Run it only with a workload identity or an explicitly configured least-privilege service identity that can read telemetry and write predictions. Configure `KAVACHX_FIREBASE_DATABASE_URL`, `KAVACHX_DEVICE_ID`, `KAVACHX_MODEL_PATH`, and `KAVACHX_MODEL_SHA256` in the predictor's service environment. The model's SHA-256 must come from an independently trusted release process; calculating a digest from an unverified artifact does not establish trust. Python dependencies are pinned in `requirements.txt`.

The predictor rejects missing, out-of-range, stale, or mismatched telemetry instead of substituting zeroes. Safety thresholds and model output have not been clinically validated; predictions must not be used as the sole basis for medical or operational decisions.

## Historical Random Forest forecasts

The authenticated **Health Forecasts** page displays forecasts published by `src/Predictions/historical_risk_predictor.py`. Run one process per canonical device with Application Default Credentials and `KAVACHX_FIREBASE_DATABASE_URL` / `KAVACHX_DEVICE_ID` configured. The service reads that device's `telemetryEvents` history and publishes only its latest forecast to `predictions/{deviceId}/historicalLatest`; it does not load or deserialize a model artifact.

The service trains three Random Forest regressors on windows of the previous five valid heart-rate, oxygen, and temperature readings, forecasting the next received reading. It requires at least 30 chronological training windows and a later validation set (at least 8 windows at the minimum data size; 38 total, normally 43 consecutive records). A device with less usable history receives an explicit insufficient-history status instead of a fabricated forecast. The latest chronological holdout MAE for each sensor is published with a forecast. Risk labels are derived from the existing safety thresholds applied to forecast values; these thresholds and forecasts are not clinically validated.

Legacy `data/{deviceId}/Info/Latest` records are intentionally excluded: they do not provide trusted event timestamps or a verified sequence. Use the authenticated ingestion gateway to build usable history. The database rules index event history by sequence and allow operators to read their per-device prediction output, while raw `telemetryEvents` remain admin-only. Review and deploy the updated rules before enabling the service. Because the Firebase Admin SDK bypasses Realtime Database client rules, run the predictor only as a controlled backend workload and protect its credentials.

Start a configured device worker with:

```sh
python -m src.Predictions.historical_risk_predictor
```

## Before any operational deployment

- Rotate/revoke any service-account key that was ever present in a developer workspace or repository history. Removing a local file does not revoke the credential.
- Test database rules and Functions behavior in Firebase emulators and the intended project; provision and rotate device tokens using an audited secret-management process.
- Add identity hardening, MFA, monitoring, rate limits, retention/backup controls, incident response, device attestation, and a reviewed offline/degraded-mode design.
- Conduct independent threat modeling, penetration testing, privacy/legal review, clinical validation, reliability testing, and applicable security/accreditation review.
- Validate the predictor against the exact approved model artifact and pinned runtime before enabling it.

This repository supplies implementation foundations only. It does not configure a Firebase project, provision accounts/devices, rotate credentials, or certify the system for safety-critical use.
