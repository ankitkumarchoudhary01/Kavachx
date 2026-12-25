import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export const AdminProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role, loading } = useAuth();
  if (loading) return <div role="status">Verifying administrator access…</div>;
  if (role !== 'admin') return <Navigate to="/login" replace />;
  return <>{children}</>;
};