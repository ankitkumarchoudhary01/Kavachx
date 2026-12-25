import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Box,
  Download,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { THEME } from '../config/theme';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';

const unitsData = [
  { unit: 'Alpha Squad', incidents: 3, avgHeartRate: 75, readiness: 92, personnel: 96, equipment: 88 },
  { unit: 'Bravo Squad', incidents: 5, avgHeartRate: 82, readiness: 88, personnel: 91, equipment: 84 },
  { unit: 'Charlie Squad', incidents: 2, avgHeartRate: 72, readiness: 95, personnel: 97, equipment: 93 },
  { unit: 'Delta Squad', incidents: 4, avgHeartRate: 79, readiness: 85, personnel: 89, equipment: 81 },
];

const healthTrendData = [
  { time: '0600', heartRate: 72, temperature: 36.7, spo2: 98 },
  { time: '0800', heartRate: 76, temperature: 36.8, spo2: 98 },
  { time: '1000', heartRate: 84, temperature: 37.0, spo2: 97 },
  { time: '1200', heartRate: 91, temperature: 37.2, spo2: 97 },
  { time: '1400', heartRate: 86, temperature: 37.1, spo2: 96 },
  { time: '1600', heartRate: 79, temperature: 36.9, spo2: 98 },
  { time: '1800', heartRate: 75, temperature: 36.8, spo2: 98 },
];

const alertTimeline = [
  { time: '0600', critical: 1, warning: 7, informational: 8 },
  { time: '0800', critical: 0, warning: 7, informational: 9 },
  { time: '1000', critical: 2, warning: 8, informational: 8 },
  { time: '1200', critical: 3, warning: 9, informational: 10 },
  { time: '1400', critical: 1, warning: 8, informational: 9 },
  { time: '1600', critical: 0, warning: 7, informational: 9 },
  { time: '1800', critical: 1, warning: 10, informational: 10 },
];

const alertTypes = [
  { name: 'Heart rate', value: 35, color: THEME.colors.critical },
  { name: 'Temperature', value: 25, color: THEME.colors.high },
  { name: 'Oxygen', value: 20, color: THEME.colors.accent },
  { name: 'Equipment', value: 12, color: THEME.colors.medium },
  { name: 'Other', value: 8, color: THEME.colors.textSecondary },
];

const equipmentStatus = [
  { name: 'Mission ready', value: 87, color: THEME.colors.safe },
  { name: 'Maintenance', value: 8, color: THEME.colors.high },
  { name: 'Unavailable', value: 3, color: THEME.colors.critical },
];

const equipmentRows = [
  { asset: 'Comms unit', assigned: 24, ready: 22, condition: '92%' },
  { asset: 'Medical kit', assigned: 18, ready: 16, condition: '89%' },
  { asset: 'Protective gear', assigned: 32, ready: 29, condition: '91%' },
  { asset: 'Field sensor', assigned: 24, ready: 20, condition: '83%' },
];

const alertRows = [
  { time: '18:42', unit: 'Bravo Squad', event: 'Elevated heart rate', severity: 'HIGH', state: 'Acknowledged' },
  { time: '18:31', unit: 'Delta Squad', event: 'Low oxygen reading', severity: 'CRITICAL', state: 'Escalated' },
  { time: '18:15', unit: 'Alpha Squad', event: 'Temperature threshold', severity: 'MEDIUM', state: 'Monitoring' },
  { time: '17:58', unit: 'Charlie Squad', event: 'Sensor signal restored', severity: 'INFO', state: 'Resolved' },
];

export type AnalyticsMode = 'overview' | 'health' | 'alerts' | 'equipment' | 'units';

interface AnalyticsProps {
  mode?: AnalyticsMode;
}

const titles: Record<AnalyticsMode, { title: string; description: string; code: string }> = {
  overview: {
    title: 'Analytics Overview',
    description: 'Operational summary across personnel health, alerts, equipment, and unit readiness.',
    code: 'INTELLIGENCE SUMMARY',
  },
  health: {
    title: 'Personnel Health',
    description: 'Vital-sign patterns, threshold exposure, and monitored personnel status.',
    code: 'MEDICAL TELEMETRY',
  },
  alerts: {
    title: 'Alert Intelligence',
    description: 'Incident volume, severity mix, and the latest response activity.',
    code: 'EVENT CORRELATION',
  },
  equipment: {
    title: 'Equipment Readiness',
    description: 'Asset availability, maintenance exposure, and readiness by equipment class.',
    code: 'ASSET STATUS',
  },
  units: {
    title: 'Unit Readiness',
    description: 'Compare personnel and equipment readiness across field units.',
    code: 'FORCE POSTURE',
  },
};

function Metric({
  label,
  value,
  detail,
  color = THEME.colors.accent,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  color?: string;
  icon: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="intel-panel p-5"
    >
      <div className="flex items-center justify-between">
        <span style={{ color: THEME.colors.textSecondary, fontSize: 12, letterSpacing: '0.08em' }}>{label}</span>
        <span style={{ color }}>{icon}</span>
      </div>
      <div className="mt-4 text-3xl font-bold" style={{ color }}>{value}</div>
      <div className="mt-2 text-xs" style={{ color: THEME.colors.textSecondary }}>{detail}</div>
    </motion.div>
  );
}

function Panel({ title, eyebrow, children }: { title: string; eyebrow?: string; children: React.ReactNode }) {
  return (
    <section className="intel-panel p-5 min-w-0">
      {eyebrow && (
        <div className="mb-1 text-[10px] tracking-[0.16em]" style={{ color: THEME.colors.textSecondary }}>
          {eyebrow}
        </div>
      )}
      <h2 className="mb-5 text-base font-bold" style={{ color: THEME.colors.accent }}>{title}</h2>
      {children}
    </section>
  );
}

function ChartTooltip() {
  return (
    <Tooltip
      contentStyle={{
        backgroundColor: THEME.colors.surface,
        border: `1px solid ${THEME.colors.border}`,
        color: THEME.colors.text,
        borderRadius: 4,
      }}
    />
  );
}

function Table({
  headers,
  rows,
}: {
  headers: string[];
  rows: Array<Array<React.ReactNode>>;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead>
          <tr style={{ color: THEME.colors.textSecondary, borderBottom: `1px solid ${THEME.colors.border}` }}>
            {headers.map((header) => (
              <th key={header} className="px-3 py-3 font-medium">{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} style={{ borderBottom: `1px solid ${THEME.colors.border}`, color: THEME.colors.text }}>
              {row.map((cell, cellIndex) => <td key={cellIndex} className="px-3 py-3">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OverviewView() {
  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="ALERTS / 24H" value="127" detail="+12% vs previous period" color={THEME.colors.critical} icon={<AlertTriangle size={18} />} />
        <Metric label="AVG. HEART RATE" value="80 bpm" detail="Across monitored personnel" icon={<Activity size={18} />} />
        <Metric label="EQUIPMENT READY" value="89%" detail="87 of 98 tracked assets" color={THEME.colors.safe} icon={<Box size={18} />} />
        <Metric label="UNIT READINESS" value="90%" detail="4 units reporting" color={THEME.colors.high} icon={<ShieldCheck size={18} />} />
      </div>
      <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Alert activity" eyebrow="LAST 7 OPERATIONAL WINDOWS">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={alertTimeline}>
              <CartesianGrid stroke={THEME.colors.border} strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke={THEME.colors.textSecondary} />
              <YAxis stroke={THEME.colors.textSecondary} />
              <ChartTooltip />
              <Area dataKey="warning" stackId="1" stroke={THEME.colors.high} fill={THEME.colors.high} fillOpacity={0.28} />
              <Area dataKey="critical" stackId="1" stroke={THEME.colors.critical} fill={THEME.colors.critical} fillOpacity={0.45} />
              <Area dataKey="informational" stackId="1" stroke={THEME.colors.accent} fill={THEME.colors.accent} fillOpacity={0.12} />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Personnel health signal" eyebrow="AVERAGE TELEMETRY">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={healthTrendData}>
              <CartesianGrid stroke={THEME.colors.border} strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke={THEME.colors.textSecondary} />
              <YAxis stroke={THEME.colors.textSecondary} />
              <ChartTooltip />
              <Legend />
              <Line dataKey="heartRate" name="Heart rate" stroke={THEME.colors.accent} strokeWidth={2} dot={false} />
              <Line dataKey="spo2" name="SpO₂" stroke={THEME.colors.safe} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>
      <Panel title="Unit operational snapshot" eyebrow="READINESS RANKING">
        <UnitTable />
      </Panel>
    </>
  );
}

function HealthView() {
  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="MONITORED" value="24" detail="Sensor-linked personnel" icon={<Users size={18} />} />
        <Metric label="WITHIN BASELINE" value="20" detail="83% of monitored force" color={THEME.colors.safe} icon={<ShieldCheck size={18} />} />
        <Metric label="NEEDS REVIEW" value="3" detail="Warning-level readings" color={THEME.colors.high} icon={<Activity size={18} />} />
        <Metric label="CRITICAL" value="1" detail="Immediate medical attention" color={THEME.colors.critical} icon={<AlertTriangle size={18} />} />
      </div>
      <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Vital-sign trend" eyebrow="HEART RATE / BPM">
          <ResponsiveContainer width="100%" height={310}>
            <LineChart data={healthTrendData}>
              <CartesianGrid stroke={THEME.colors.border} strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke={THEME.colors.textSecondary} />
              <YAxis domain={[50, 130]} stroke={THEME.colors.textSecondary} />
              <ChartTooltip />
              <Line dataKey="heartRate" name="Heart rate" stroke={THEME.colors.accent} strokeWidth={3} dot={{ r: 3, fill: THEME.colors.accent }} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Physiological averages" eyebrow="SECONDARY SIGNALS">
          <ResponsiveContainer width="100%" height={310}>
            <LineChart data={healthTrendData}>
              <CartesianGrid stroke={THEME.colors.border} strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke={THEME.colors.textSecondary} />
              <YAxis yAxisId="temp" domain={[36, 38]} stroke={THEME.colors.high} />
              <YAxis yAxisId="spo2" orientation="right" domain={[90, 100]} stroke={THEME.colors.safe} />
              <ChartTooltip />
              <Legend />
              <Line yAxisId="temp" dataKey="temperature" name="Temp °C" stroke={THEME.colors.high} strokeWidth={2} dot={false} />
              <Line yAxisId="spo2" dataKey="spo2" name="SpO₂ %" stroke={THEME.colors.safe} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>
      <Panel title="Health indicators" eyebrow="THRESHOLD WATCH">
        <Table
          headers={['Indicator', 'Current average', 'Watch threshold', 'Assessment']}
          rows={[
            ['Heart rate', '80 bpm', '> 100 bpm', <StatusPill label="WITHIN RANGE" color={THEME.colors.safe} />],
            ['Body temperature', '36.9 °C', '> 38.0 °C', <StatusPill label="WITHIN RANGE" color={THEME.colors.safe} />],
            ['Blood oxygen', '97.4%', '< 95%', <StatusPill label="WITHIN RANGE" color={THEME.colors.safe} />],
          ]}
        />
      </Panel>
    </>
  );
}

function AlertsView() {
  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="TOTAL EVENTS" value="127" detail="Within selected time window" color={THEME.colors.accent} icon={<Activity size={18} />} />
        <Metric label="CRITICAL" value="8" detail="6.3% of all events" color={THEME.colors.critical} icon={<AlertTriangle size={18} />} />
        <Metric label="ACKNOWLEDGED" value="103" detail="81% response coverage" color={THEME.colors.safe} icon={<ShieldCheck size={18} />} />
        <Metric label="MEDIAN RESPONSE" value="04:12" detail="Minutes to acknowledgement" color={THEME.colors.high} icon={<Users size={18} />} />
      </div>
      <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Severity over time" eyebrow="EVENT RATE BY PRIORITY">
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={alertTimeline}>
              <CartesianGrid stroke={THEME.colors.border} strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke={THEME.colors.textSecondary} />
              <YAxis stroke={THEME.colors.textSecondary} />
              <ChartTooltip />
              <Legend />
              <Bar dataKey="critical" name="Critical" stackId="a" fill={THEME.colors.critical} />
              <Bar dataKey="warning" name="Warning" stackId="a" fill={THEME.colors.high} />
              <Bar dataKey="informational" name="Informational" stackId="a" fill={THEME.colors.accent} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Event categories" eyebrow="SHARE OF TOTAL ALERTS">
          <ResponsiveContainer width="100%" height={290}>
            <PieChart>
              <Pie data={alertTypes} dataKey="value" nameKey="name" innerRadius={62} outerRadius={100} paddingAngle={3}>
                {alertTypes.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
              </Pie>
              <ChartTooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Panel>
      </div>
      <Panel title="Recent event queue" eyebrow="RESPONSE TRACKING">
        <Table
          headers={['Time', 'Unit', 'Event', 'Priority', 'Response state']}
          rows={alertRows.map((row) => [
            row.time,
            row.unit,
            row.event,
            <StatusPill
              label={row.severity}
              color={row.severity === 'CRITICAL' ? THEME.colors.critical : row.severity === 'HIGH' ? THEME.colors.high : THEME.colors.accent}
            />,
            row.state,
          ])}
        />
      </Panel>
    </>
  );
}

function EquipmentView() {
  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="TRACKED ASSETS" value="98" detail="Across 4 equipment classes" icon={<Box size={18} />} />
        <Metric label="MISSION READY" value="87" detail="88.8% available" color={THEME.colors.safe} icon={<ShieldCheck size={18} />} />
        <Metric label="MAINTENANCE" value="8" detail="Scheduled or under repair" color={THEME.colors.high} icon={<Activity size={18} />} />
        <Metric label="UNAVAILABLE" value="3" detail="Requires replacement or service" color={THEME.colors.critical} icon={<AlertTriangle size={18} />} />
      </div>
      <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.5fr]">
        <Panel title="Asset availability" eyebrow="CURRENT INVENTORY">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={equipmentStatus} dataKey="value" nameKey="name" innerRadius={68} outerRadius={102} paddingAngle={4}>
                {equipmentStatus.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
              </Pie>
              <ChartTooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Readiness by class" eyebrow="ASSIGNED / MISSION READY">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={equipmentRows} layout="vertical" margin={{ left: 18 }}>
              <CartesianGrid stroke={THEME.colors.border} strokeDasharray="3 3" />
              <XAxis type="number" stroke={THEME.colors.textSecondary} />
              <YAxis type="category" dataKey="asset" width={105} stroke={THEME.colors.textSecondary} />
              <ChartTooltip />
              <Legend />
              <Bar dataKey="assigned" name="Assigned" fill={THEME.colors.border} />
              <Bar dataKey="ready" name="Ready" fill={THEME.colors.accent} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>
      <Panel title="Asset class inspection" eyebrow="READINESS REGISTER">
        <Table
          headers={['Equipment class', 'Assigned', 'Ready', 'Condition rate', 'Status']}
          rows={equipmentRows.map((row) => [
            row.asset,
            row.assigned,
            row.ready,
            row.condition,
            <StatusPill label={Number.parseInt(row.condition, 10) > 90 ? 'READY' : 'INSPECT'} color={Number.parseInt(row.condition, 10) > 90 ? THEME.colors.safe : THEME.colors.high} />,
          ])}
        />
      </Panel>
    </>
  );
}

function UnitsView() {
  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="REPORTING UNITS" value="4 / 4" detail="All field units connected" color={THEME.colors.safe} icon={<Users size={18} />} />
        <Metric label="FORCE READINESS" value="90%" detail="Weighted unit average" icon={<ShieldCheck size={18} />} />
        <Metric label="OPEN INCIDENTS" value="14" detail="Across reporting units" color={THEME.colors.high} icon={<AlertTriangle size={18} />} />
        <Metric label="TOP READINESS" value="Charlie" detail="95% overall readiness" color={THEME.colors.accent} icon={<Activity size={18} />} />
      </div>
      <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Readiness comparison" eyebrow="UNIT SCORE / PERCENT">
          <ResponsiveContainer width="100%" height={310}>
            <BarChart data={unitsData}>
              <CartesianGrid stroke={THEME.colors.border} strokeDasharray="3 3" />
              <XAxis dataKey="unit" stroke={THEME.colors.textSecondary} />
              <YAxis domain={[0, 100]} stroke={THEME.colors.textSecondary} />
              <ChartTooltip />
              <Legend />
              <Bar dataKey="personnel" name="Personnel" fill={THEME.colors.accent} />
              <Bar dataKey="equipment" name="Equipment" fill={THEME.colors.safe} />
              <Bar dataKey="readiness" name="Overall" fill={THEME.colors.high} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Incident load" eyebrow="OPEN EVENTS BY UNIT">
          <div className="space-y-5">
            {unitsData.map((unit) => (
              <div key={unit.unit}>
                <div className="mb-2 flex justify-between text-sm">
                  <span>{unit.unit}</span>
                  <span style={{ color: unit.incidents > 3 ? THEME.colors.high : THEME.colors.textSecondary }}>
                    {unit.incidents} events
                  </span>
                </div>
                <div style={{ height: 5, background: THEME.colors.border }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(unit.incidents / 6) * 100}%` }}
                    transition={{ duration: 0.6 }}
                    style={{ height: '100%', background: unit.incidents > 3 ? THEME.colors.high : THEME.colors.accent }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Panel title="Unit status board" eyebrow="PERSONNEL AND EQUIPMENT POSTURE">
        <UnitTable />
      </Panel>
    </>
  );
}

function UnitTable() {
  return (
    <Table
      headers={['Unit', 'Open incidents', 'Avg. heart rate', 'Personnel', 'Equipment', 'Readiness']}
      rows={unitsData.map((unit) => [
        unit.unit,
        unit.incidents,
        `${unit.avgHeartRate} bpm`,
        `${unit.personnel}%`,
        `${unit.equipment}%`,
        <StatusPill label={`${unit.readiness}%`} color={unit.readiness >= 90 ? THEME.colors.safe : THEME.colors.high} />,
      ])}
    />
  );
}

function StatusPill({ label, color }: { label: string; color: string }) {
  return (
    <span
      className="inline-flex whitespace-nowrap px-2 py-1 text-[10px] font-bold tracking-[0.08em]"
      style={{ color, border: `1px solid ${color}55`, background: `${color}12` }}
    >
      {label}
    </span>
  );
}

export function Analytics({ mode = 'overview' }: AnalyticsProps) {
  const [dateRange, setDateRange] = useState('7d');
  const page = titles[mode];

  return (
    <div style={{ backgroundColor: THEME.colors.background, minHeight: '100vh', color: THEME.colors.text }}>
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="intel-grid min-w-0 flex-1 overflow-auto">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
            className="p-5 lg:p-8"
          >
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="mb-2 text-[10px] tracking-[0.2em]" style={{ color: THEME.colors.textSecondary }}>
                  ANALYTICS / {page.code}
                </div>
                <h1 className="text-2xl font-bold lg:text-3xl" style={{ color: THEME.colors.accent }}>
                  {page.title}
                </h1>
                <p className="mt-2 text-sm" style={{ color: THEME.colors.textSecondary }}>
                  {page.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Analytics time range"
                  value={dateRange}
                  onChange={(event) => setDateRange(event.target.value)}
                  className="border px-3 py-2 text-sm"
                  style={{ background: THEME.colors.surface, borderColor: THEME.colors.border, color: THEME.colors.text }}
                >
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                </select>
                <button
                  type="button"
                  className="flex items-center gap-2 border px-3 py-2 text-sm"
                  style={{ background: THEME.colors.surface, borderColor: THEME.colors.border, color: THEME.colors.text }}
                >
                  <Download size={16} />
                  Export
                </button>
              </div>
            </div>
            <div
              className="mb-5 border-l-2 px-3 py-2 text-xs"
              style={{ borderColor: THEME.colors.high, color: THEME.colors.textSecondary, background: `${THEME.colors.high}0A` }}
            >
              DEMONSTRATION ANALYTICS — displayed values are sample data and are not live operational measurements.
            </div>
            {mode === 'health' && <HealthView />}
            {mode === 'alerts' && <AlertsView />}
            {mode === 'equipment' && <EquipmentView />}
            {mode === 'units' && <UnitsView />}
            {mode === 'overview' && <OverviewView />}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
