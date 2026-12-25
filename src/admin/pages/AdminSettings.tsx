import React, { useEffect, useState } from 'react';
import { THEME } from '../../config/theme';
import { adminPaths, rtdb } from '../rtdb';

type Thresholds = {
  hrWarning: number;
  hrCritical: number;
  tempWarning: number;
  tempCritical: number;
  spo2Warning: number;
  spo2Critical: number;
};

const defaults: Thresholds = {
  hrWarning: 100,
  hrCritical: 120,
  tempWarning: 38,
  tempCritical: 39,
  spo2Warning: 97,
  spo2Critical: 95,
};

export const AdminSettings: React.FC = () => {
  const [t, setT] = useState<Thresholds>(defaults);

  useEffect(() => {
    const off = rtdb.onValue(rtdb.ref(adminPaths.thresholds), (s) => {
      setT({ ...defaults, ...(s.val() || {}) });
    });
    return () => off();
  }, []);

  const save = async () => {
    await rtdb.set(rtdb.ref(adminPaths.thresholds), t);
  };

  const Field = (k: keyof Thresholds) => (
    <div>
      <div style={{ color: THEME.colors.textSecondary, fontSize: 13 }}>{k}</div>
      <input
        value={t[k]}
        onChange={(e) => setT((p) => ({ ...p, [k]: Number(e.target.value) }))}
        type="number"
        style={{
          width: '100%',
          padding: 10,
          borderRadius: 10,
          border: `1px solid ${THEME.colors.border}`,
          background: THEME.colors.surfaceLight,
          color: THEME.colors.text,
        }}
      />
    </div>
  );

  return (
    <div>
      <h1 style={{ color: THEME.colors.accent, marginTop: 0 }}>Settings / Thresholds</h1>

      <div style={{ background: THEME.colors.surface, border: `1px solid ${THEME.colors.border}`, borderRadius: 12, padding: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
          {Field('hrWarning')}
          {Field('hrCritical')}
          {Field('tempWarning')}
          {Field('tempCritical')}
          {Field('spo2Warning')}
          {Field('spo2Critical')}
        </div>

        <button
          type="button"
          onClick={save}
          style={{ marginTop: 12, padding: '10px 14px', borderRadius: 10, border: 'none', background: THEME.colors.accent, color: '#001018', fontWeight: 900, cursor: 'pointer' }}
        >
          Save
        </button>
      </div>
    </div>
  );
};