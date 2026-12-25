import React, { useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from '../../config/firebase';
import { THEME } from '../../config/theme';

export const AdminLiveFeed: React.FC = () => {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const r = ref(db, 'telemetry');
    const off = onValue(r, (s) => {
      const devices = s.val() as Record<string, { latest?: unknown }> | null;
      setData(Object.fromEntries(
        Object.entries(devices ?? {})
          .filter((entry) => entry[1]?.latest !== undefined)
          .map(([deviceId, device]) => [deviceId, device.latest])
      ));
      setError(null);
    }, (error) => {
      console.error('Unable to load telemetry for the admin live feed:', error);
      setData(null);
      setError('Telemetry feed is unavailable. Check your account permissions and data connection.');
    });
    return () => off();
  }, []);

  return (
    <div>
      <h1 style={{ color: THEME.colors.accent, marginTop: 0 }}>Live Feed (latest telemetry)</h1>
      {error && <p role="alert" style={{ color: THEME.colors.critical }}>{error}</p>}
      <pre
        style={{
          background: THEME.colors.surface,
          border: `1px solid ${THEME.colors.border}`,
          borderRadius: 12,
          padding: 16,
          overflow: 'auto',
          maxHeight: '70vh',
        }}
      >
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  );
};