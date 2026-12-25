import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidDeviceId, parseTelemetry, TelemetryValidationError } from '../lib/functions/src/validation.js';

const validPayload = {
  schemaVersion: 1,
  deviceId: 'ESP32D01',
  sequence: 1,
  recordedAt: 1_800_000_000_000,
  heartRate: 82,
  spo2: 97,
  temp: 37.1,
  panic: false,
};

test('accepts a valid versioned telemetry event', () => {
  assert.deepEqual(parseTelemetry(validPayload, 'ESP32D01', 1_800_000_000_000), validPayload);
});

test('rejects mismatched device identities', () => {
  assert.throws(() => parseTelemetry(validPayload, 'OTHER_DEVICE', 1_800_000_000_000), TelemetryValidationError);
});

test('rejects non-finite and out-of-range sensor values', () => {
  assert.throws(
    () => parseTelemetry({ ...validPayload, heartRate: Number.NaN }, 'ESP32D01', 1_800_000_000_000),
    TelemetryValidationError,
  );
  assert.throws(
    () => parseTelemetry({ ...validPayload, spo2: 101 }, 'ESP32D01', 1_800_000_000_000),
    TelemetryValidationError,
  );
});

test('rejects replayable invalid sequence and timestamps', () => {
  assert.throws(
    () => parseTelemetry({ ...validPayload, sequence: 0 }, 'ESP32D01', 1_800_000_000_000),
    TelemetryValidationError,
  );
  assert.throws(
    () => parseTelemetry({ ...validPayload, recordedAt: 1_900_000_000_000 }, 'ESP32D01', 1_800_000_000_000),
    TelemetryValidationError,
  );
});

test('validates device path identifiers', () => {
  assert.equal(isValidDeviceId('unit_01-A'), true);
  assert.equal(isValidDeviceId('../admin'), false);
});
