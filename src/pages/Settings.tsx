import { useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Bell,
  Check,
  ChevronRight,
  Clock3,
  LockKeyhole,
  Save,
  Shield,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { THEME } from '../config/theme';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';
import { useAuth } from '../hooks/useAuth';

type SettingsTab = 'alerts' | 'notifications' | 'system' | 'account';
type NumericSettingKey =
  | 'heartRateHigh'
  | 'heartRateLow'
  | 'tempHigh'
  | 'tempLow'
  | 'o2Low'
  | 'bpSystolicHigh'
  | 'bpDiastolicHigh'
  | 'hydrationLow'
  | 'fatigueLevelHigh'
  | 'refreshRate'
  | 'alertTimeout';
type NotificationKey = 'emailAlerts' | 'pushNotifications' | 'soundEnabled' | 'vibrationEnabled';

const initialSettings = {
  heartRateHigh: 110,
  heartRateLow: 50,
  tempHigh: 39,
  tempLow: 36,
  o2Low: 95,
  bpSystolicHigh: 140,
  bpDiastolicHigh: 90,
  hydrationLow: 40,
  fatigueLevelHigh: 80,
  emailAlerts: true,
  pushNotifications: true,
  soundEnabled: true,
  vibrationEnabled: true,
  refreshRate: 3000,
  alertTimeout: 30,
};

const tabs: Array<{ id: SettingsTab; label: string; description: string; icon: typeof Shield }> = [
  { id: 'alerts', label: 'Alert thresholds', description: 'Vitals & readiness', icon: Activity },
  { id: 'notifications', label: 'Notifications', description: 'Delivery preferences', icon: Bell },
  { id: 'system', label: 'System behavior', description: 'Refresh & timing', icon: SlidersHorizontal },
  { id: 'account', label: 'Admin access', description: 'Session controls', icon: Shield },
];

const tabContent: Record<SettingsTab, { eyebrow: string; title: string; description: string }> = {
  alerts: {
    eyebrow: 'HEALTH POLICY',
    title: 'Alert thresholds',
    description: 'Set the values used as visual warning references in this dashboard.',
  },
  notifications: {
    eyebrow: 'SIGNAL DELIVERY',
    title: 'Notification preferences',
    description: 'Choose which alert channels are enabled for this interface.',
  },
  system: {
    eyebrow: 'CLIENT BEHAVIOR',
    title: 'System behavior',
    description: 'Configure local refresh and alert timing preferences.',
  },
  account: {
    eyebrow: 'ACCESS CONTROL',
    title: 'Administrator session',
    description: 'Review the current browser session and open admin controls.',
  },
};

const thresholdFields: Array<{
  key: NumericSettingKey;
  label: string;
  description: string;
  unit: string;
  direction: 'HIGH' | 'LOW';
  max: number;
  step?: number;
}> = [
  { key: 'heartRateHigh', label: 'Heart rate high', description: 'Elevated pulse warning', unit: 'bpm', direction: 'HIGH', max: 180 },
  { key: 'heartRateLow', label: 'Heart rate low', description: 'Low pulse warning', unit: 'bpm', direction: 'LOW', max: 100 },
  { key: 'tempHigh', label: 'Temperature high', description: 'Heat stress warning', unit: '°C', direction: 'HIGH', max: 43, step: 0.1 },
  { key: 'tempLow', label: 'Temperature low', description: 'Low body temperature', unit: '°C', direction: 'LOW', max: 40, step: 0.1 },
  { key: 'o2Low', label: 'Blood oxygen', description: 'Oxygen saturation minimum', unit: '%', direction: 'LOW', max: 100 },
  { key: 'bpSystolicHigh', label: 'Systolic pressure', description: 'Upper blood pressure limit', unit: 'mmHg', direction: 'HIGH', max: 200 },
  { key: 'bpDiastolicHigh', label: 'Diastolic pressure', description: 'Lower blood pressure limit', unit: 'mmHg', direction: 'HIGH', max: 140 },
  { key: 'hydrationLow', label: 'Hydration', description: 'Hydration level minimum', unit: '%', direction: 'LOW', max: 100 },
  { key: 'fatigueLevelHigh', label: 'Fatigue', description: 'Fatigue level maximum', unit: '%', direction: 'HIGH', max: 100 },
];

const notificationOptions: Array<{ key: NotificationKey; label: string; detail: string; icon: typeof Bell }> = [
  { key: 'pushNotifications', label: 'Push notifications', detail: 'Show browser-level alert notifications', icon: Bell },
  { key: 'emailAlerts', label: 'Email alerts', detail: 'Send a copy to the configured response address', icon: Shield },
  { key: 'soundEnabled', label: 'Audible alarm', detail: 'Play a tone for high-priority events', icon: Volume2 },
  { key: 'vibrationEnabled', label: 'Vibration feedback', detail: 'Use device vibration where supported', icon: Activity },
];

function SettingField({
  label,
  description,
  unit,
  direction,
  value,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  description: string;
  unit: string;
  direction: 'HIGH' | 'LOW';
  value: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="intel-panel p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="font-semibold" style={{ color: THEME.colors.text }}>{label}</div>
          <div className="mt-1 text-xs" style={{ color: THEME.colors.textSecondary }}>{description}</div>
        </div>
        <span
          className="border px-2 py-1 text-[9px] font-bold tracking-[0.12em]"
          style={{
            color: direction === 'HIGH' ? THEME.colors.high : THEME.colors.accent,
            borderColor: `${direction === 'HIGH' ? THEME.colors.high : THEME.colors.accent}55`,
          }}
        >
          {direction}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <input
          aria-label={label}
          type="range"
          min={0}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="min-w-0 flex-1"
          style={{ accentColor: THEME.colors.accent }}
        />
        <label className="flex w-[104px] items-center border px-2">
          <input
            aria-label={`${label} value`}
            type="number"
            min={0}
            max={max}
            step={step}
            value={value}
            onChange={(event) => onChange(Number(event.target.value))}
            className="w-full bg-transparent py-2 text-right text-sm font-bold outline-none"
            style={{ color: THEME.colors.accent }}
          />
          <span className="ml-1 text-xs" style={{ color: THEME.colors.textSecondary }}>{unit}</span>
        </label>
      </div>
    </div>
  );
}

function SwitchRow({
  label,
  detail,
  icon,
  enabled,
  onToggle,
}: {
  label: string;
  detail: string;
  icon: ReactNode;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border p-4"
      style={{ borderColor: THEME.colors.border, background: THEME.colors.surface }}>
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center border"
          style={{ borderColor: THEME.colors.border, background: THEME.colors.surfaceLight, color: THEME.colors.accent }}>
          {icon}
        </div>
        <div>
          <div className="text-sm font-semibold" style={{ color: THEME.colors.text }}>{label}</div>
          <div className="mt-1 text-xs" style={{ color: THEME.colors.textSecondary }}>{detail}</div>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={label}
        onClick={onToggle}
        className="relative h-6 w-11 shrink-0 border transition-colors"
        style={{
          borderColor: enabled ? THEME.colors.accent : THEME.colors.border,
          background: enabled ? `${THEME.colors.accent}30` : THEME.colors.background,
        }}
      >
        <motion.span
          animate={{ x: enabled ? 20 : 2 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          className="absolute left-0 top-[3px] h-4 w-4"
          style={{ background: enabled ? THEME.colors.accent : THEME.colors.textSecondary }}
        />
      </button>
    </div>
  );
}

export function Settings() {
  const navigate = useNavigate();
  const { role, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>('alerts');
  const [saved, setSaved] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [settings, setSettings] = useState(initialSettings);
  const authed = role === 'admin';
  const content = tabContent[activeTab];

  const updateNumber = (key: NumericSettingKey, value: number) => {
    setSaved(false);
    setSettings((current) => ({ ...current, [key]: Number.isFinite(value) ? value : 0 }));
  };

  const toggleNotification = (key: NotificationKey) => {
    setSaved(false);
    setSettings((current) => ({ ...current, [key]: !current[key] }));
  };

  const handleSave = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2400);
  };

  const logout = async () => {
    setSignOutError(null);
    try {
      await signOut();
      navigate('/login');
    } catch (error) {
      console.error('Unable to sign out from settings:', error);
      setSignOutError('Sign out failed. Please retry.');
    }
  };

  return (
    <div style={{ backgroundColor: THEME.colors.background, minHeight: '100vh', color: THEME.colors.text }}>
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="intel-grid min-w-0 flex-1 overflow-auto">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
            className="p-5 lg:p-8"
          >
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="mb-2 text-[10px] tracking-[0.2em]" style={{ color: THEME.colors.textSecondary }}>
                  CONFIGURATION / CONTROL PROFILE
                </div>
                <h1 className="text-2xl font-bold lg:text-3xl" style={{ color: THEME.colors.accent }}>
                  System Settings
                </h1>
                <p className="mt-2 text-sm" style={{ color: THEME.colors.textSecondary }}>
                  Configure local alert preferences, interface behavior, and administrator access.
                </p>
              </div>
              <div className="flex items-center gap-2 border px-3 py-2 text-xs tracking-[0.1em]"
                style={{ borderColor: THEME.colors.border, background: THEME.colors.surface, color: authed ? THEME.colors.safe : THEME.colors.textSecondary }}>
                <LockKeyhole size={14} />
                {authed ? 'ADMIN SESSION ACTIVE' : 'LOCAL CONFIGURATION'}
              </div>
            </div>

            <div
              className="mb-5 flex items-start gap-3 border-l-2 px-4 py-3 text-sm"
              style={{ borderColor: THEME.colors.high, background: `${THEME.colors.high}0A`, color: THEME.colors.textSecondary }}
            >
              <Shield size={17} style={{ color: THEME.colors.high, flexShrink: 0, marginTop: 1 }} />
              <span>
                These controls are currently local interface preferences. Threshold edits do not update Firebase or the prediction service.
              </span>
            </div>
            {signOutError && <p role="alert" style={{ color: THEME.colors.critical }}>{signOutError}</p>}

            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[270px_minmax(0,1fr)]">
              <aside className="intel-panel p-3 xl:sticky xl:top-4">
                <div className="px-3 pb-3 pt-2 text-[10px] font-semibold tracking-[0.18em]"
                  style={{ color: THEME.colors.textSecondary }}>
                  CONTROL MODULES
                </div>
                <nav aria-label="Settings sections" className="space-y-1">
                  {tabs.map((tab) => {
                    const TabIcon = tab.icon;
                    const selected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-current={selected ? 'page' : undefined}
                        onClick={() => {
                          setActiveTab(tab.id);
                          setSaved(false);
                        }}
                        className="flex w-full items-center gap-3 border-l-2 px-3 py-3 text-left"
                        style={{
                          borderLeftColor: selected ? THEME.colors.accent : 'transparent',
                          background: selected ? `${THEME.colors.accent}10` : 'transparent',
                          color: selected ? THEME.colors.accent : THEME.colors.textSecondary,
                        }}
                      >
                        <TabIcon size={17} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{tab.label}</span>
                          <span className="mt-1 block text-[11px]" style={{ color: THEME.colors.textSecondary }}>
                            {tab.description}
                          </span>
                        </span>
                        {selected && <ChevronRight size={15} />}
                      </button>
                    );
                  })}
                </nav>
                <div className="mt-4 border-t px-3 pt-3 text-[10px] tracking-[0.12em]"
                  style={{ borderColor: THEME.colors.border, color: THEME.colors.textSecondary }}>
                  PROFILE STATUS
                  <div className="mt-2 flex items-center gap-2 text-xs" style={{ color: THEME.colors.safe }}>
                    <span className="h-1.5 w-1.5" style={{ background: THEME.colors.safe }} />
                    READY TO CONFIGURE
                  </div>
                </div>
              </aside>

              <section className="intel-panel min-w-0 p-4 sm:p-6">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.18 }}
                  >
                    <div className="mb-5 border-b pb-4" style={{ borderColor: THEME.colors.border }}>
                      <div className="text-[10px] font-semibold tracking-[0.18em]" style={{ color: THEME.colors.textSecondary }}>
                        {content.eyebrow}
                      </div>
                      <h2 className="mt-2 text-xl font-bold" style={{ color: THEME.colors.text }}>{content.title}</h2>
                      <p className="mt-1 text-sm" style={{ color: THEME.colors.textSecondary }}>{content.description}</p>
                    </div>

                    {activeTab === 'alerts' && (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {thresholdFields.map((field) => (
                          <SettingField
                            key={field.key}
                            label={field.label}
                            description={field.description}
                            unit={field.unit}
                            direction={field.direction}
                            max={field.max}
                            step={field.step}
                            value={settings[field.key]}
                            onChange={(value) => updateNumber(field.key, value)}
                          />
                        ))}
                      </div>
                    )}

                    {activeTab === 'notifications' && (
                      <div className="space-y-3">
                        {notificationOptions.map((option) => {
                          const OptionIcon = option.icon;
                          return (
                            <SwitchRow
                              key={option.key}
                              label={option.label}
                              detail={option.detail}
                              icon={<OptionIcon size={18} />}
                              enabled={settings[option.key]}
                              onToggle={() => toggleNotification(option.key)}
                            />
                          );
                        })}
                      </div>
                    )}

                    {activeTab === 'system' && (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="intel-panel p-5">
                          <div className="mb-4 flex items-center gap-3">
                            <Clock3 size={19} style={{ color: THEME.colors.accent }} />
                            <div>
                              <div className="font-semibold">Dashboard refresh</div>
                              <div className="mt-1 text-xs" style={{ color: THEME.colors.textSecondary }}>
                                Refresh interval for live data views
                              </div>
                            </div>
                          </div>
                          <label className="flex items-center border px-3"
                            style={{ borderColor: THEME.colors.border, background: THEME.colors.surface }}>
                            <input
                              type="number"
                              min={500}
                              max={60000}
                              step={500}
                              value={settings.refreshRate}
                              onChange={(event) => updateNumber('refreshRate', Number(event.target.value))}
                              className="w-full bg-transparent py-3 text-sm outline-none"
                              style={{ color: THEME.colors.text }}
                              aria-label="Dashboard refresh interval in milliseconds"
                            />
                            <span className="text-xs" style={{ color: THEME.colors.textSecondary }}>ms</span>
                          </label>
                        </div>
                        <div className="intel-panel p-5">
                          <div className="mb-4 flex items-center gap-3">
                            <Activity size={19} style={{ color: THEME.colors.high }} />
                            <div>
                              <div className="font-semibold">Alert display duration</div>
                              <div className="mt-1 text-xs" style={{ color: THEME.colors.textSecondary }}>
                                Preferred timeout for non-critical alerts
                              </div>
                            </div>
                          </div>
                          <label className="flex items-center border px-3"
                            style={{ borderColor: THEME.colors.border, background: THEME.colors.surface }}>
                            <input
                              type="number"
                              min={5}
                              max={300}
                              value={settings.alertTimeout}
                              onChange={(event) => updateNumber('alertTimeout', Number(event.target.value))}
                              className="w-full bg-transparent py-3 text-sm outline-none"
                              style={{ color: THEME.colors.text }}
                              aria-label="Alert display duration in seconds"
                            />
                            <span className="text-xs" style={{ color: THEME.colors.textSecondary }}>sec</span>
                          </label>
                        </div>
                        <div className="border p-4 text-xs md:col-span-2"
                          style={{ borderColor: THEME.colors.border, color: THEME.colors.textSecondary }}>
                          Changes here describe client preferences only. Current sensor subscriptions continue to use their existing refresh behavior.
                        </div>
                      </div>
                    )}

                    {activeTab === 'account' && (
                      <div className="space-y-4">
                        <div className="intel-panel flex flex-wrap items-center justify-between gap-4 p-5">
                          <div className="flex items-center gap-4">
                            <div className="grid h-12 w-12 place-items-center border"
                              style={{
                                borderColor: authed ? `${THEME.colors.safe}66` : THEME.colors.border,
                                color: authed ? THEME.colors.safe : THEME.colors.textSecondary,
                                background: authed ? `${THEME.colors.safe}12` : THEME.colors.surfaceLight,
                              }}>
                              <LockKeyhole size={21} />
                            </div>
                            <div>
                              <div className="font-semibold" style={{ color: THEME.colors.text }}>Browser admin session</div>
                              <div className="mt-1 text-sm" style={{ color: THEME.colors.textSecondary }}>
                                {authed ? 'Admin UI access is marked active in this browser.' : 'No admin UI session is currently active.'}
                              </div>
                            </div>
                          </div>
                          <span className="border px-3 py-1 text-[10px] font-bold tracking-[0.12em]"
                            style={{
                              borderColor: authed ? `${THEME.colors.safe}66` : THEME.colors.border,
                              color: authed ? THEME.colors.safe : THEME.colors.textSecondary,
                            }}>
                            {authed ? 'ACTIVE' : 'SIGNED OUT'}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: THEME.colors.textSecondary }}>
                          This status reflects the frontend session flag only; it is not a substitute for Firebase authentication or database authorization.
                        </p>
                        <div className="flex flex-wrap gap-3">
                          {!authed ? (
                            <button
                              type="button"
                              onClick={() => navigate('/admin/login')}
                              className="border px-4 py-2 text-sm font-semibold"
                              style={{ borderColor: THEME.colors.accent, background: `${THEME.colors.accent}14`, color: THEME.colors.accent }}
                            >
                              Go to admin login
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => navigate('/admin')}
                                className="border px-4 py-2 text-sm font-semibold"
                                style={{ borderColor: THEME.colors.accent, background: `${THEME.colors.accent}14`, color: THEME.colors.accent }}
                              >
                                Open admin panel
                              </button>
                              <button
                                type="button"
                                onClick={logout}
                                className="border px-4 py-2 text-sm font-semibold"
                                style={{ borderColor: `${THEME.colors.critical}66`, color: THEME.colors.critical }}
                              >
                                Sign out
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                {activeTab !== 'account' && (
                  <div className="mt-6 flex flex-wrap items-center gap-3 border-t pt-5"
                    style={{ borderColor: THEME.colors.border }}>
                    <button
                      type="button"
                      onClick={handleSave}
                      className="flex items-center gap-2 border px-4 py-2.5 text-sm font-bold"
                      style={{ borderColor: THEME.colors.accent, background: `${THEME.colors.accent}18`, color: THEME.colors.accent }}
                    >
                      <Save size={16} />
                      Apply settings
                    </button>
                    <AnimatePresence>
                      {saved && (
                        <motion.span
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0 }}
                          className="inline-flex items-center gap-1.5 text-sm"
                          style={{ color: THEME.colors.safe }}
                        >
                          <Check size={15} />
                          Applied for this session
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </section>
            </div>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
