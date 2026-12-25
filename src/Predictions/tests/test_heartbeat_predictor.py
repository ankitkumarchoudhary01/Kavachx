import tempfile
import unittest
from pathlib import Path

from src.Predictions.heartbeat_predictor import (
    apply_safety_overrides,
    validate_telemetry,
    verify_model_hash,
)


class TelemetryValidationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.payload = {
            "schemaVersion": 1,
            "deviceId": "unit_01",
            "sequence": 3,
            "receivedAt": 1_000_000,
            "panic": False,
            "heartRate": 80,
            "spo2": 98,
            "temp": 37,
            "ax": 0,
            "ay": 0,
            "az": 1,
            "gxr": 0,
            "gyr": 0,
            "gzr": 0,
        }

    def test_accepts_complete_fresh_canonical_telemetry(self) -> None:
        validated = validate_telemetry(self.payload, "unit_01", now_ms=1_001_000)

        self.assertEqual(validated["sequence"], 3)
        self.assertEqual(validated["features"]["panic"], 0)
        self.assertEqual(validated["features"]["heartRate"], 80)

    def test_rejects_missing_sensor_values_and_stale_records(self) -> None:
        del self.payload["spo2"]
        with self.assertRaisesRegex(ValueError, "spo2"):
            validate_telemetry(self.payload, "unit_01", now_ms=1_001_000)

        self.payload["spo2"] = 98
        with self.assertRaisesRegex(ValueError, "stale"):
            validate_telemetry(self.payload, "unit_01", now_ms=1_040_000)

    def test_rejects_boolean_sequence_and_wrong_device(self) -> None:
        self.payload["sequence"] = True
        with self.assertRaisesRegex(ValueError, "sequence"):
            validate_telemetry(self.payload, "unit_01", now_ms=1_001_000)

        self.payload["sequence"] = 3
        with self.assertRaisesRegex(ValueError, "identity"):
            validate_telemetry(self.payload, "other_device", now_ms=1_001_000)


class PredictionSafetyTests(unittest.TestCase):
    def test_panic_overrides_model_result(self) -> None:
        features = {"heartRate": 80, "temp": 37, "spo2": 98, "panic": 1}

        self.assertEqual(apply_safety_overrides(features, 0), (2, "PANIC BUTTON"))

    def test_warning_override_does_not_lower_critical_prediction(self) -> None:
        features = {"heartRate": 115, "temp": 37, "spo2": 98, "panic": 0}

        self.assertEqual(apply_safety_overrides(features, 2), (2, "WARNING CONDITION"))

    def test_model_integrity_requires_matching_sha256(self) -> None:
        import hashlib

        with tempfile.TemporaryDirectory() as directory:
            model_path = Path(directory) / "model.bin"
            model_path.write_bytes(b"test model")
            model_hash = hashlib.sha256(b"test model").hexdigest()

            verify_model_hash(model_path, model_hash)
            with self.assertRaisesRegex(ValueError, "does not match"):
                verify_model_hash(model_path, "0" * 64)


if __name__ == "__main__":
    unittest.main()
