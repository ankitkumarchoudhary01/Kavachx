import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { THEME } from '../config/theme';

export function RequireAuth() {
  const { user, role, loading, error } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: THEME.colors.text }}>
        Verifying operator access…
      </div>
    );
  }

  if (!user || !role) {
    return <Navigate to="/login" replace />;
  }

  if (error) {
    return <div role="alert" style={{ color: THEME.colors.critical }}>{error}</div>;
  }

  return <Outlet />;
}
