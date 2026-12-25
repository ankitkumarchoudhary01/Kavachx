import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { THEME } from '../../config/theme';
import { useAuth } from '../../hooks/useAuth';
import { LogIn, LogOut, Settings, Bell, ShieldCheck, Radio } from 'lucide-react';

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const { role, signOut } = useAuth();
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const authenticated = role !== null;

  const handleSignOut = async () => {
    setSignOutError(null);
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login');
    } catch (error) {
      console.error('Unable to sign out:', error);
      setSignOutError('Sign out failed. Please retry.');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header
      style={{
        backgroundColor: 'rgba(8, 17, 31, 0.96)',
        borderBottom: `1px solid ${THEME.colors.border}`,
        padding: '10px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        backdropFilter: 'blur(14px)',
        position: 'relative',
        zIndex: 30,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 38,
            height: 38,
            display: 'grid',
            placeItems: 'center',
            border: `1px solid ${THEME.colors.accent}`,
            color: THEME.colors.accent,
            background: 'rgba(94, 215, 245, 0.07)',
            clipPath: 'polygon(18% 0, 82% 0, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0 82%, 0 18%)',
          }}
        >
          <ShieldCheck size={21} />
        </div>
        <div>
          <div style={{ color: THEME.colors.accent, fontWeight: 900, letterSpacing: '0.14em', fontSize: 13 }}>
            KAVACH-X
          </div>
          <div style={{ color: THEME.colors.textSecondary, fontSize: 11, marginTop: 2 }}>
            FIELD INTELLIGENCE / PERSONNEL SECURITY
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            height: 36,
            padding: '0 10px',
            border: `1px solid ${THEME.colors.border}`,
            color: authenticated ? THEME.colors.safe : THEME.colors.high,
            background: authenticated ? 'rgba(52, 211, 153, 0.04)' : `${THEME.colors.high}0A`,
            fontSize: 11,
            letterSpacing: '0.08em',
          }}
        >
          <Radio size={13} />
          {role === 'admin' ? 'ADMIN SESSION' : role === 'operator' ? 'OPERATOR SESSION' : 'AUTH REQUIRED'}
        </div>
        {role === 'admin' && (
          <button
            type="button"
            onClick={() => navigate('/admin')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 10px',
              border: `1px solid ${THEME.colors.accent}`,
              borderRadius: 6,
              background: 'rgba(94, 215, 245, 0.08)',
              color: THEME.colors.accent,
              fontSize: 12,
              fontWeight: 800,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            <ShieldCheck size={15} />
            Admin Panel
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate('/settings')}
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: THEME.colors.text,
          }}
          title="Settings"
        >
          <Settings />
        </button>

        <button
          type="button"
          onClick={() => navigate('/alerts')}
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: THEME.colors.text,
          }}
          title="Alerts"
        >
          <Bell />
        </button>

        {!authenticated ? (
          <button
            type="button"
            onClick={() => navigate('/admin/login')}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: THEME.colors.text,
            }}
            title="Sign In"
          >
            <LogIn />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: THEME.colors.text,
            }}
            title="Sign Out"
          >
            <LogOut />
          </button>
        )}
        {signOutError && <span role="alert" style={{ color: THEME.colors.critical, fontSize: 11 }}>{signOutError}</span>}
      </div>
    </header>
  );
};