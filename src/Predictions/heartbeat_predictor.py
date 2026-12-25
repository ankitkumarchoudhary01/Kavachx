import hashlib
import hmac
import logging
import os
import re
import time
from pathlib import Path
from typing import Any

import firebase_admin
import joblib
import pandas as pd
from firebase_admin import db


FEATURES = (
    "heartRate",
    "spo2",
    "temp",
    "ax",
    "ay",
    "az",
    "gxr",
    "gyr",
    "gzr",
    "panic",
)
NUMERIC_RANGES = {
    "heartRate": (20, 250),
    "spo2": (50, 100),
    "temp": (20, 45),
    "ax": (-100, 100),
    "ay": (-100, 100),
    "az": (-100, 100),
    "gxr": (-2000, 2000),
    "gyr": (-2000, 2000),
    "gzr": (-2000, 2000),
}
STATUS = {0: "NORMAL", 1: "WARNING", 2: "CRITICAL"}
MAX_TELEMETRY_AGE_MS = 30_000
MAX_FUTURE_SKEW_MS = 5 * 60_000
POLL_INTERVAL_SECONDS = 2


def validate_telemetry(latest: Any, device_id: str, now_ms: int | None = None) -> dict[str, Any]:
    if not isinstance(latest, dict):
        raise ValueError("Latest telemetry must be an object.")
    if latest.get("schemaVersion") != 1 or latest.get("deviceId") != device_id:
        raise ValueError("Telemetry schema or device identity is invalid.")

    sequence = latest.get("sequence")
    if isinstance(sequence, bool) or not isinstance(sequence, int) or sequence < 1:
        raise ValueError("Telemetry sequence is invalid.")

    received_at = latest.get("receivedAt")
    if isinstance(received_at, bool) or not isinstance(received_at, int) or received_at <= 0:
        raise ValueError("Telemetry receipt timestamp is missing or invalid.")

    now = now_ms if now_ms is not None else int(time.time() * 1000)
    if received_at > now + MAX_FUTURE_SKEW_MS:
        raise ValueError("Telemetry receipt timestamp is in the future.")
    if now - received_at > MAX_TELEMETRY_AGE_MS:
        raise ValueError("Telemetry is stale.")

    if not isinstance(latest.get("panic"), bool):
        raise ValueError("Telemetry panic flag is invalid.")

    features: dict[str, Any] = {"panic": int(latest["panic"])}
    for field, (minimum, maximum) in NUMERIC_RANGES.items():
        value = latest.get(field)
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise ValueError(f"Telemetry field {field} is missing or invalid.")
        if not minimum <= value <= maximum:
            raise ValueError(f"Telemetry field {field} is outside the accepted range.")
        features[field] = value

    return {"sequence": sequence, "features": features}


def verify_model_hash(model_path: Path, expected_hash: str) -> None:
    if not re.fullmatch(r"[a-fA-F0-9]{64}", expected_hash):
        raise ValueError("KAVACHX_MODEL_SHA256 must contain the trusted 64-character SHA-256 digest.")
    digest = hashlib.sha256(model_path.read_bytes()).hexdigest()
    if not hmac.compare_digest(digest.lower(), expected_hash.lower()):
        raise ValueError("Model SHA-256 does not match KAVACHX_MODEL_SHA256.")


def apply_safety_overrides(features: dict[str, Any], prediction: int) -> tuple[int, str | None]:
    heart_rate = features["heartRate"]
    temperature = features["temp"]
    oxygen = features["spo2"]

    if features["panic"]:
        return 2, "PANIC BUTTON"
    if heart_rate > 140 or heart_rate < 45:
        return 2, "HEART RATE OUTSIDE EMERGENCY THRESHOLD"
    if temperature > 39 or temperature < 35:
        return 2, "TEMPERATURE OUTSIDE EMERGENCY THRESHOLD"
    if oxygen < 90:
        return 2, "LOW SPO2"
    if heart_rate > 110 or temperature > 37.8 or oxygen < 95:
        return max(prediction, 1), "WARNING CONDITION"
    return prediction, None


def load_model(model_path: Path, expected_hash: str) -> Any:
    verify_model_hash(model_path, expected_hash)
    return joblib.load(model_path)


def run() -> None:
    logging.basicConfig(
        level=os.environ.get("KAVACHX_LOG_LEVEL", "INFO").upper(),
        format="%(asctime)s %(levelname)s %(message)s",
    )
    database_url = os.environ.get("KAVACHX_FIREBASE_DATABASE_URL")
    device_id = os.environ.get("KAVACHX_DEVICE_ID")
    model_path = Path(os.environ.get(
        "KAVACHX_MODEL_PATH",
        str(Path(__file__).with_name("emergency_model.pkl")),
    ))
    expected_hash = os.environ.get("KAVACHX_MODEL_SHA256", "")
    if not database_url or not device_id or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", device_id):
        raise RuntimeError("Set KAVACHX_FIREBASE_DATABASE_URL and KAVACHX_DEVICE_ID.")

    model = load_model(model_path, expected_hash)
    app = firebase_admin.initialize_app(options={"databaseURL": database_url})
    latest_ref = db.reference(f"telemetry/{device_id}/latest", app=app)
    prediction_ref = db.reference(f"predictions/{device_id}", app=app)
    last_processed_sequence = 0
    logging.info("Predictor started for configured device.")

    while True:
        try:
            latest = latest_ref.get()
            if latest is None:
                time.sleep(POLL_INTERVAL_SECONDS)
                continue

            validated = validate_telemetry(latest, device_id)
            sequence = validated["sequence"]
            if sequence <= last_processed_sequence:
                time.sleep(POLL_INTERVAL_SECONDS)
                continue

            features = validated["features"]
            sample = pd.DataFrame([{field: features[field] for field in FEATURES}], columns=FEATURES)
            prediction = int(model.predict(sample)[0])
            if prediction not in STATUS:
                raise ValueError("The model returned an unsupported classification.")

            prediction, override_reason = apply_safety_overrides(features, prediction)
            result: dict[str, Any] = {
                "sequence": sequence,
                "prediction": prediction,
                "status": STATUS[prediction],
                "heartRate": features["heartRate"],
                "spo2": features["spo2"],
                "temp": features["temp"],
                "panic": bool(features["panic"]),
                "lastPredictionTime": int(time.time() * 1000),
            }
            if override_reason is not None:
                result["overrideReason"] = override_reason
            if hasattr(model, "predict_proba"):
                result["predictionProbabilities"] = model.predict_proba(sample)[0].tolist()
            prediction_ref.update(result)
            last_processed_sequence = sequence
        except (ValueError, TypeError) as error:
            logging.error("Telemetry or prediction rejected: %s", error)
        except Exception:
            logging.exception("Prediction cycle failed; retrying.")
        time.sleep(POLL_INTERVAL_SECONDS)


if __name__ == "__main__":
    run()
