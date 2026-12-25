import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
} from 'framer-motion';
import { useEffect, useState } from 'react';
import { AuthProvider } from './contexts/AuthProvider';
import { THEME } from './config/theme';
import { useAuth } from './hooks/useAuth';

import { SoldierHealthDashboard } from './pages/SoldierHealthDashboard';
import { HealthAlerts } from './pages/HealthAlerts';
import { SoldierDetail } from './pages/SoldierDetail';
import { Analytics } from './pages/Analytics';
import { Settings } from './pages/Settings';
import { HealthForecasts } from './pages/HealthForecasts';

import { PanicAlertOverlay } from './components/panic/PanicAlertOverlay';

// Admin
import { AdminProtectedRoute } from './admin/AdminProtectedRoute';
import { AdminLayout } from './admin/AdminLayout';
import { AdminLogin } from './admin/pages/AdminLogin';
import { AdminDashboard } from './admin/pages/AdminDashboard';
import { AdminLiveFeed } from './admin/pages/AdminLiveFeed';
import { AdminSoldiers } from './admin/pages/AdminSoldiers';
import { AdminAddSoldier } from './admin/pages/AdminAddSoldier';
import { AdminEquipment } from './admin/pages/AdminEquipment';
import { AdminSettings } from './admin/pages/AdminSettings';
import { AdminPanicLogs } from './admin/pages/AdminPanicLogs';
import { AdminMap } from './admin/pages/AdminMap';
import { AdminExport } from './admin/pages/AdminExport';
import { RequireAuth } from './router/RequireAuth';

function RouteProgress() {
  const progress = useMotionValue(0);
  const [percent, setPercent] = useState(0);
  const [visible, setVisible] = useState(true);

  useMotionValueEvent(progress, 'change', (latest) => {
    setPercent(Math.round(latest * 100));
  });

  useEffect(() => {
    const controls = animate(progress, 1, {
      duration: 0.72,
      ease: [0.22, 1, 0.36, 1],
    });
    const hideTimer = window.setTimeout(() => setVisible(false), 900);

    return () => {
      controls.stop();
      window.clearTimeout(hideTimer);
    };
  }, [progress]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="route-progress"
          role="progressbar"
          aria-label="Page transition progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          style={{
            position: 'fixed',
            inset: '0 0 auto',
            height: 3,
            zIndex: 100000,
            pointerEvents: 'none',
            background: 'rgba(94, 215, 245, 0.12)',
          }}
        >
          <motion.div
            style={{
              width: '100%',
              height: '100%',
              originX: 0,
              scaleX: progress,
              background: `linear-gradient(90deg, ${THEME.colors.accent}, ${THEME.colors.safe})`,
              boxShadow: `0 0 12px ${THEME.colors.accent}`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: 9,
              right: 12,
              padding: '4px 8px',
              border: `1px solid ${THEME.colors.border}`,
              background: 'rgba(8, 17, 31, 0.94)',
              color: THEME.colors.accent,
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.1em',
            }}
          >
            ROUTE LOAD {percent}%
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <>
      <RouteProgress key={location.pathname} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10, filter: 'blur(3px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -6, filter: 'blur(2px)' }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          style={{ minHeight: '100vh' }}
        >
          <Routes location={location}>
            <Route path="/login" element={<AdminLogin />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route element={<RequireAuth />}>
              <Route path="/" element={<SoldierHealthDashboard />} />
              <Route path="/alerts" element={<HealthAlerts />} />
              <Route path="/health-forecasts" element={<HealthForecasts />} />
              <Route path="/soldier/:id" element={<SoldierDetail />} />
              <Route path="/analytics" element={<Analytics mode="overview" />} />
              <Route path="/analytics/health" element={<Analytics mode="health" />} />
              <Route path="/analytics/alerts" element={<Analytics mode="alerts" />} />
              <Route path="/analytics/equipment" element={<Analytics mode="equipment" />} />
              <Route path="/analytics/units" element={<Analytics mode="units" />} />
              <Route path="/settings" element={<Settings />} />

              <Route
                path="/admin"
                element={
                  <AdminProtectedRoute>
                    <AdminLayout />
                  </AdminProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="live" element={<AdminLiveFeed />} />
                <Route path="soldiers/new" element={<AdminAddSoldier />} />
                <Route path="soldiers" element={<AdminSoldiers />} />
                <Route path="equipment" element={<AdminEquipment />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="panic-logs" element={<AdminPanicLogs />} />
                <Route path="map" element={<AdminMap />} />
                <Route path="export" element={<AdminExport />} />
              </Route>
            </Route>
          </Routes>
        </motion.div>
      </AnimatePresence>
    </>
  );
}

function PanicAlertGate() {
  const { user, role, loading } = useAuth();
  return !loading && user && role ? <PanicAlertOverlay /> : null;
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <PanicAlertGate />
        <AnimatedRoutes />
      </Router>
    </AuthProvider>
  );
}