import { get, ref } from 'firebase/database';
import { db } from '../config/firebase';
import type { Equipment, Soldier } from '../types/soldier';
import { normalizeSoldier } from '../utils/normalizeSoldier';

type RawRecord = Record<string, unknown>;

const asRecord = (value: unknown): RawRecord | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as RawRecord
    : null;

const readText = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

const readNumber = (value: unknown): number | undefined => {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

const readDate = (value: unknown): Date => {
  const numeric = readNumber(value);
  const date = numeric !== undefined
    ? new Date(numeric)
    : typeof value === 'string'
      ? new Date(value)
      : new Date(0);
  return Number.isFinite(date.getTime()) ? date : new Date(0);
};

const isEquipmentType = (value: unknown): value is Equipment['type'] =>
  value === 'weapon' || value === 'ammo' || value === 'gear' ||
  value === 'medical' || value === 'communication';

const isEquipmentStatus = (value: unknown): value is Equipment['status'] =>
  value === 'ready' || value === 'damaged' || value === 'missing';

const readEquipment = (value: unknown, soldierId: string): Equipment[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    const record = asRecord(item);
    const name = readText(record?.name);
    if (!record || !name || !isEquipmentType(record.type) || !isEquipmentStatus(record.status)) {
      return [];
    }
    return [{
      id: readText(record.id) ?? `${soldierId}-equipment-${index + 1}`,
      name,
      type: record.type,
      status: record.status,
      location: readText(record.location) ?? 'Unknown',
      lastChecked: readDate(record.lastChecked),
    }];
  });
};

const transformSoldierData = (value: unknown, id: string): Soldier | null => {
  const data = asRecord(value);
  if (!data) return null;

  const vitalSigns = asRecord(data.vitalSigns) ?? {};
  const sensorData = asRecord(data.sensorData) ?? {};
  const location = asRecord(data.location) ?? {};
  const normalized = normalizeSoldier({
    ...sensorData,
    ...data,
    deviceId: readText(data.deviceId) ?? readText(data.id) ?? id,
    heartRate: vitalSigns.heartRate ?? sensorData.heartRate ?? data.heartRate,
    temp: vitalSigns.bodyTemperature ?? sensorData.temp ?? data.temp ?? data.bodyTemperature,
    spo2: vitalSigns.bloodOxygen ?? sensorData.spo2 ?? data.spo2 ?? data.bloodOxygen,
    bloodPressure: vitalSigns.bloodPressure ?? data.bloodPressure,
    respirationRate: vitalSigns.respirationRate ?? data.respirationRate,
    lat: location.latitude ?? sensorData.lat ?? data.lat ?? data.latitude,
    lon: location.longitude ?? sensorData.lon ?? data.lon ?? data.longitude,
    alt: location.altitude ?? sensorData.alt ?? data.alt ?? data.altitude,
    recordedAt: data.recordedAt ?? sensorData.timestamp ?? vitalSigns.timestamp ?? data.timestamp,
  }, id);

  return {
    ...normalized,
    id: readText(data.id) ?? id,
    name: readText(data.name) ?? normalized.name,
    rank: readText(data.rank) ?? normalized.rank,
    unit: readText(data.unit) ?? normalized.unit,
    equipment: readEquipment(data.equipment, id),
    missionTime: readNumber(data.missionTime) ?? Number.NaN,
    fatigueLevel: readNumber(data.fatigueLevel) ?? Number.NaN,
    hydrationLevel: readNumber(data.hydrationLevel) ?? Number.NaN,
  };
};

export const fetchSoldiersFromFirebase = async (): Promise<Soldier[]> => {
  const snapshot = await get(ref(db, 'data/history'));
  if (!snapshot.exists()) {
    console.warn('No data found at /data/history path');
    return [];
  }

  const data: unknown = snapshot.val();
  const entries: [string, unknown][] = Array.isArray(data)
    ? data.map((item, index) => [String(index), item])
    : Object.entries(asRecord(data) ?? {});

  return entries.flatMap(([id, value]) => {
    const soldier = transformSoldierData(value, id);
    return soldier ? [soldier] : [];
  });
};

export const fetchSoldierById = async (id: string): Promise<Soldier | null> => {
  const snapshot = await get(ref(db, `data/history/${id}`));
  if (!snapshot.exists()) {
    console.warn(`No soldier found with ID: ${id}`);
    return null;
  }

  return transformSoldierData(snapshot.val(), id);
};
