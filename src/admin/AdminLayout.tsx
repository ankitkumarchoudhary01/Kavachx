import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { THEME } from '../config/theme';
import { useAuth } from '../hooks/useAuth';

const nav = [
  { to: '/admin', label: 'Dashboard' },
  { to: '/admin/live', label: 'Live Feed' },
  { to: '/admin/soldiers', label: 'Soldiers' },
  { to: '/admin/soldiers/new', label: 'Add Soldier' },
  { to: '/admin/equipment', label: 'Equipment' },
  { to: '/admin/settings', label: 'Settings' },
  { to: '/admin/panic-logs', label: 'Panic Logs' },
  { to: '/admin/map', label: 'Map' },
  { to: '/admin/export', label: 'Export CSV' },
];

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const logout = async () => {
    setLogoutError(null);
    try {
      await signOut();
      navigate('/login');
    } catch (error) {
      console.error('Unable to sign out from the admin panel:', error);
      setLogoutError('Sign out failed. Please retry.');
    }
  };

  return (
    <div
      style={{
        backgroundColor: THEME.colors.background,
        color: THEME.colors.text,
        minHeight: '100vh',
      }}
    >
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <aside
          style={{
            width: 260,
            borderRight: `1px solid ${THEME.colors.border}`,
            backgroundColor: THEME.colors.background,
            position: 'sticky',
            top: 0,
            height: '100vh',
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: 10,
              border: `1px solid ${THEME.colors.border}`,
              background: THEME.colors.surface,
              color: THEME.colors.accent,
              fontWeight: 900,
              cursor: 'pointer',
              marginBottom: 12,
              textAlign: 'left',
            }}
            title="Back to main dashboard"
          >
            ← Main Dashboard
          </button>

          <div style={{ fontWeight: 900, color: THEME.colors.accent, marginBottom: 12 }}>
            Admin Panel
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, overflowY: 'auto' }}>
            {nav.map((i) => (
              <NavLink
                key={i.to}
                to={i.to}
                end={i.to === '/admin'}
                style={({ isActive }) => ({
                  padding: '10px 12px',
                  borderRadius: 10,
                  textDecoration: 'none',
                  color: isActive ? THEME.colors.accent : THEME.colors.text,
                  background: isActive ? THEME.colors.surfaceLight : 'transparent',
                  borderLeft: isActive ? `3px solid ${THEME.colors.accent}` : '3px solid transparent',
                })}
              >
                {i.label}
              </NavLink>
            ))}
          </nav>

          {logoutError && <p role="alert" style={{ color: THEME.colors.critical, fontSize: 12 }}>{logoutError}</p>}
          <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
            <button
              type="button"
              onClick={() => navigate('/')}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: `1px solid ${THEME.colors.border}`,
                background: THEME.colors.surfaceLight,
                color: THEME.colors.text,
                cursor: 'pointer',
                fontWeight: 800,
              }}
            >
              Back to Main App
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: `1px solid ${THEME.colors.border}`,
                background: `${THEME.colors.critical}22`,
                color: THEME.colors.critical,
                cursor: 'pointer',
                fontWeight: 900,
              }}
            >
              Logout
            </button>
          </div>
        </aside>

        <main style={{ flex: 1, padding: 20 }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};