import React from 'react';
import { motion } from 'framer-motion';
import { MapPin, AlertTriangle, Battery, Backpack } from 'lucide-react';
import type { Soldier } from '../../types/soldier';
import { THEME } from '../../config/theme';

interface Props {
  soldier: Soldier;
  index: number;
  isSelected?: boolean;
  onSelect: (soldier: Soldier) => void;
}

const getStatusColor = (status?: string) => {
  const colorMap: Record<string, string> = {
    healthy: THEME.colors.safe,
    warning: THEME.colors.high,
    critical: THEME.colors.critical,
    inactive: THEME.colors.textSecondary,
  };
  return (status && colorMap[status]) || THEME.colors.accent;
};

export const SoldierCard: React.FC<Props> = ({
  soldier,
  index,
  isSelected = false,
  onSelect,
}) => {
  // ✅ Firebase may not provide these fields yet
  const equipment = Array.isArray((soldier as any).equipment) ? soldier.equipment : [];
  const equipmentReady = equipment.filter((e) => e?.status === 'ready').length;

  const heartRate = soldier.vitalSigns?.heartRate ?? 0;
  const temperature = soldier.vitalSigns?.bodyTemperature ?? 0;
  const hydration = soldier.hydrationLevel ?? 0;
  const fatigue = soldier.fatigueLevel ?? 0;

  const statusColor = getStatusColor(soldier.status);

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ scale: 1.02 }}
      onClick={() => onSelect(soldier)}
      className="p-4 rounded-lg border mb-3 cursor-pointer"
      style={{
        backgroundColor: isSelected ? THEME.colors.surfaceLight : THEME.colors.surface,
        borderColor: isSelected ? statusColor : THEME.colors.border,
        borderLeftWidth: isSelected ? 4 : 1,
        boxShadow: isSelected ? `0 0 15px ${statusColor}30` : 'none',
      }}
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <h4 className="font-semibold text-sm" style={{ color: THEME.colors.text }}>
            {(soldier.rank ?? 'N/A') + ' ' + (soldier.name ?? 'Unknown')}
          </h4>
          <p style={{ color: THEME.colors.textSecondary, fontSize: '0.8rem' }}>
            {soldier.unit ?? 'Unknown Unit'}
          </p>
        </div>

        <motion.span
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="px-3 py-1 rounded-full text-xs font-bold"
          style={{
            backgroundColor: `${statusColor}30`,
            color: statusColor,
          }}
        >
          {(soldier.status ?? 'healthy').toUpperCase()}
        </motion.span>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3 text-xs">
        <div className="flex items-center gap-1" style={{ color: THEME.colors.textSecondary }}>
          <AlertTriangle size={14} />
          HR: {Math.round(heartRate)} bpm
        </div>

        <div className="flex items-center gap-1" style={{ color: THEME.colors.textSecondary }}>
          <Battery size={14} />
          Hydration: {hydration.toFixed(0)}%
        </div>

        <div className="flex items-center gap-1" style={{ color: THEME.colors.textSecondary }}>
          <MapPin size={14} />
          {temperature.toFixed(1)}°C
        </div>

        <div className="flex items-center gap-1" style={{ color: THEME.colors.textSecondary }}>
          <Backpack size={14} />
          {equipmentReady}/{equipment.length} Ready
        </div>
      </div>

      {/* Progress Bars */}
      <div className="space-y-1">
        <div>
          <p style={{ color: THEME.colors.textSecondary, fontSize: '0.7rem' }}>Fatigue</p>
          <div
            style={{
              height: 4,
              backgroundColor: THEME.colors.border,
              borderRadius: 2,
              overflow: 'hidden',
            }}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(0, Math.min(100, fatigue))}%` }}
              transition={{ duration: 0.5 }}
              style={{
                height: '100%',
                backgroundColor: fatigue > 70 ? THEME.colors.critical : THEME.colors.high,
              }}
            />
          </div>
        </div>

        <div>
          <p style={{ color: THEME.colors.textSecondary, fontSize: '0.7rem' }}>Hydration</p>
          <div
            style={{
              height: 4,
              backgroundColor: THEME.colors.border,
              borderRadius: 2,
              overflow: 'hidden',
            }}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(0, Math.min(100, hydration))}%` }}
              transition={{ duration: 0.5 }}
              style={{
                height: '100%',
                backgroundColor: hydration < 40 ? THEME.colors.critical : THEME.colors.safe,
              }}
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
};