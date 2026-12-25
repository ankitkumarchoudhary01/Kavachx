import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { THEME } from '../../config/theme';
import type { HealthAlert } from '../../types/alerts';

const severityColor = (severity: HealthAlert['severity']) => {
  switch (severity) {
    case 'critical':
      return THEME.colors.critical;
    case 'high':
      return THEME.colors.high;
    case 'medium':
      return THEME.colors.medium;
    case 'low':
      return THEME.colors.accent;
    default:
      return THEME.colors.accent;
  }
};

export function AlertCard({
  alert,
  index,
  onAcknowledge,
}: {
  alert: HealthAlert;
  index: number;
  onAcknowledge: (id: string) => void;
}) {
  const color = severityColor(alert.severity);

  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04 }}
      whileHover={{ x: 3 }}
      className="intel-panel p-4"
      style={{
        borderLeft: `3px solid ${color}`,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className="grid h-9 w-9 shrink-0 place-items-center border"
            style={{ color, borderColor: `${color}55`, background: `${color}12` }}
          >
            <AlertTriangle size={18} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold" style={{ color: THEME.colors.text }}>
                {alert.message}
              </p>
              <span
                className="hidden border px-2 py-0.5 text-[10px] uppercase tracking-[0.08em] sm:inline-flex"
                style={{ borderColor: THEME.colors.border, color: THEME.colors.textSecondary }}
              >
                {alert.type.replace('_', ' ')}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" style={{ color: THEME.colors.textSecondary }}>
              <span className="font-semibold" style={{ color: THEME.colors.text }}>{alert.soldierName}</span>
              <span>{alert.unit}</span>
              <span className="font-bold" style={{ color }}>{alert.value}</span>
              <span className="inline-flex items-center gap-1">
                <Clock size={14} />
                {alert.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <span
            className="text-[10px] font-bold px-2 py-1 border tracking-[0.1em]"
            style={{ backgroundColor: `${color}22`, color }}
          >
            {alert.severity.toUpperCase()}
          </span>

          <button
            disabled={alert.acknowledged}
            onClick={() => onAcknowledge(alert.id)}
            className="text-xs px-3 py-2 border flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ borderColor: alert.acknowledged ? THEME.colors.border : `${THEME.colors.accent}66`, color: alert.acknowledged ? THEME.colors.textSecondary : THEME.colors.accent }}
          >
            <CheckCircle2 size={14} />
            {alert.acknowledged ? 'Acknowledged' : 'Acknowledge'}
          </button>
        </div>
      </div>
    </motion.div>
  );
}