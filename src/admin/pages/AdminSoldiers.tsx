import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { THEME } from '../../config/theme';
import { adminPaths, rtdb } from '../rtdb';

type AdminSoldier = {
  name: string;
  age?: number;
  rank: string;
  unit: string;
  specialty?: string;
  assignment?: string;
  deviceId: string;
};

export const AdminSoldiers: React.FC = () => {
  const navigate = useNavigate();
  const [list, setList] = useState<Record<string, AdminSoldier>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const off = rtdb.onValue(rtdb.ref(adminPaths.soldiers), (s) => setList(s.val() || {}));
    return () => off();
  }, []);

  const del = async (id: string, soldier: AdminSoldier) => {
    if (!window.confirm(`Remove ${soldier.name} from the personnel roster?`)) return;

    setError(null);
    try {
      await rtdb.remove(rtdb.ref(`${adminPaths.soldiers}/${id}`));
    } catch (deleteError) {
      console.error('Unable to delete admin roster entry:', deleteError);
      setError('Unable to delete the roster entry. Check the administrator role and Firebase connection.');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h1 style={{ color: THEME.colors.accent, marginTop: 0 }}>Soldiers</h1>
        <button
          type="button"
          onClick={() => navigate('/admin/soldiers/new')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 14px',
            borderRadius: 10,
            border: 'none',
            background: THEME.colors.accent,
            color: '#001018',
            fontWeight: 900,
            cursor: 'pointer',
          }}
        >
          <UserPlus size={16} />
          Add Soldier
        </button>
      </div>
      {error && <p role="alert" style={{ color: THEME.colors.critical }}>{error}</p>}

      <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
        {Object.entries(list).map(([id, s]) => (
          <div
            key={id}
            style={{
              background: THEME.colors.surface,
              border: `1px solid ${THEME.colors.border}`,
              borderRadius: 12,
              padding: 12,
              display: 'flex',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontWeight: 900 }}>{s.name}</div>
              <div style={{ color: THEME.colors.textSecondary, fontSize: 13 }}>
                Age {s.age ?? 'not provided'} • {s.rank || 'Rank not provided'} • {s.unit || 'Unit not provided'} • deviceId: {s.deviceId}
              </div>
              {(s.specialty || s.assignment) && (
                <div style={{ color: THEME.colors.textSecondary, fontSize: 13 }}>
                  {[s.specialty, s.assignment].filter(Boolean).join(' • ')}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => void del(id, s)}
              style={{
                padding: '8px 12px',
                borderRadius: 10,
                border: `1px solid ${THEME.colors.border}`,
                background: `${THEME.colors.critical}22`,
                color: THEME.colors.critical,
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};