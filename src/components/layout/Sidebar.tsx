import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BarChart3,
  AlertTriangle,
  Settings,
  Home,
  ChevronDown,
  Activity,
  BrainCircuit,
  Wrench,
  MapPinned,
} from 'lucide-react';
import { THEME } from '../../config/theme';

const menuItems = [
  { icon: Home, label: 'Dashboard', href: '/' },
  { icon: AlertTriangle, label: 'Health Alerts', href: '/alerts' },
  { icon: BrainCircuit, label: 'Health Forecasts', href: '/health-forecasts' },
  { icon: BarChart3, label: 'Analytics', href: '/analytics' },
  { icon: Settings, label: 'Settings', href: '/settings' },
];

export const Sidebar: React.FC = () => {
  const [expanded, setExpanded] = useState(true);
  const [analyticsOpen, setAnalyticsOpen] = useState(true);
  const location = useLocation();

  const isActive = (href: string) => location.pathname === href;
  const analyticsActive = location.pathname.startsWith('/analytics');

  const analyticsItems = [
    { icon: BarChart3, label: 'Overview', href: '/analytics' },
    { icon: Activity, label: 'Health Trends', href: '/analytics/health' },
    { icon: AlertTriangle, label: 'Alert Analysis', href: '/analytics/alerts' },
    { icon: Wrench, label: 'Equipment', href: '/analytics/equipment' },
    { icon: MapPinned, label: 'Unit Readiness', href: '/analytics/units' },
  ];

  return (
    <motion.aside
      animate={{ width: expanded ? 250 : 80 }}
      transition={{ duration: 0.3 }}
      className="sticky top-0 z-20 self-start shrink-0 border-r h-screen flex flex-col"
      style={{
        backgroundColor: 'rgba(10, 21, 35, 0.96)',
        borderRight: `1px solid ${THEME.colors.border}`,
        boxShadow: '12px 0 30px rgba(0, 0, 0, 0.12)',
      }}
    >
      {/* Top toggle area (static) */}
      <div className="p-4">
        <motion.button
          type="button"
          onClick={() => setExpanded(!expanded)}
          whileHover={{ scale: 1.1 }}
          className="w-full p-2 rounded"
          style={{ color: THEME.colors.accent }}
        >
          <ChevronDown size={24} />
        </motion.button>
      </div>

      {/* Menu area (scrolls only if needed) */}
      <nav className="space-y-2 p-4 flex-1 overflow-y-auto">
        {menuItems.map((item, idx) => {
          if (item.href === '/analytics') {
            return (
              <div key={idx}>
                <button
                  type="button"
                  onClick={() => setAnalyticsOpen((open) => !open)}
                  className="w-full flex items-center gap-3 p-3 rounded transition-all cursor-pointer"
                  style={{
                    color: analyticsActive ? THEME.colors.accent : THEME.colors.text,
                    backgroundColor: analyticsActive ? THEME.colors.surfaceLight : 'transparent',
                    borderLeft: analyticsActive ? `3px solid ${THEME.colors.accent}` : '3px solid transparent',
                    borderTop: 'none',
                    borderRight: 'none',
                    borderBottom: 'none',
                    textAlign: 'left',
                  }}
                >
                  <item.icon size={20} />
                  {expanded && (
                    <>
                      <span className="flex-1">Analytics</span>
                      <ChevronDown
                        size={15}
                        style={{
                          transform: analyticsOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 180ms ease',
                        }}
                      />
                    </>
                  )}
                </button>

                {expanded && (
                  <motion.div
                    initial={false}
                    animate={{
                      height: analyticsOpen ? 'auto' : 0,
                      opacity: analyticsOpen ? 1 : 0,
                    }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    style={{ overflow: 'hidden', marginLeft: 12, marginTop: 4 }}
                  >
                    {analyticsItems.map((subItem) => {
                      const active = isActive(subItem.href);
                      return (
                        <Link key={subItem.href} to={subItem.href}>
                          <motion.div
                            whileHover={{ x: 4 }}
                            className="flex items-center gap-2 px-3 py-2 rounded text-sm"
                            style={{
                              color: active ? THEME.colors.accent : THEME.colors.textSecondary,
                              backgroundColor: active ? 'rgba(94, 215, 245, 0.08)' : 'transparent',
                              marginBottom: 2,
                              borderLeft: active ? `2px solid ${THEME.colors.accent}` : '2px solid transparent',
                            }}
                          >
                            <subItem.icon size={14} />
                            <span>{subItem.label}</span>
                          </motion.div>
                        </Link>
                      );
                    })}
                  </motion.div>
                )}
              </div>
            );
          }
          const active = isActive(item.href);
          return (
            <Link key={idx} to={item.href}>
              <motion.div
                whileHover={{ x: 5 }}
                className="flex items-center gap-3 p-3 rounded transition-all cursor-pointer"
                style={{
                  color: active ? THEME.colors.accent : THEME.colors.text,
                  backgroundColor: active ? THEME.colors.surfaceLight : 'transparent',
                  borderLeft: active ? `3px solid ${THEME.colors.accent}` : '3px solid transparent',
                }}
              >
                <item.icon size={20} />
                {expanded && <span>{item.label}</span>}
              </motion.div>
            </Link>
          );
        })}
      </nav>
    </motion.aside>
  );
};