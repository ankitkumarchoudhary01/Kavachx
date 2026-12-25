import type { PersonnelProfile } from '../types/soldier';

const DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const readText = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  const hasControlCharacters = Array.from(text).some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || code === 127;
  });
  return text.length > 0 && text.length <= 80 && !hasControlCharacters
    ? text
    : undefined;
};

export const parsePersonnelProfile = (value: unknown): PersonnelProfile | null => {
  const record = asRecord(value);
  if (!record) return null;

  const age = record.age;
  const profile: PersonnelProfile = {
    name: readText(record.name),
    age:
      typeof age === 'number' && Number.isInteger(age) && age >= 0 && age <= 120
        ? age
        : undefined,
    rank: readText(record.rank),
    unit: readText(record.unit),
    specialty: readText(record.specialty),
    assignment: readText(record.assignment),
  };

  return Object.values(profile).some((field) => field !== undefined) ? profile : null;
};

export const parseAdminPersonnelDirectory = (value: unknown): Record<string, PersonnelProfile> => {
  const directory = asRecord(value);
  if (!directory) return {};

  const profiles: Record<string, PersonnelProfile> = {};
  for (const rawProfile of Object.values(directory)) {
    const record = asRecord(rawProfile);
    const deviceId = record?.deviceId;
    if (typeof deviceId !== 'string' || !DEVICE_ID_PATTERN.test(deviceId) || profiles[deviceId]) {
      continue;
    }
    const profile = parsePersonnelProfile(record);
    if (profile) profiles[deviceId] = profile;
  }
  return profiles;
};
