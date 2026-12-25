import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { THEME } from '../../config/theme';
import { useAuth } from '../../hooks/useAuth';

export const AdminLogin: React.FC = () => {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('test@admin.com');
  const [password, setPassword] = useState('admin@admin');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const authenticate = async (username: string, passphrase: string) => {
    setErr(null);
    setBusy(true);
    try {
      await signIn(username, passphrase);
      navigate('/', { replace: true });
    } catch (loginError) {
      setErr(loginError instanceof Error ? loginError.message : 'Sign-in failed. Check your connection and account.');
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void authenticate(email, password);
  };

  const demoLogin = () => {
    if (!import.meta.env.DEV) return;
    const demoEmail = import.meta.env.VITE_DEMO_EMAIL;
    const demoPassword = import.meta.env.VITE_DEMO_PASSWORD;
    if (!demoEmail || !demoPassword) {
      setErr('Configure VITE_DEMO_EMAIL and VITE_DEMO_PASSWORD in .env.development.local to use demo login.');
      return;
    }
    void authenticate(demoEmail, demoPassword);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: THEME.colors.background,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: 'min(420px, 100%)',
          background: THEME.colors.surface,
          border: `1px solid ${THEME.colors.border}`,
          borderRadius: 12,
          padding: 16,
        }}
      >
        <h2 style={{ color: THEME.colors.accent, margin: 0 }}>Secure Sign In</h2>
        <p style={{ color: THEME.colors.textSecondary }}>
          Sign in with an authorized operator or administrator account.
        </p>

        <form onSubmit={submit}>
          <label style={{ display: 'block', marginTop: 14, color: THEME.colors.textSecondary, fontSize: 13 }}>
            Email
            <input
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              required
              style={{
                display: 'block',
                width: '100%',
                marginTop: 6,
                padding: '12px',
                border: `1px solid ${THEME.colors.border}`,
                background: THEME.colors.surfaceLight,
                color: THEME.colors.text,
              }}
            />
          </label>
          <label style={{ display: 'block', marginTop: 12, color: THEME.colors.textSecondary, fontSize: 13 }}>
            Password
            <input
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              required
              style={{
                display: 'block',
                width: '100%',
                marginTop: 6,
                padding: '12px',
                border: `1px solid ${THEME.colors.border}`,
                background: THEME.colors.surfaceLight,
                color: THEME.colors.text,
              }}
            />
          </label>

          {err && <div role="alert" style={{ color: THEME.colors.critical, marginTop: 10 }}>{err}</div>}

          <button
            type="submit"
            disabled={busy}
            style={{
              width: '100%',
              marginTop: 16,
              padding: '12px',
              border: 'none',
              background: THEME.colors.accent,
              color: '#001018',
              fontWeight: 900,
              cursor: busy ? 'wait' : 'pointer',
              opacity: busy ? 0.7 : 1,
            }}
          >
            {busy ? 'Verifying…' : 'Sign in'}
          </button>
        </form>

        {import.meta.env.DEV && (
          <div style={{ marginTop: 16, borderTop: `1px solid ${THEME.colors.border}`, paddingTop: 16 }}>
            <button
              type="button"
              onClick={demoLogin}
              disabled={busy}
              style={{
                width: '100%',
                padding: '12px',
                border: `1px solid ${THEME.colors.accent}`,
                background: 'transparent',
                color: THEME.colors.accent,
                fontWeight: 800,
                cursor: busy ? 'wait' : 'pointer',
                opacity: busy ? 0.7 : 1,
              }}
            >
              Demo Login
            </button>
            <p style={{ color: THEME.colors.textSecondary, fontSize: 11, marginBottom: 0, textAlign: 'center' }}>
              Development only · uses a Firebase test account
            </p>
          </div>
        )}
      </div>
    </div>
  );
};