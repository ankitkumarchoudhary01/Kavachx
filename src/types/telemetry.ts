export interface TelemetryEventV1 {
  schemaVersion: 1;
  deviceId: string;
  sequence: number;
  recordedAt: number;
  receivedAt?: number;
  heartRate?: number;
  spo2?: number;
  temp?: number;
  ax?: number;
  ay?: number;
  az?: number;
  gxr?: number;
  gyr?: number;
  gzr?: number;
  lat?: number;
  lon?: number;
  alt?: number;
  panic: boolean;
}

export type TelemetryDataState = 'online' | 'stale' | 'invalid';

export const TELEMETRY_STALE_AFTER_MS = 30_000;
