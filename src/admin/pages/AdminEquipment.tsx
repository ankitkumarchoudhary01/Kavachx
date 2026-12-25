import React, { useEffect, useState } from 'react';
import { THEME } from '../../config/theme';
import { adminPaths, rtdb } from '../rtdb';

type Equip = { name: string; status: 'ready' | 'faulty'; notes?: string };

export const AdminEquipment: React.FC = () => {
  const [list, setList] = useState<Record<string, Equip>>({});
  const [form, setForm] = useState<Equip>({ name: '', status: 'ready', notes: '' });

  useEffect(() => {
    const off = rtdb.onValue(rtdb.ref(adminPaths.equipment), (s) => setList(s.val() || {}));
    return () => off();
  }, []);

  const create = async () => {
    const r = rtdb.ref(adminPaths.equipment);
    const p = rtdb.push(r);
    await rtdb.set(p, form);
    setForm({ name: '', status: 'ready', notes: '' });
  };

  const del = async (id: string) => {
    await rtdb.remove(rtdb.ref(`${adminPaths.equipment}/${id}`));
  };

  return (
    <div>
      <h1 style={{ color: THEME.colors.accent, marginTop: 0 }}>Equipment</h1>

      <div style={{ background: THEME.colors.surface, border: `1px solid ${THEME.colors.border}`, borderRadius: 12, padding: 16 }}>
        <div style={{ fontWeight: 800, marginBottom: 10 }}>Add Equipment</div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 2fr', gap: 10 }}>
          <input
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="name"
            style={{ padding: 10, borderRadius: 10, border: `1px solid ${THEME.colors.border}`, background: THEME.colors.surfaceLight, color: THEME.colors.text }}
          />
          <select
            value={form.status}
            onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as Equip['status'] }))}
            style={{ padding: 10, borderRadius: 10, border: `1px solid ${THEME.colors.border}`, background: THEME.colors.surfaceLight, color: THEME.colors.text }}
          >
            <option value="ready">ready</option>
            <option value="faulty">faulty</option>
          </select>
          <input
            value={form.notes ?? ''}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="notes"
            style={{ padding: 10, borderRadius: 10, border: `1px solid ${THEME.colors.border}`, background: THEME.colors.surfaceLight, color: THEME.colors.text }}
          />
        </div>

        <button
          type="button"
          onClick={create}
          style={{ marginTop: 12, padding: '10px 14px', borderRadius: 10, border: 'none', background: THEME.colors.accent, color: '#001018', fontWeight: 900, cursor: 'pointer' }}
        >
          Add
        </button>
      </div>

      <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
        {Object.entries(list).map(([id, e]) => (
          <div key={id} style={{ background: THEME.colors.surface, border: `1px solid ${THEME.colors.border}`, borderRadius: 12, padding: 12, display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 900 }}>{e.name}</div>
              <div style={{ color: THEME.colors.textSecondary, fontSize: 13 }}>
                status: {e.status} {e.notes ? `• ${e.notes}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => del(id)}
              style={{ padding: '8px 12px', borderRadius: 10, border: `1px solid ${THEME.colors.border}`, background: `${THEME.colors.critical}22`, color: THEME.colors.critical, fontWeight: 900, cursor: 'pointer' }}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};