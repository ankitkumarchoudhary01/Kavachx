import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { UserPlus } from 'lucide-react';

import { onValue, ref } from 'firebase/database';
import { db } from '../config/firebase';

import { THEME } from '../config/theme';

import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';

import { HealthMetricsOverview } from '../components/soldier/HealthMetricsOverview';
//import { SoldierCard } from '../components/soldier/SoldierCard';
import { VitalSignsCard } from '../components/soldier/VitalSignsCard';
import { SoldierLocationMap } from '../components/soldier/SoldierLocationMap';

import { normalizeSoldier } from '../utils/normalizeSoldier';
import { parseAdminPersonnelDirectory } from '../utils/personnel';
import { useSoldierStore } from '../store/soldierStore';
import { useAuth } from '../hooks/useAuth';

import type { Soldier } from '../types/soldier';

const TARGET_ROSTER_SIZE = 4;

export const SoldierHealthDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { role } = useAuth();

  const metrics = useSoldierStore((state) => state.metrics);
  const updateMetrics = useSoldierStore((state) => state.updateMetrics);

  const [selectedSoldier, setSelectedSoldier] =
    useState<Soldier | null>(null);
  const [canonicalSoldiers, setCanonicalSoldiers] = useState<Soldier[]>([]);
  const [legacySoldiers, setLegacySoldiers] = useState<Soldier[]>([]);
  const [personnelProfiles, setPersonnelProfiles] = useState<
    ReturnType<typeof parseAdminPersonnelDirectory>
  >({});

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // MULTI SOLDIER FIREBASE LISTENER
  useEffect(() => {
    let canonicalError: Error | null = null;
    let legacyError: Error | null = null;
    const pendingInitialReads = new Set(['telemetry', 'data']);
    const finishInitialRead = (source: string) => {
      if (!pendingInitialReads.delete(source)) return;
      if (pendingInitialReads.size === 0) setLoading(false);
    };
    const updateReadError = () => {
      setError(
        canonicalError && legacyError
          ? 'Unable to read sensor data. Check Firebase permissions and connectivity.'
          : null
      );
    };

    const unsubscribeCanonical = onValue(
      ref(db, 'telemetry'),
      (snapshot) => {
        const devices = snapshot.val() as Record<string, { latest?: unknown }> | null;
        const current = Object.entries(devices ?? {})
          .filter(([, device]) => device?.latest !== undefined)
          .map(([deviceId, device]) => normalizeSoldier(device.latest, deviceId));
        setCanonicalSoldiers(current);
        canonicalError = null;
        updateReadError();
        finishInitialRead('telemetry');
      },
      (firebaseError) => {
        console.error('Unable to read canonical sensor telemetry:', firebaseError);
        canonicalError = firebaseError;
        setCanonicalSoldiers([]);
        updateReadError();
        finishInitialRead('telemetry');
      }
    );

    const unsubscribeLegacy = onValue(
      ref(db, 'data'),
      (snapshot) => {
        const devices = snapshot.val() as Record<string, { Info?: { Latest?: unknown } }> | null;
        const current = Object.entries(devices ?? {})
          .filter(([, device]) => device?.Info?.Latest !== undefined)
          .map(([deviceId, device]) => normalizeSoldier(device.Info?.Latest, deviceId));
        setLegacySoldiers(current);
        legacyError = null;
        updateReadError();
        finishInitialRead('data');
      },
      (firebaseError) => {
        console.error('Unable to read legacy sensor telemetry:', firebaseError);
        legacyError = firebaseError;
        setLegacySoldiers([]);
        updateReadError();
        finishInitialRead('data');
      }
    );

    return () => {
      unsubscribeCanonical();
      unsubscribeLegacy();
    };
  }, []);

  useEffect(() => onValue(
    ref(db, 'admin/soldiers'),
    (snapshot) => {
      setPersonnelProfiles(parseAdminPersonnelDirectory(snapshot.val()));
      setProfileError(null);
    },
    (firebaseError) => {
      console.error('Unable to read personnel profiles:', firebaseError);
      setPersonnelProfiles({});
      setProfileError('Admin roster details are unavailable. Check operator access and Firebase connectivity.');
    }
  ), []);

  const visibleSoldiers = useMemo(() => {
    const byId = new Map(legacySoldiers.map((soldier) => [soldier.id, soldier]));
    for (const soldier of canonicalSoldiers) byId.set(soldier.id, soldier);
    return Array.from(byId.values());
  }, [canonicalSoldiers, legacySoldiers]);
  const soldiers = useMemo(
    () => visibleSoldiers.map((soldier) => {
      const profile = personnelProfiles[soldier.id];
      return profile
        ? {
            ...soldier,
            profile,
            name: profile.name ?? soldier.name,
            rank: profile.rank ?? soldier.rank,
            unit: profile.unit ?? soldier.unit,
          }
        : soldier;
    }),
    [personnelProfiles, visibleSoldiers]
  );
  const totalSoldierCount = Math.max(soldiers.length, TARGET_ROSTER_SIZE);
  const unassignedSoldierCount = totalSoldierCount - soldiers.length;
  const legacyFallbackUsed = legacySoldiers.some(
    (legacy) => !canonicalSoldiers.some((current) => current.id === legacy.id)
  );

  // UPDATE DASHBOARD METRICS
  useEffect(() => {
    const onlineSoldiers = soldiers.filter((soldier) => soldier.dataState === 'online');

    const healthy = onlineSoldiers.filter(
      (s) => s.status === 'healthy'
    ).length;

    const warning = onlineSoldiers.filter(
      (s) => s.status === 'warning'
    ).length;

    const critical = soldiers.filter(
      (s) => s.status === 'critical'
    ).length;

    const measuredHeartRates = onlineSoldiers
      .map((soldier) => soldier.vitalSigns.heartRate)
      .filter(Number.isFinite);
    const measuredTemperatures = onlineSoldiers
      .map((soldier) => soldier.vitalSigns.bodyTemperature)
      .filter(Number.isFinite);
    const avgHeartRate = measuredHeartRates.length
      ? measuredHeartRates.reduce((sum, value) => sum + value, 0) / measuredHeartRates.length
      : 0;

    const avgTemp = measuredTemperatures.length
      ? measuredTemperatures.reduce((sum, value) => sum + value, 0) / measuredTemperatures.length
      : 0;

    updateMetrics({
      totalActiveSoldiers: onlineSoldiers.length,
      healthySoldiers: healthy,
      warningCount: warning,
      criticalCount: critical,
      averageHeartRate: Math.round(avgHeartRate),
      averageTemperature: Number(avgTemp.toFixed(1)),
      equipmentReadyRate: 0,
    });
  }, [soldiers, updateMetrics]);

  // Currently selected soldier
  const displaySoldier =
    soldiers.find((soldier) => soldier.id === selectedSoldier?.id) ?? soldiers[0] ?? null;
  const onlineCount = soldiers.filter((soldier) => soldier.dataState === 'online').length;
  const telemetryStatus = error
    ? 'DATA LINK ERROR'
    : loading
      ? 'CONNECTING'
      : onlineCount > 0
        ? `RECEIVING / ${onlineCount} FRESH`
        : 'NO FRESH TELEMETRY';

 return (
  <div
    style={{
      backgroundColor: THEME.colors.background,
      minHeight: '100vh',
      color: THEME.colors.text,
    }}
  >
    <Header />

    <div className="flex">
      <div className="sticky top-0 h-screen">
        <Sidebar />
      </div>

      <main className="flex-1 overflow-x-hidden">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="p-6 lg:p-8 intel-grid"
        >
          <div
            className="intel-panel"
            style={{
              marginBottom: 20,
              padding: '18px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div>
              <div style={{ color: THEME.colors.textSecondary, fontSize: 10, letterSpacing: '0.18em', marginBottom: 6 }}>
                OPERATIONS / LIVE PERSONNEL PICTURE
              </div>
              <h1 style={{ color: THEME.colors.text, fontSize: 24, lineHeight: 1.1, fontWeight: 800 }}>
                Tactical Health Command
              </h1>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{
                color: error ? THEME.colors.critical : onlineCount > 0 ? THEME.colors.safe : THEME.colors.high,
                fontSize: 11,
                letterSpacing: '0.12em',
              }}>
                {telemetryStatus}
              </div>
              <div style={{ color: THEME.colors.textSecondary, fontSize: 11, marginTop: 4 }}>
                FIREBASE TELEMETRY STREAM
              </div>
            </div>
          </div>

          {loading && (
            <div
              style={{
                color: THEME.colors.accent,
                marginBottom: 20,
                fontSize: '1.1rem',
              }}
            >
              🔄 Waiting for sensor data...
            </div>
          )}

          {error && (
            <div
              style={{
                color: THEME.colors.critical,
                marginBottom: 20,
                padding: '12px',
                backgroundColor: `${THEME.colors.critical}20`,
                borderRadius: '8px',
              }}
            >
              ⚠️ {error}
            </div>
          )}

          {profileError && (
            <div
              role="status"
              className="intel-panel"
              style={{
                color: THEME.colors.high,
                marginBottom: 20,
                padding: 12,
              }}
            >
              ⚠️ {profileError}
            </div>
          )}

          {!loading && legacyFallbackUsed && (
            <div
              role="status"
              className="intel-panel"
              style={{
                color: THEME.colors.high,
                marginBottom: 20,
                padding: 14,
                borderLeft: `3px solid ${THEME.colors.high}`,
              }}
            >
              Showing legacy <code>data/{'{deviceId}'}/Info/Latest</code> readings for compatibility.
              They are marked stale/unverified because this source has no trusted server receipt timestamp.
              Migrate devices to the <code>ingestTelemetry</code> gateway for verified live status and alerts.
            </div>
          )}

          {!loading &&
            soldiers.length === 0 &&
            !error && (
              <div
                role="status"
                className="intel-panel"
                style={{
                  color: THEME.colors.textSecondary,
                  marginBottom: 20,
                  padding: 18,
                }}
              >
                <div style={{ color: THEME.colors.high, fontWeight: 800, marginBottom: 6 }}>
                  No sensor telemetry received
                </div>
                <div>
                  No records were found under <code>telemetry/{'{deviceId}'}/latest</code> or the legacy
                  <code> data/{'{deviceId}'}/Info/Latest</code> path. Check the sensor connection and configured
                  Firebase project.
                </div>
              </div>
            )}

          {!loading && soldiers.length > 0 && (
            <HealthMetricsOverview
              metrics={metrics}
              totalSoldierCount={totalSoldierCount}
            />
          )}

          {!loading && soldiers.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">

              {/* Soldier List */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2
                    className="text-xl font-bold"
                    style={{ color: THEME.colors.accent }}
                  >
                    Soldiers ({totalSoldierCount})
                  </h2>
                  {role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => navigate('/admin/soldiers/new')}
                      className="inline-flex items-center gap-2 rounded px-3 py-2 text-sm font-bold"
                      style={{
                        backgroundColor: THEME.colors.accent,
                        color: '#001018',
                        border: 'none',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <UserPlus size={16} />
                      Add Soldier
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {soldiers
                    .map((soldier) => {
                      const isSelected =
                        selectedSoldier?.id === soldier.id;

                      return (
                        <motion.div
                          key={soldier.id}
                          whileHover={{ scale: 1.02 }}
                          onClick={() =>
                            setSelectedSoldier(
                              soldier
                            )
                          }
                          className="cursor-pointer rounded-lg p-4 border"
                          style={{
                            backgroundColor:
                              THEME.colors.surface,
                            border: isSelected ? `2px solid ${THEME.colors.accent}` : `1px solid ${THEME.colors.border}`,
                          }}
                        >
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <h3 className="font-bold text-base">{soldier.profile?.name ?? soldier.id}</h3>
                            <span
                              className="text-[10px] font-bold tracking-wider"
                              style={{
                                color: soldier.dataState === 'online'
                                  ? THEME.colors.safe
                                  : soldier.dataState === 'invalid'
                                    ? THEME.colors.textSecondary
                                    : soldier.status === 'critical'
                                    ? THEME.colors.critical
                                    : THEME.colors.high,
                              }}
                            >
                              {soldier.status === 'critical'
                                ? 'PANIC / CRITICAL'
                                : soldier.dataState === 'invalid'
                                  ? 'INACTIVE'
                                  : soldier.dataState.toUpperCase()}
                            </span>
                          </div>
                          <div className="mb-3 space-y-1 text-xs" style={{ color: THEME.colors.textSecondary }}>
                            <p>Device: {soldier.id}</p>
                            {soldier.profile ? (
                              <>
                                <p>
                                  {soldier.profile.age !== undefined ? `Age ${soldier.profile.age}` : 'Age not provided'}
                                  {' · '}{soldier.profile.rank ?? 'Rank not provided'}
                                </p>
                                <p>{soldier.profile.unit ?? 'Unit not provided'}</p>
                                {soldier.profile.specialty && <p>Specialty: {soldier.profile.specialty}</p>}
                                {soldier.profile.assignment && <p>Assignment: {soldier.profile.assignment}</p>}
                              </>
                            ) : (
                              <p>Personnel not assigned</p>
                            )}
                          </div>
                          <div className="space-y-1 text-sm" style={{ color: THEME.colors.textSecondary }}>
                            <p>HR: {Number.isFinite(soldier.sensorData.heartRate) ? `${soldier.sensorData.heartRate} bpm` : 'N/A'}</p>
                            <p>Temp: {Number.isFinite(soldier.sensorData.temp) ? `${soldier.sensorData.temp} °C` : 'N/A'}</p>
                            <p>SpO₂: {Number.isFinite(soldier.sensorData.spo2) ? `${soldier.sensorData.spo2}%` : 'N/A'}</p>
                          </div>
                        </motion.div>
                      );
                    })}
                  {Array.from({ length: unassignedSoldierCount }, (_, index) => (
                    <div
                      key={`unassigned-soldier-${index}`}
                      role="status"
                      className="rounded-lg p-4 border"
                      style={{
                        backgroundColor: THEME.colors.surface,
                        border: `1px dashed ${THEME.colors.border}`,
                      }}
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="font-bold text-base">
                          Soldier {String(soldiers.length + index + 1).padStart(2, '0')}
                        </h3>
                        <span
                          className="text-[10px] font-bold tracking-wider"
                          style={{ color: THEME.colors.textSecondary }}
                        >
                          AWAITING ASSIGNMENT
                        </span>
                      </div>
                      <p className="text-sm" style={{ color: THEME.colors.textSecondary }}>
                        No device linked. Not included in live telemetry metrics.
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
                            {/* Main Soldier Panel */}
              <div className="mb-8 lg:col-span-2">
                {displaySoldier ? (
                  <div className="space-y-4">

                    <VitalSignsCard
                      vitalSigns={displaySoldier.vitalSigns}
                      soldierName={displaySoldier.profile?.name ?? displaySoldier.id}
                      status={displaySoldier.status}
                      onShowDetails={() =>
                        navigate(`/soldier/${displaySoldier.id}`)
                      }
                    />

                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="p-6 rounded-lg border"
                      style={{
                        backgroundColor: THEME.colors.surface,
                        borderColor: THEME.colors.border,
                      }}
                    >
                      <h3
                        className="text-lg font-bold mb-4"
                        style={{
                          color: THEME.colors.accent,
                        }}
                      >
                        GPS Location
                      </h3>

                      <div className="grid grid-cols-2 gap-6">
                        <div>
                          <p
                            style={{
                              color:
                                THEME.colors.textSecondary,
                            }}
                          >
                            Latitude
                          </p>

                          <p className="text-xl font-bold">
  {displaySoldier.sensorData?.lat
    ? displaySoldier.sensorData.lat.toFixed(6)
    : "N/A"}
</p>
                        </div>

                        <div>
                          <p
                            style={{
                              color:
                                THEME.colors.textSecondary,
                            }}
                          >
                            Longitude
                          </p>

                          <p className="text-xl font-bold">
  {displaySoldier.sensorData?.lon
    ? displaySoldier.sensorData.lon.toFixed(6)
    : "N/A"}
</p>
                        </div>
                      </div>

                      {displaySoldier.sensorData?.panic && (
                        <div
                          style={{
                            marginTop: '20px',
                            padding: '12px',
                            backgroundColor:
                              `${THEME.colors.critical}20`,
                            borderRadius: '8px',
                            color: THEME.colors.critical,
                            fontWeight: 'bold',
                            textAlign: 'center',
                          }}
                        >
                          🚨 PANIC BUTTON ACTIVATED
                        </div>
                      )}
                    </motion.div>

                  </div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-6 rounded-lg border"
                    style={{
                      backgroundColor:
                        THEME.colors.surface,
                      borderColor:
                        THEME.colors.border,
                    }}
                  >
                    <p
                      style={{
                        color:
                          THEME.colors.textSecondary,
                      }}
                    >
                      Waiting for soldier connection...
                    </p>
                  </motion.div>
                )}
              </div>
            </div>
          )}
            {/* Map */}
            {!loading && soldiers.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <h2
                  className="text-xl font-bold mb-4"
                  style={{
                    color: THEME.colors.accent,
                  }}
                >
                  Field Positions
                </h2>

                <SoldierLocationMap
                  soldiers={soldiers}
                />
              </motion.div>
            )}

          </motion.div>
        </main>
      </div>
    </div>
  );

};