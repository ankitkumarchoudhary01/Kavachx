import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { THEME } from '../../config/theme';
import { adminPaths, rtdb } from '../rtdb';

type SoldierForm = {
  name: string;
  age: string;
  rank: string;
  unit: string;
  specialty: string;
  assignment: string;
  deviceId: string;
};

type RosterEntry = { deviceId?: string } | null;

const EMPTY_FORM: SoldierForm = {
  name: '',
  age: '',
  rank: '',
  unit: '',
  specialty: '',
  assignment: '',
  deviceId: '',
};

const FORM_FIELDS: { key: keyof SoldierForm; label: string; required?: boolean }[] = [
  { key: 'name', label: 'Full name', required: true },
  { key: 'age', label: 'Age', required: true },
  { key: 'rank', label: 'Rank' },
  { key: 'unit', label: 'Unit' },
  { key: 'specialty', label: 'Specialty' },
  { key: 'assignment', label: 'Assignment' },
  { key: 'deviceId', label: 'Device ID', required: true },
];

export const AdminAddSoldier: React.FC = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState<SoldierForm>(EMPTY_FORM);
  const [roster, setRoster] = useState<Record<string, RosterEntry>>({});
  const [rosterReady, setRosterReady] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = rtdb.onValue(
      rtdb.ref(adminPaths.soldiers),
      (snapshot) => {
        setRoster(snapshot.val() ?? {});
        setRosterReady(true);
        setRosterError(null);
      },
      (readError) => {
        console.error('Unable to read soldier roster before adding a soldier:', readError);
        setRosterReady(true);
        setRosterError('Unable to verify the existing roster. Check the administrator role and Firebase connection.');
      }
    );
    return () => unsubscribe();
  }, []);

  const create = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = form.name.trim();
    const deviceId = form.deviceId.trim();
    const age = Number(form.age);
    if (!name || !/^[A-Za-z0-9_-]{1,64}$/.test(deviceId)) {
      setError('Enter a name and a valid device ID before saving.');
      return;
    }
    if (!form.age.trim() || !Number.isInteger(age) || age < 0 || age > 120) {
      setError('Enter an age as a whole number between 0 and 120.');
      return;
    }

    const profileTextFields = [
      name,
      form.rank.trim(),
      form.unit.trim(),
      form.specialty.trim(),
      form.assignment.trim(),
    ];
    if (profileTextFields.some((value) =>
      value.length > 80 || Array.from(value).some((character) => {
        const code = character.charCodeAt(0);
        return code < 32 || code === 127;
      })
    )) {
      setError('Profile text fields must be 80 characters or fewer and contain no control characters.');
      return;
    }
    if (Object.values(roster).some((soldier) => soldier?.deviceId === deviceId)) {
      setError('A personnel profile is already mapped to this device ID.');
      return;
    }

    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const recordId = rtdb.push(rtdb.ref(adminPaths.soldiers)).key;
      if (!recordId) throw new Error('Firebase could not allocate a personnel record ID.');

      const soldierRecord = {
        name,
        age,
        rank: form.rank.trim(),
        unit: form.unit.trim(),
        specialty: form.specialty.trim(),
        assignment: form.assignment.trim(),
        deviceId,
      };
      await rtdb.set(rtdb.ref(`${adminPaths.soldiers}/${recordId}`), soldierRecord);
      setRoster((previous) => ({ ...previous, [recordId]: soldierRecord }));
      setForm(EMPTY_FORM);
      setSaved(true);
    } catch (saveError) {
      console.error('Unable to save soldier personnel mapping:', saveError);
      setError('Unable to save the soldier. Check the administrator role and Firebase connection.');
    } finally {
      setSaving(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '10px 12px',
    borderRadius: 8,
    border: `1px solid ${THEME.colors.border}`,
    background: THEME.colors.surfaceLight,
    color: THEME.colors.text,
  };

  return (
    <div style={{ maxWidth: 860 }}>
      <button
        type="button"
        onClick={() => navigate('/admin/soldiers')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          marginBottom: 18,
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: THEME.colors.accent,
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        <ArrowLeft size={16} />
        Back to Soldiers
      </button>

      <div
        style={{
          background: THEME.colors.surface,
          border: `1px solid ${THEME.colors.border}`,
          borderRadius: 12,
          padding: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <UserPlus color={THEME.colors.accent} size={20} />
          <h1 style={{ color: THEME.colors.text, margin: 0, fontSize: 22 }}>Add Soldier</h1>
        </div>
        <p style={{ color: THEME.colors.textSecondary, marginTop: 0, marginBottom: 18 }}>
          Add personnel to the existing roster and link their profile to a device ID.
        </p>

        {rosterError && (
          <p role="alert" style={{ color: THEME.colors.critical }}>{rosterError}</p>
        )}
        {!rosterReady && <p role="status" style={{ color: THEME.colors.textSecondary }}>Checking the existing roster…</p>}

        <form onSubmit={create}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            {FORM_FIELDS.map(({ key, label, required }) => (
              <label key={key} style={{ display: 'grid', gap: 6, color: THEME.colors.textSecondary, fontSize: 13 }}>
                {label}{required ? ' *' : ''}
                <input
                  type={key === 'age' ? 'number' : 'text'}
                  min={key === 'age' ? 0 : undefined}
                  max={key === 'age' ? 120 : undefined}
                  step={key === 'age' ? 1 : undefined}
                  maxLength={key === 'deviceId' ? 64 : 80}
                  pattern={key === 'deviceId' ? '[A-Za-z0-9_-]{1,64}' : undefined}
                  required={required}
                  value={form[key]}
                  onChange={(event) => {
                    setForm((previous) => ({ ...previous, [key]: event.target.value }));
                    setError(null);
                    setSaved(false);
                  }}
                  style={inputStyle}
                />
              </label>
            ))}
          </div>

          {error && <p role="alert" style={{ color: THEME.colors.critical }}>{error}</p>}
          {saved && <p role="status" style={{ color: THEME.colors.safe }}>Soldier added and linked to the device.</p>}

          <button
            type="submit"
            disabled={saving || !rosterReady || Boolean(rosterError)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              marginTop: 18,
              padding: '10px 14px',
              borderRadius: 9,
              border: 'none',
              background: THEME.colors.accent,
              color: '#001018',
              fontWeight: 900,
              cursor: saving || !rosterReady || Boolean(rosterError) ? 'not-allowed' : 'pointer',
              opacity: saving || !rosterReady || Boolean(rosterError) ? 0.6 : 1,
            }}
          >
            <UserPlus size={16} />
            {saving ? 'Saving…' : 'Add and Map Device'}
          </button>
        </form>
      </div>
    </div>
  );
};
