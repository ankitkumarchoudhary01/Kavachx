import React, { useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from '../../config/firebase';
import { THEME } from '../../config/theme';

export const AdminPanicLogs: React.FC = () => {
  const [list, setList] = useState<Record<string, Record<string, unknown>>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const off = onValue(ref(db, 'telemetryEvents'), (snapshot) => {
      const events = snapshot.val() as Record<string, Record<string, Record<string, unknown>>> | null;
      const panicEvents: Record<string, Record<string, unknown>> = {};
      for (const [deviceId, deviceEvents] of Object.entries(events ?? {})) {
        for (const [sequence, event] of Object.entries(deviceEvents ?? {})) {
          if (event.panic === true) panicEvents[`${deviceId}/${sequence}`] = event;
        }
      }
      setList(panicEvents);
      setError(null);
    }, (listenerError) => {
      console.error('Unable to load panic telemetry events:', listenerError);
      setError('Panic event history is unavailable. Check your account permissions and data connection.');
    });
    return () => off();
  }, []);

  return (
    <div>
      <h1 style={{ color: THEME.colors.accent, marginTop: 0 }}>Panic Logs</h1>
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
        {JSON.stringify(list, null, 2)}
      </pre>
    </div>
  );
};