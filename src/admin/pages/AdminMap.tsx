import React, { useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from '../../config/firebase';
import { THEME } from '../../config/theme';
import { normalizeSoldier } from '../../utils/normalizeSoldier';
import type { Soldier } from '../../types/soldier';
import { SoldierLocationMap } from '../../components/soldier/SoldierLocationMap';

export const AdminMap: React.FC = () => {
  const [soldiers, setSoldiers] = useState<Soldier[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const r = ref(db, 'telemetry');
    const off = onValue(r, (s) => {
      const devices = s.val() as Record<string, { latest?: unknown }> | null;
      setSoldiers(
        Object.entries(devices ?? {})
          .filter((entry): entry is [string, { latest: unknown }] => entry[1]?.latest !== undefined)
          .map(([deviceId, device]) => normalizeSoldier(device.latest, deviceId))
      );
      setError(null);
    }, (error) => {
      console.error('Unable to load telemetry for the admin map:', error);
      setSoldiers([]);
      setError('Telemetry locations are unavailable. Check your account permissions and data connection.');
    });
    return () => off();
  }, []);

  return (
    <div>
      <h1 style={{ color: THEME.colors.accent, marginTop: 0 }}>Map</h1>
      {error && <p role="alert" style={{ color: THEME.colors.critical }}>{error}</p>}
      <SoldierLocationMap soldiers={soldiers} />
    </div>
  );
};