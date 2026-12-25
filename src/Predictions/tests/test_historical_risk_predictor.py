import unittest

from src.Predictions.historical_risk_predictor import (
    MIN_HISTORY_RECORDS,
    MODEL_VERSION,
    build_forecast,
)


def telemetry_record(sequence: int) -> dict[str, object]:
    return {
        "schemaVersion": 1,
        "deviceId": "unit_01",
        "sequence": sequence,
        "recordedAt": sequence * 1_000,
        "receivedAt": sequence * 1_000,
        "panic": False,
        "heartRate": 70 + sequence % 10,
        "spo2": 96 + sequence % 4,
        "temp": 36 + (sequence % 5) / 10,
    }


class HistoricalRiskForecastTests(unittest.TestCase):
    def setUp(self) -> None:
        self.history = {
            str(sequence): telemetry_record(sequence)
            for sequence in range(1, MIN_HISTORY_RECORDS + 1)
        }
        self.latest = self.history[str(MIN_HISTORY_RECORDS)]

    def test_requires_sufficient_valid_sequential_history(self) -> None:
        short_history = {
            key: value for key, value in self.history.items() if int(key) <= 10
        }
        result = build_forecast(
            short_history,
            "unit_01",
            short_history["10"],
        )

        self.assertEqual(result["status"], "insufficient_history")
        self.assertEqual(result["historyRecords"], 10)

    def test_trains_random_forest_and_returns_chronological_validation_metrics(self) -> None:
        result = build_forecast(self.history, "unit_01", self.latest)

        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["modelVersion"], MODEL_VERSION)
        self.assertEqual(result["horizon"], "next_sensor_reading")
        self.assertGreater(result["trainingWindows"], 0)
        self.assertGreater(result["validationWindows"], 0)
        self.assertEqual(
            set(result["forecast"]),
            {"heartRate", "spo2", "temp"},
        )
        self.assertEqual(
            set(result["validationMae"]),
            {"heartRate", "spo2", "temp"},
        )

    def test_rejects_history_that_does_not_match_the_current_device(self) -> None:
        wrong_device_history = {
            key: {**value, "deviceId": "other_unit"}
            for key, value in self.history.items()
        }
        result = build_forecast(wrong_device_history, "unit_01", self.latest)

        self.assertEqual(result["status"], "unavailable_data")

    def test_requires_contiguous_samples_for_time_windows(self) -> None:
        history_with_gap = {
            str(sequence): telemetry_record(sequence)
            for sequence in range(1, MIN_HISTORY_RECORDS + 1)
            if sequence != 12
        }
        latest = history_with_gap[str(MIN_HISTORY_RECORDS)]
        result = build_forecast(history_with_gap, "unit_01", latest)

        self.assertEqual(result["status"], "insufficient_history")

    def test_rejects_latest_reading_with_invalid_vitals(self) -> None:
        invalid_latest = {**self.latest, "spo2": 120}
        result = build_forecast(self.history, "unit_01", invalid_latest)

        self.assertEqual(result["status"], "unavailable_data")


if __name__ == "__main__":
    unittest.main()
