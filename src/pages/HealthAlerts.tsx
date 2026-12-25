import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCheck,
  CircleDot,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { THEME } from '../config/theme';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';
import type { AlertSeverity, HealthAlert } from '../types/alerts';
import { AlertCard } from '../components/soldier/AlertCard';

type AlertStatusFilter = 'open' | 'acknowledged' | 'all';
type SeverityFilter = 'all' | AlertSeverity;

const seedAlerts = (): HealthAlert[] => [
  {
    id: 'a1',
    soldierId: '3',
    soldierName: 'Michael Chen',
    unit: 'Alpha Squad',
    type: 'temperature',
    severity: 'critical',
    message: 'Body temperature above safe threshold (possible heat injury)',
    value: 'Temp 39.5°C',
    timestamp: new Date(Date.now() - 2 * 60 * 1000),
    acknowledged: false,
  },
  {
    id: 'a2',
    soldierId: '2',
    soldierName: 'Maria Johnson',
    unit: 'Bravo Squad',
    type: 'heart_rate',
    severity: 'high',
    message: 'Elevated heart rate sustained',
    value: 'HR 105 bpm',
    timestamp: new Date(Date.now() - 6 * 60 * 1000),
    acknowledged: false,
  },
  {
    id: 'a3',
    soldierId: '3',
    soldierName: 'Michael Chen',
    unit: 'Alpha Squad',
    type: 'oxygen',
    severity: 'high',
    message: 'Blood oxygen below recommended level',
    value: 'SpO₂ 93%',
    timestamp: new Date(Date.now() - 9 * 60 * 1000),
    acknowledged: false,
  },
  {
    id: 'a4',
    soldierId: '2',
    soldierName: 'Maria Johnson',
    unit: 'Bravo Squad',
    type: 'hydration',
    severity: 'medium',
    message: 'Hydration trending low',
    value: 'Hydration 45%',
    timestamp: new Date(Date.now() - 14 * 60 * 1000),
    acknowledged: true,
  },
];

const severityColors: Record<AlertSeverity, string> = {
  critical: THEME.colors.critical,
  high: THEME.colors.high,
  medium: THEME.colors.medium,
  low: THEME.colors.accent,
};

function SummaryCard({
  label,
  value,
  note,
  color,
  icon,
}: {
  label: string;
  value: number;
  note: string;
  color: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="intel-panel p-4">
      <div className="flex items-center justify-between">
        <span className="text-[10px] tracking-[0.15em]" style={{ color: THEME.colors.textSecondary }}>{label}</span>
        <span style={{ color }}>{icon}</span>
      </div>
      <div className="mt-3 text-3xl font-bold" style={{ color }}>{value}</div>
      <div className="mt-1 text-xs" style={{ color: THEME.colors.textSecondary }}>{note}</div>
    </div>
  );
}

export function HealthAlerts() {
  const [alerts, setAlerts] = useState<HealthAlert[]>(seedAlerts());
  const [statusFilter, setStatusFilter] = useState<AlertStatusFilter>('open');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [search, setSearch] = useState('');

  const counts = useMemo(() => ({
    open: alerts.filter((alert) => !alert.acknowledged).length,
    critical: alerts.filter((alert) => alert.severity === 'critical' && !alert.acknowledged).length,
    high: alerts.filter((alert) => alert.severity === 'high' && !alert.acknowledged).length,
    acknowledged: alerts.filter((alert) => alert.acknowledged).length,
  }), [alerts]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return alerts
      .filter((alert) => {
        if (statusFilter === 'open' && alert.acknowledged) return false;
        if (statusFilter === 'acknowledged' && !alert.acknowledged) return false;
        if (severityFilter !== 'all' && alert.severity !== severityFilter) return false;
        if (!query) return true;
        return [
          alert.soldierName,
          alert.soldierId,
          alert.unit,
          alert.message,
          alert.value,
          alert.type.replace('_', ' '),
        ].some((field) => field.toLowerCase().includes(query));
      })
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [alerts, search, severityFilter, statusFilter]);

  const acknowledge = (id: string) => {
    setAlerts((previous) => previous.map((alert) => (
      alert.id === id ? { ...alert, acknowledged: true } : alert
    )));
  };

  const statusTabs: Array<{ value: AlertStatusFilter; label: string; count: number }> = [
    { value: 'open', label: 'Open queue', count: counts.open },
    { value: 'acknowledged', label: 'Acknowledged', count: counts.acknowledged },
    { value: 'all', label: 'All events', count: alerts.length },
  ];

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
                  OPERATIONS / INCIDENT RESPONSE
                </div>
                <h1 className="text-2xl font-bold lg:text-3xl" style={{ color: THEME.colors.accent }}>
                  Health Alert Desk
                </h1>
                <p className="mt-2 text-sm" style={{ color: THEME.colors.textSecondary }}>
                  Triage personnel health events and track acknowledgement status.
                </p>
              </div>
              <div
                className="flex items-center gap-2 border px-3 py-2 text-xs tracking-[0.08em]"
                style={{ borderColor: `${THEME.colors.high}55`, background: `${THEME.colors.high}0A`, color: THEME.colors.high }}
              >
                <CircleDot size={14} />
                DEMO ALERT FEED
              </div>
            </div>

            <div
              className="mb-5 flex items-start gap-3 border-l-2 px-4 py-3 text-sm"
              style={{ borderColor: THEME.colors.high, background: `${THEME.colors.high}0A`, color: THEME.colors.textSecondary }}
            >
              <ShieldAlert size={18} style={{ color: THEME.colors.high, flexShrink: 0, marginTop: 1 }} />
              <span>
                Sample alert records for interface preview. Acknowledgements currently remain in page memory and are not persisted to Firebase.
              </span>
            </div>

            <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard label="OPEN EVENTS" value={counts.open} note="Awaiting acknowledgement" color={THEME.colors.accent} icon={<Activity size={17} />} />
              <SummaryCard label="CRITICAL / OPEN" value={counts.critical} note="Requires immediate review" color={THEME.colors.critical} icon={<AlertOctagon size={17} />} />
              <SummaryCard label="HIGH / OPEN" value={counts.high} note="Priority response recommended" color={THEME.colors.high} icon={<AlertTriangle size={17} />} />
              <SummaryCard label="ACKNOWLEDGED" value={counts.acknowledged} note="Handled in this session" color={THEME.colors.safe} icon={<CheckCheck size={17} />} />
            </div>

            <section className="intel-panel mb-4 p-4">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Alert status filter">
                  {statusTabs.map((tab) => {
                    const selected = statusFilter === tab.value;
                    return (
                      <button
                        key={tab.value}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setStatusFilter(tab.value)}
                        className="flex items-center gap-2 border px-3 py-2 text-xs font-semibold"
                        style={{
                          borderColor: selected ? THEME.colors.accent : THEME.colors.border,
                          background: selected ? `${THEME.colors.accent}12` : 'transparent',
                          color: selected ? THEME.colors.accent : THEME.colors.textSecondary,
                        }}
                      >
                        {tab.label}
                        <span
                          className="min-w-5 px-1 text-center"
                          style={{ background: selected ? `${THEME.colors.accent}20` : THEME.colors.surfaceLight }}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <label className="flex min-w-[220px] flex-1 items-center gap-2 border px-3 py-2 sm:max-w-xs"
                  style={{ borderColor: THEME.colors.border, background: THEME.colors.background }}>
                  <Search size={16} style={{ color: THEME.colors.textSecondary }} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search person, unit, event..."
                    aria-label="Search alerts"
                    className="w-full bg-transparent text-sm outline-none"
                    style={{ color: THEME.colors.text }}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-[10px] tracking-[0.14em]" style={{ color: THEME.colors.textSecondary }}>
                  PRIORITY
                </span>
                {(['all', 'critical', 'high', 'medium', 'low'] as const).map((severity) => {
                  const selected = severityFilter === severity;
                  const color = severity === 'all' ? THEME.colors.accent : severityColors[severity];
                  return (
                    <button
                      key={severity}
                      type="button"
                      onClick={() => setSeverityFilter(severity)}
                      className="border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em]"
                      style={{
                        borderColor: selected ? `${color}99` : THEME.colors.border,
                        background: selected ? `${color}16` : 'transparent',
                        color: selected ? color : THEME.colors.textSecondary,
                      }}
                    >
                      {severity === 'all' ? 'Any priority' : severity}
                    </button>
                  );
                })}
                <span className="ml-auto text-xs" style={{ color: THEME.colors.textSecondary }}>
                  {filtered.length} {filtered.length === 1 ? 'event' : 'events'}
                </span>
              </div>
            </section>

            <div className="grid gap-3">
              {filtered.length === 0 ? (
                <div className="intel-panel flex min-h-44 flex-col items-center justify-center p-8 text-center">
                  <CheckCheck size={28} style={{ color: THEME.colors.safe }} />
                  <h2 className="mt-3 font-semibold" style={{ color: THEME.colors.text }}>No matching alerts</h2>
                  <p className="mt-1 text-sm" style={{ color: THEME.colors.textSecondary }}>
                    Change the status, priority, or search filters to see other events.
                  </p>
                </div>
              ) : (
                filtered.map((alert, index) => (
                  <AlertCard key={alert.id} alert={alert} index={index} onAcknowledge={acknowledge} />
                ))
              )}
            </div>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
