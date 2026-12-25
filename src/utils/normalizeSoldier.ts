import type { Soldier, SensorData, VitalSigns } from '../types/soldier';
import type { TelemetryDataState } from '../types/telemetry';
import { TELEMETRY_STALE_AFTER_MS } from '../types/telemetry';

type RawRecord = Record<string, unknown>;
type Measurement = 'heartRate' | 'temp' | 'spo2';

const MEASUREMENT_RANGES: Record<Measurement, readonly [number, number]> = {
  heartRate: [20, 250],
  temp: [20, 45],
  spo2: [50, 100],
};

const asRecord = (value: unknown): RawRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as RawRecord
    : {};

const toOptionalNumber = (value: unknown): number | undefined => {
  const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
  return Number.isFinite(number) ? number : undefined;
};

const valueOrNaN = (value: unknown) => toOptionalNumber(value) ?? Number.NaN;

const measurementOrNaN = (value: unknown, field: Measurement): number => {
  const number = toOptionalNumber(value);
  const [minimum, maximum] = MEASUREMENT_RANGES[field];
  return number !== undefined && number >= minimum && number <= maximum ? number : Number.NaN;
};

const toDate = (value: unknown) => {
  const timestamp = toOptionalNumber(value);
  return timestamp === undefined ? new Date(0) : new Date(timestamp);
};

const normalizeSensorData = (raw: RawRecord, eventTime: number | undefined): SensorData => {
  return {
    ax: valueOrNaN(raw.ax),
    ay: valueOrNaN(raw.ay),
    az: valueOrNaN(raw.az),
    gxr: valueOrNaN(raw.gxr),
    gyr: valueOrNaN(raw.gyr),
    gzr: valueOrNaN(raw.gzr),
    lat: valueOrNaN(raw.lat),
    lon: valueOrNaN(raw.lon),
    alt: valueOrNaN(raw.alt),
    heartRate: measurementOrNaN(raw.heartRate, 'heartRate'),
    spo2: measurementOrNaN(raw.spo2, 'spo2'),
    temp: measurementOrNaN(raw.temp, 'temp'),
    panic: raw.panic === true || raw.panic === 1 ? 1 : 0,
    timestamp: toDate(eventTime),
    soldierID: String(raw.deviceId ?? ''),
  };
};

const normalizeVitalSigns = (raw: RawRecord, eventTime: number | undefined): VitalSigns => {
  const bloodPressure = asRecord(raw.bloodPressure);
  const systolic = toOptionalNumber(bloodPressure.systolic);
  const diastolic = toOptionalNumber(bloodPressure.diastolic);
  return {
    heartRate: measurementOrNaN(raw.heartRate, 'heartRate'),
    bodyTemperature: measurementOrNaN(raw.temp, 'temp'),
    bloodOxygen: measurementOrNaN(raw.spo2, 'spo2'),
    respirationRate: toOptionalNumber(raw.respirationRate),
    bloodPressure: systolic !== undefined && diastolic !== undefined ? { systolic, diastolic } : undefined,
    timestamp: toDate(eventTime),
  };
};

const classifyDataState = (raw: RawRecord, receivedAt: number | undefined, now: number): TelemetryDataState => {
  const heartRate = measurementOrNaN(raw.heartRate, 'heartRate');
  const temperature = measurementOrNaN(raw.temp, 'temp');
  const oxygen = measurementOrNaN(raw.spo2, 'spo2');
  if (
    !Number.isFinite(heartRate) ||
    !Number.isFinite(temperature) ||
    !Number.isFinite(oxygen)
  ) {
    return 'invalid';
  }
  if (receivedAt === undefined || receivedAt > now + 5 * 60_000 || now - receivedAt > TELEMETRY_STALE_AFTER_MS) {
    return 'stale';
  }
  return 'online';
};

export const normalizeSoldier = (sensorData: unknown, soldierID = 'soldier_unknown'): Soldier => {
  const raw = asRecord(sensorData);
  const receivedAt = toOptionalNumber(raw.receivedAt);
  const eventTime = receivedAt ?? toOptionalNumber(raw.recordedAt) ?? toOptionalNumber(raw.timestamp);
  const dataState = classifyDataState(raw, receivedAt, Date.now());
  const heartRate = measurementOrNaN(raw.heartRate, 'heartRate');
  const temp = measurementOrNaN(raw.temp, 'temp');
  const spo2 = measurementOrNaN(raw.spo2, 'spo2');
  const panic = raw.panic === true || raw.panic === 1;

  let status: Soldier['status'] = 'inactive';
  if (panic || (dataState === 'online' && (heartRate > 120 || heartRate < 45 || temp > 39 || temp < 35 || spo2 < 90))) {
    status = 'critical';
  } else if (dataState === 'online' && (heartRate > 100 || temp > 37.5 || spo2 < 95)) {
    status = 'warning';
  } else if (dataState === 'online') {
    status = 'healthy';
  }

  return {
    id: soldierID,
    name: `Soldier ${soldierID}`,
    rank: 'N/A',
    unit: 'Field Unit',
    status,
    dataState,
    vitalSigns: normalizeVitalSigns(raw, eventTime),
    sensorData: normalizeSensorData(raw, eventTime),
    equipment: [],
    location: {
      latitude: valueOrNaN(raw.lat),
      longitude: valueOrNaN(raw.lon),
      altitude: valueOrNaN(raw.alt),
    },
    missionTime: 0,
    fatigueLevel: Number.NaN,
    hydrationLevel: Number.NaN,
    lastUpdate: toDate(eventTime),
  };
};