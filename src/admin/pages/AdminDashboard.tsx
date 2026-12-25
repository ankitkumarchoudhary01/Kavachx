import React, { useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from '../../config/firebase';
import { THEME } from '../../config/theme';
import { adminPaths, rtdb } from '../rtdb';

function Tile({ title, value }: { title: string; value: number }) {
  return (
    <div style={{
      background: THEME.colors.surface,
      border: `1px solid ${THEME.colors.border}`,
      borderRadius: 12,
      padding: 16,
    }}>
      <div style={{ color: THEME.colors.textSecondary }}>{title}</div>
      <div style={{ fontSize: 34, fontWeight: 900, color: THEME.colors.accent }}>{value}</div>
    </div>
  );
}

export const AdminDashboard: React.FC = () => {
  const [soldiersCount, setSoldiersCount] = useState(0);
  const [equipmentCount, setEquipmentCount] = useState(0);
  const [panicCount, setPanicCount] = useState(0);

  useEffect(() => {
    const off1 = rtdb.onValue(rtdb.ref(adminPaths.soldiers), (s) => setSoldiersCount(Object.keys(s.val() || {}).length));
    const off2 = rtdb.onValue(rtdb.ref(adminPaths.equipment), (s) => setEquipmentCount(Object.keys(s.val() || {}).length));
    const off3 = onValue(ref(db, 'telemetryEvents'), (snapshot) => {
      const events = snapshot.val() as Record<string, Record<string, { panic?: unknown }>> | null;
      const count = Object.values(events ?? {}).reduce(
        (total, deviceEvents) => total + Object.values(deviceEvents ?? {}).filter((event) => event.panic === true).length,
        0
      );
      setPanicCount(count);
    }, (error) => {
      console.error('Unable to count panic telemetry events:', error);
    });
    return () => { off1(); off2(); off3(); };
  }, []);

  return (
    <div>
      <h1 style={{ color: THEME.colors.accent, marginTop: 0 }}>Admin Dashboard</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
        <Tile title="Soldiers records" value={soldiersCount} />
        <Tile title="Equipment records" value={equipmentCount} />
        <Tile title="Panic log entries" value={panicCount} />
      </div>
    </div>
  );
};