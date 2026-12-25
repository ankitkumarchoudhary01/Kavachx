import React, { useEffect, useState } from 'react';
import { THEME } from '../../config/theme';
import { adminPaths, rtdb } from '../rtdb';

export const AdminExport: React.FC = () => {
  const [list, setList] = useState<Record<string, any>>({});

  useEffect(() => {
    const off = rtdb.onValue(rtdb.ref(adminPaths.soldiers), (s) => setList(s.val() || {}));
    return () => off();
  }, []);

  const toCSV = () => {
    const rows = Object.entries(list).map(([id, v]) => ({
      id,
      name: v?.name ?? '',
      rank: v?.rank ?? '',
      unit: v?.unit ?? '',
      deviceId: v?.deviceId ?? '',
    }));

    const header = ['id', 'name', 'rank', 'unit', 'deviceId'];
    const lines = [header.join(',')].concat(
      rows.map((r) => header.map((k) => JSON.stringify((r as any)[k] ?? '')).join(','))
    );

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'soldiers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <h1 style={{ color: THEME.colors.accent, marginTop: 0 }}>Export CSV</h1>
      <button
        type="button"
        onClick={toCSV}
        style={{
          padding: '10px 14px',
          borderRadius: 10,
          border: 'none',
          background: THEME.colors.accent,
          color: '#001018',
          fontWeight: 900,
          cursor: 'pointer',
        }}
      >
        Download soldiers.csv
      </button>
    </div>
  );
};