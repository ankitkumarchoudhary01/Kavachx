import type { TelemetryEventV1 } from '../../src/types/telemetry.js';

const DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;

const numericFields = {
  heartRate: [20, 250],
  spo2: [50, 100],
  temp: [20, 45],
  ax: [-100, 100],
  ay: [-100, 100],
  az: [-100, 100],
  gxr: [-2000, 2000],
  gyr: [-2000, 2000],
  gzr: [-2000, 2000],
  lat: [-90, 90],
  lon: [-180, 180],
  alt: [-1000, 10000],
} as const;

export class TelemetryValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TelemetryValidationError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidDeviceId(value: string): boolean {
  return DEVICE_ID_PATTERN.test(value);
}

export function parseTelemetry(body: unknown, headerDeviceId: string, now = Date.now()): TelemetryEventV1 {
  if (!isRecord(body)) {
    throw new TelemetryValidationError('Request body must be a JSON object.');
  }

  const { schemaVersion, deviceId, sequence, recordedAt, panic } = body;
  if (schemaVersion !== 1) {
    throw new TelemetryValidationError('Unsupported telemetry schema version.');
  }
  if (typeof deviceId !== 'string' || !isValidDeviceId(deviceId) || deviceId !== headerDeviceId) {
    throw new TelemetryValidationError('Device identity is missing or does not match the request.');
  }
  if (typeof sequence !== 'number' || !Number.isSafeInteger(sequence) || sequence < 1) {
    throw new TelemetryValidationError('Sequence must be a positive safe integer.');
  }
  if (typeof recordedAt !== 'number' || !Number.isSafeInteger(recordedAt) || recordedAt <= 0 || recordedAt > now + MAX_FUTURE_SKEW_MS) {
    throw new TelemetryValidationError('recordedAt must be a valid Unix timestamp in milliseconds.');
  }
  if (typeof panic !== 'boolean') {
    throw new TelemetryValidationError('panic must be a boolean.');
  }

  const event: TelemetryEventV1 = {
    schemaVersion: 1,
    deviceId,
    sequence,
    recordedAt,
    panic,
  };

  for (const field of Object.keys(numericFields) as Array<keyof typeof numericFields>) {
    const [minimum, maximum] = numericFields[field];
    const value = body[field];
    if (value === undefined || value === null) continue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) {
      throw new TelemetryValidationError(`${field} must be a finite number within the accepted range.`);
    }
    event[field] = value;
  }

  if ((event.lat === undefined) !== (event.lon === undefined)) {
    throw new TelemetryValidationError('Latitude and longitude must be provided together.');
  }
  if (Object.keys(event).length <= 5) {
    throw new TelemetryValidationError('Telemetry must contain at least one sensor measurement.');
  }

  return event;
}
