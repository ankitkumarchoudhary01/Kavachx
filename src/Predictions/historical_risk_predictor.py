import logging
import math
import os
import re
import time
from typing import Any

import firebase_admin
from firebase_admin import db
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error

from .heartbeat_predictor import NUMERIC_RANGES, STATUS, apply_safety_overrides


MODEL_VERSION = "random_forest_forecast_v1"
MEASUREMENTS = ("heartRate", "spo2", "temp")
WINDOW_SIZE = 5
MIN_TRAINING_WINDOWS = 30
MIN_VALIDATION_WINDOWS = 6
MIN_HISTORY_WINDOWS = MIN_TRAINING_WINDOWS + max(
    MIN_VALIDATION_WINDOWS,
    math.ceil(MIN_TRAINING_WINDOWS * 0.2 / 0.8),
)
MIN_HISTORY_RECORDS = WINDOW_SIZE + MIN_HISTORY_WINDOWS
MAX_HISTORY_RECORDS = 1_000
POLL_INTERVAL_SECONDS = 2


def _valid_integer(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value > 0


def _parse_history_record(record: Any, device_id: str, key: Any = None) -> dict[str, Any] | None:
    if not isinstance(record, dict):
        return None
    if record.get("schemaVersion") != 1 or record.get("deviceId") != device_id:
        return None

    sequence = record.get("sequence")
    recorded_at = record.get("recordedAt")
    received_at = record.get("receivedAt")
    if not all(_valid_integer(value) for value in (sequence, recorded_at, received_at)):
        return None
    if key is not None:
        try:
            if int(key) != sequence:
                return None
        except (TypeError, ValueError):
            return None
    if not isinstance(record.get("panic"), bool):
        return None

    measurements: dict[str, float] = {}
    for field in MEASUREMENTS:
        value = record.get(field)
        minimum, maximum = NUMERIC_RANGES[field]
        if (
            isinstance(value, bool)
            or not isinstance(value, (int, float))
            or not math.isfinite(value)
            or not minimum <= value <= maximum
        ):
            return None
        measurements[field] = float(value)

    return {
        "sequence": sequence,
        "recordedAt": recorded_at,
        "receivedAt": received_at,
        "panic": record["panic"],
        "measurements": measurements,
    }


def _build_training_windows(records: list[dict[str, Any]]) -> tuple[list[list[float]], list[list[float]]]:
    features: list[list[float]] = []
    targets: list[list[float]] = []
    recent: list[dict[str, Any]] = []
    previous: dict[str, Any] | None = None

    for record in records:
        if previous is not None and (
            record["sequence"] != previous["sequence"] + 1
            or record["recordedAt"] <= previous["recordedAt"]
        ):
            recent = []

        if len(recent) == WINDOW_SIZE:
            features.append([
                record_value
                for item in recent
                for record_value in item["measurements"].values()
            ])
            targets.append(list(record["measurements"].values()))

        recent.append(record)
        if len(recent) > WINDOW_SIZE:
            recent = recent[-WINDOW_SIZE:]
        previous = record

    return features, targets


def _unavailable_result(
    device_id: str,
    latest: dict[str, Any] | None,
    status: str,
    reason: str,
    history_records: int = 0,
    training_windows: int = 0,
) -> dict[str, Any]:
    return {
        "modelVersion": MODEL_VERSION,
        "deviceId": device_id,
        "status": status,
        "reason": reason,
        "historyRecords": history_records,
        "historyWindows": training_windows,
        "trainingWindows": 0,
        "validationWindows": 0,
        "minimumHistoryWindows": MIN_HISTORY_WINDOWS,
        "minimumHistoryRecords": MIN_HISTORY_RECORDS,
        "sequence": latest["sequence"] if latest else None,
        "lastObservedAt": latest["receivedAt"] if latest else None,
        "lastPredictionTime": int(time.time() * 1000),
    }


def build_forecast(history: Any, device_id: str, latest_raw: Any) -> dict[str, Any]:
    latest = _parse_history_record(latest_raw, device_id)
    if latest is None:
        return _unavailable_result(
            device_id,
            None,
            "unavailable_data",
            "The latest gateway reading is missing valid timestamps or vital signs.",
        )

    records_by_sequence: dict[int, dict[str, Any]] = {}
    if isinstance(history, dict):
        for key, raw_record in history.items():
            record = _parse_history_record(raw_record, device_id, key)
            if record is not None:
                records_by_sequence[record["sequence"]] = record

    records = sorted(
        (
            record
            for record in records_by_sequence.values()
            if record["sequence"] <= latest["sequence"]
        ),
        key=lambda item: item["sequence"],
    )
    latest_record = records_by_sequence.get(latest["sequence"])
    if latest_record is None or latest_record["receivedAt"] != latest["receivedAt"]:
        return _unavailable_result(
            device_id,
            latest,
            "unavailable_data",
            "The latest reading is not present in the authenticated telemetry history.",
            len(records),
        )

    features, targets = _build_training_windows(records)
    if len(features) < MIN_HISTORY_WINDOWS:
        return _unavailable_result(
            device_id,
            latest,
            "insufficient_history",
            "More consecutive, valid gateway readings are needed before forecasting.",
            len(records),
            len(features),
        )

    validation_size = max(MIN_VALIDATION_WINDOWS, math.ceil(len(features) * 0.2))
    split_index = len(features) - validation_size
    if split_index < MIN_TRAINING_WINDOWS:
        return _unavailable_result(
            device_id,
            latest,
            "insufficient_history",
            "More historical readings are needed for a chronological validation set.",
            len(records),
            len(features),
        )

    forecasts: dict[str, float] = {}
    validation_mae: dict[str, float] = {}
    latest_window = [
        value
        for record in records[-WINDOW_SIZE:]
        for value in record["measurements"].values()
    ]
    for target_index, field in enumerate(MEASUREMENTS):
        model = RandomForestRegressor(
            n_estimators=100,
            max_depth=8,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=1,
        )
        model.fit(features[:split_index], [row[target_index] for row in targets[:split_index]])
        validation_predictions = model.predict(features[split_index:])
        validation_mae[field] = round(
            float(mean_absolute_error(
                [row[target_index] for row in targets[split_index:]],
                validation_predictions,
            )),
            3,
        )
        model.fit(features, [row[target_index] for row in targets])
        forecasts[field] = round(float(model.predict([latest_window])[0]), 2)

    current_panic = latest["panic"]
    if current_panic:
        risk, risk_reason = 2, "Current panic indicator is active."
    else:
        risk, risk_reason = apply_safety_overrides(
            {
                "heartRate": forecasts["heartRate"],
                "spo2": forecasts["spo2"],
                "temp": forecasts["temp"],
                "panic": 0,
            },
            0,
        )

    return {
        "modelVersion": MODEL_VERSION,
        "deviceId": device_id,
        "status": "ready",
        "sequence": latest["sequence"],
        "lastObservedAt": latest["receivedAt"],
        "lastPredictionTime": int(time.time() * 1000),
        "horizon": "next_sensor_reading",
        "historyRecords": len(records),
        "historyWindows": len(features),
        "trainingWindows": split_index,
        "validationWindows": len(features) - split_index,
        "minimumHistoryWindows": MIN_HISTORY_WINDOWS,
        "minimumHistoryRecords": MIN_HISTORY_RECORDS,
        "forecast": forecasts,
        "riskLevel": STATUS[risk],
        "riskReason": risk_reason,
        "validationMae": validation_mae,
    }


def run() -> None:
    logging.basicConfig(
        level=os.environ.get("KAVACHX_LOG_LEVEL", "INFO").upper(),
        format="%(asctime)s %(levelname)s %(message)s",
    )
    database_url = os.environ.get("KAVACHX_FIREBASE_DATABASE_URL")
    device_id = os.environ.get("KAVACHX_DEVICE_ID")
    if (
        not database_url
        or not device_id
        or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", device_id)
    ):
        raise RuntimeError("Set KAVACHX_FIREBASE_DATABASE_URL and KAVACHX_DEVICE_ID.")

    app = firebase_admin.initialize_app(options={"databaseURL": database_url})
    latest_ref = db.reference(f"telemetry/{device_id}/latest", app=app)
    history_ref = db.reference(f"telemetryEvents/{device_id}", app=app)
    prediction_ref = db.reference(f"predictions/{device_id}/historicalLatest", app=app)
    last_processed_sequence = 0
    logging.info("Historical Random Forest predictor started for configured device.")

    while True:
        try:
            latest = latest_ref.get()
            if not isinstance(latest, dict):
                time.sleep(POLL_INTERVAL_SECONDS)
                continue
            sequence = latest.get("sequence")
            if not _valid_integer(sequence):
                raise ValueError("Latest telemetry sequence is invalid.")
            if sequence <= last_processed_sequence:
                time.sleep(POLL_INTERVAL_SECONDS)
                continue

            history = (
                history_ref.order_by_child("sequence")
                .limit_to_last(MAX_HISTORY_RECORDS)
                .get()
            )
            result = build_forecast(history, device_id, latest)
            prediction_ref.set(result)
            last_processed_sequence = sequence
        except (ValueError, TypeError):
            logging.exception("Historical telemetry could not be forecast.")
        except Exception:
            logging.exception("Historical Random Forest cycle failed; retrying.")
        time.sleep(POLL_INTERVAL_SECONDS)


if __name__ == "__main__":
    run()
