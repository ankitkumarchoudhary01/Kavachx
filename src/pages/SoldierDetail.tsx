import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

import {
  ArrowLeft,
  Download,
  Share2,
  AlertCircle,
} from 'lucide-react';

import { onValue, ref } from 'firebase/database';
import { db } from '../config/firebase';

import { normalizeSoldier } from '../utils/normalizeSoldier';
import { parseAdminPersonnelDirectory } from '../utils/personnel';

import { THEME } from '../config/theme';

import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';

import { VitalSignsCard } from '../components/soldier/VitalSignsCard';

import type { Soldier } from '../types/soldier';

const formatSensorValue = (value: number, decimalPlaces = 0): string =>
  Number.isFinite(value) ? value.toFixed(decimalPlaces) : 'N/A';

export function SoldierDetail() {
  const { id } = useParams<{ id: string }>();

  const navigate = useNavigate();

  const [soldier, setSoldier] = useState<Soldier | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const loading = Boolean(id && loadedId !== id);

  // Firebase realtime listener
  useEffect(() => {
    if (!id) return;

    let canonicalSoldier: Soldier | null = null;
    let legacySoldier: Soldier | null = null;
    let personnelProfile: Soldier['profile'] | null = null;
    let canonicalReady = false;
    let legacyReady = false;
    let canonicalFailed = false;
    let legacyFailed = false;
    const publish = () => {
      const current = canonicalSoldier ?? legacySoldier;
      setSoldier(current
        ? {
            ...current,
            profile: personnelProfile ?? undefined,
            name: personnelProfile?.name ?? current.name,
            rank: personnelProfile?.rank ?? current.rank,
            unit: personnelProfile?.unit ?? current.unit,
          }
        : null);
      if (canonicalReady && legacyReady) {
        setLoadError(
          canonicalFailed && legacyFailed
            ? 'Unable to load telemetry. Check your account permissions and data connection.'
            : null
        );
        setLoadedId(id);
      }
    };

    const unsubscribeCanonical = onValue(
      ref(db, `telemetry/${id}/latest`),
      (snapshot) => {
        const raw = snapshot.val();
        canonicalSoldier = raw ? normalizeSoldier(raw, id) : null;
        canonicalFailed = false;
        canonicalReady = true;
        publish();
      },
      (error) => {
        console.error('Unable to read canonical soldier telemetry:', error);
        canonicalFailed = true;
        canonicalReady = true;
        publish();
      }
    );
    const unsubscribeLegacy = onValue(
      ref(db, `data/${id}/Info/Latest`),
      (snapshot) => {
        const raw = snapshot.val();
        legacySoldier = raw ? normalizeSoldier(raw, id) : null;
        legacyFailed = false;
        legacyReady = true;
        publish();
      },
      (error) => {
        console.error('Unable to read legacy soldier telemetry:', error);
        legacyFailed = true;
        legacyReady = true;
        publish();
      }
    );
    const unsubscribePersonnel = onValue(
      ref(db, 'admin/soldiers'),
      (snapshot) => {
        personnelProfile = parseAdminPersonnelDirectory(snapshot.val())[id] ?? null;
        setProfileError(null);
        publish();
      },
      (error) => {
        console.error('Unable to read soldier personnel profile:', error);
        setProfileError('Personnel details are unavailable. Check Firebase permissions and connectivity.');
      }
    );

    return () => {
      unsubscribeCanonical();
      unsubscribeLegacy();
      unsubscribePersonnel();
    };
  }, [id]);

  if (!id) {
    return <p role="alert">Soldier ID is missing.</p>;
  }

  // Loading State
  if (loading) {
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
          <Sidebar />

          <main className="flex-1 flex items-center justify-center">
            <p>Loading soldier data...</p>
          </main>
        </div>
      </div>
    );
  }

  // No Soldier
  if (!soldier) {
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
          <Sidebar />

          <main className="flex-1 flex items-center justify-center">
            <p role={loadError ? 'alert' : undefined}>{loadError ?? 'Soldier not found'}</p>
          </main>
        </div>
      </div>
    );
  }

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
        <Sidebar />

        <main className="flex-1 overflow-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="p-8"
          >
            {soldier.dataState !== 'online' && (
              <div
                role="status"
                className="mb-5 border-l-2 px-4 py-3 text-sm"
                style={{
                  borderColor: THEME.colors.high,
                  background: `${THEME.colors.high}0A`,
                  color: THEME.colors.textSecondary,
                }}
              >
                This reading is {soldier.dataState} and is not verified as live telemetry. Do not use it as an operational alert.
              </div>
            )}
            {profileError && (
              <div
                role="status"
                className="mb-5 border-l-2 px-4 py-3 text-sm"
                style={{
                  borderColor: THEME.colors.high,
                  background: `${THEME.colors.high}0A`,
                  color: THEME.colors.textSecondary,
                }}
              >
                {profileError}
              </div>
            )}

            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigate(-1)}
                  className="p-2 rounded hover:opacity-80"
                  style={{ color: THEME.colors.accent }}
                >
                  <ArrowLeft size={24} />
                </button>

                <div>
                  <h1
                    className="text-3xl font-bold"
                    style={{ color: THEME.colors.accent }}
                  >
                    {soldier.profile?.name ?? soldier.name}
                  </h1>

                  <p style={{ color: THEME.colors.textSecondary }}>
                    {soldier.profile
                      ? `${soldier.profile.rank ?? 'Rank not provided'} · ${soldier.profile.unit ?? 'Unit not provided'}`
                      : `${soldier.unit || 'Field Unit'} · Personnel not assigned`}
                  </p>
                </div>
              </div>

              {/* Buttons */}
              <div className="flex items-center gap-2">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  className="px-4 py-2 rounded border flex items-center gap-2"
                  style={{
                    borderColor: THEME.colors.border,
                    color: THEME.colors.text,
                  }}
                >
                  <Download size={18} />
                  Export
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  className="px-4 py-2 rounded border flex items-center gap-2"
                  style={{
                    borderColor: THEME.colors.border,
                    color: THEME.colors.text,
                  }}
                >
                  <Share2 size={18} />
                  Share
                </motion.button>
              </div>
            </div>

            {soldier.profile && (
              <section
                className="intel-panel mb-8 p-5"
                aria-labelledby="personnel-profile-heading"
              >
                <h2
                  id="personnel-profile-heading"
                  className="mb-4 text-lg font-bold"
                  style={{ color: THEME.colors.accent }}
                >
                  Personnel Profile
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    { label: 'Device ID', value: id },
                    { label: 'Age', value: soldier.profile.age !== undefined ? `${soldier.profile.age}` : 'Not provided' },
                    { label: 'Rank', value: soldier.profile.rank ?? 'Not provided' },
                    { label: 'Unit', value: soldier.profile.unit ?? 'Not provided' },
                    { label: 'Specialty', value: soldier.profile.specialty ?? 'Not provided' },
                    { label: 'Assignment', value: soldier.profile.assignment ?? 'Not provided' },
                  ].map((item) => (
                    <div key={item.label}>
                      <div className="text-xs" style={{ color: THEME.colors.textSecondary }}>{item.label}</div>
                      <div className="font-semibold">{item.value}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Vital Signs Card */}
            <div className="mb-8">
              <VitalSignsCard
                vitalSigns={soldier.vitalSigns}
                soldierName={soldier.name}
                status={soldier.status}
              />
            </div>

            {/* Sensor Data */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-6 rounded-lg border mb-8"
              style={{
                backgroundColor: THEME.colors.surface,
                borderColor: THEME.colors.border,
              }}
            >
              <h3
                className="text-lg font-bold mb-6"
                style={{ color: THEME.colors.accent }}
              >
                {soldier.dataState === 'online' ? 'Real-time Sensor Data' : 'Recorded Sensor Data (Unverified)'}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Heart Rate */}
                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    ❤️ Heart Rate
                  </p>

                  <p className="text-2xl font-bold">
                    {formatSensorValue(soldier.sensorData.heartRate)}{Number.isFinite(soldier.sensorData.heartRate) ? ' bpm' : ''}
                  </p>
                </div>

                {/* Temperature */}
                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    🌡️ Temperature
                  </p>

                  <p className="text-2xl font-bold">
                    {formatSensorValue(soldier.sensorData.temp, 2)}{Number.isFinite(soldier.sensorData.temp) ? '°C' : ''}
                  </p>
                </div>

                {/* SpO2 */}
                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    💨 SpO₂
                  </p>

                  <p className="text-2xl font-bold">
                    {formatSensorValue(soldier.sensorData.spo2)}{Number.isFinite(soldier.sensorData.spo2) ? '%' : ''}
                  </p>
                </div>

                {/* Accelerometer */}
                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    📱 AX
                  </p>

                  <p className="font-bold">
                    {formatSensorValue(soldier.sensorData.ax)}
                  </p>
                </div>

                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    📱 AY
                  </p>

                  <p className="font-bold">
                    {formatSensorValue(soldier.sensorData.ay)}
                  </p>
                </div>

                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    📱 AZ
                  </p>

                  <p className="font-bold">
                    {formatSensorValue(soldier.sensorData.az)}
                  </p>
                </div>

                {/* Gyroscope */}
                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    🔄 GXR
                  </p>

                  <p className="font-bold">
                    {formatSensorValue(soldier.sensorData.gxr)}
                  </p>
                </div>

                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    🔄 GYR
                  </p>

                  <p className="font-bold">
                    {formatSensorValue(soldier.sensorData.gyr)}
                  </p>
                </div>

                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    🔄 GZR
                  </p>

                  <p className="font-bold">
                    {formatSensorValue(soldier.sensorData.gzr)}
                  </p>
                </div>

                {/* GPS */}
                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    📍 Latitude
                  </p>

                  <p className="font-bold">
                    {Number.isFinite(soldier.sensorData.lat) ? soldier.sensorData.lat.toFixed(6) : 'N/A'}
                  </p>
                </div>

                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    📍 Longitude
                  </p>

                  <p className="font-bold">
                    {Number.isFinite(soldier.sensorData.lon) ? soldier.sensorData.lon.toFixed(6) : 'N/A'}
                  </p>
                </div>

                <div>
                  <p style={{ color: THEME.colors.textSecondary }}>
                    ⛰️ Altitude
                  </p>

                  <p className="font-bold">
                    {Number.isFinite(soldier.sensorData.alt) ? `${soldier.sensorData.alt.toFixed(2)} m` : 'N/A'}
                  </p>
                </div>
              </div>

              {/* Timestamp */}
              <div className="mt-6">
                <p style={{ color: THEME.colors.textSecondary }}>
                  🕒 Last Update
                </p>

                <p className="font-bold">
                  {soldier.sensorData.timestamp instanceof Date && soldier.sensorData.timestamp.getTime() > 0
                    ? soldier.sensorData.timestamp.toLocaleString()
                    : 'N/A'}
                </p>
              </div>

              {/* Panic Status */}
              {soldier.sensorData?.panic && (
                <div
                  style={{
                    marginTop: '20px',
                    padding: '12px',
                    backgroundColor: `${THEME.colors.critical}20`,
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

            {/* Mission & Readiness */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-6 rounded-lg border"
              style={{
                backgroundColor: THEME.colors.surface,
                borderColor: THEME.colors.border,
              }}
            >
              <h3
                className="text-lg font-bold mb-6"
                style={{ color: THEME.colors.accent }}
              >
                Mission & Readiness
              </h3>

              <div className="space-y-5">
                {/* Fatigue */}
                <div>
                  <div className="flex justify-between mb-2">
                    <span style={{ color: THEME.colors.textSecondary }}>
                      Fatigue Level
                    </span>

                    <span
                      style={{
                        color: THEME.colors.high,
                        fontWeight: 'bold',
                      }}
                    >
                      {Number.isFinite(soldier.fatigueLevel) ? `${soldier.fatigueLevel.toFixed(0)}%` : 'Not measured'}
                    </span>
                  </div>

                  <div
                    style={{
                      height: '8px',
                      backgroundColor: THEME.colors.border,
                      borderRadius: '4px',
                      overflow: 'hidden',
                    }}
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Number.isFinite(soldier.fatigueLevel) ? soldier.fatigueLevel : 0}%`,
                      }}
                      transition={{ duration: 0.5 }}
                      style={{
                        height: '100%',
                        backgroundColor: THEME.colors.high,
                      }}
                    />
                  </div>
                </div>

                {/* Hydration */}
                <div>
                  <div className="flex justify-between mb-2">
                    <span style={{ color: THEME.colors.textSecondary }}>
                      Hydration Level
                    </span>

                    <span
                      style={{
                        color: THEME.colors.safe,
                        fontWeight: 'bold',
                      }}
                    >
                      {Number.isFinite(soldier.hydrationLevel) ? `${soldier.hydrationLevel.toFixed(0)}%` : 'Not measured'}
                    </span>
                  </div>

                  <div
                    style={{
                      height: '8px',
                      backgroundColor: THEME.colors.border,
                      borderRadius: '4px',
                      overflow: 'hidden',
                    }}
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Number.isFinite(soldier.hydrationLevel) ? soldier.hydrationLevel : 0}%`,
                      }}
                      transition={{ duration: 0.5 }}
                      style={{
                        height: '100%',
                        backgroundColor: THEME.colors.safe,
                      }}
                    />
                  </div>
                </div>

                {/* Recommendations */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  className="p-4 rounded border mt-4"
                  style={{
                    backgroundColor: THEME.colors.surfaceLight,
                    borderColor: THEME.colors.border,
                  }}
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle
                      size={18}
                      style={{
                        color: THEME.colors.high,
                        marginTop: 2,
                      }}
                    />

                    <div>
                      <p
                        style={{
                          color: THEME.colors.text,
                          fontSize: '0.9rem',
                          fontWeight: '500',
                        }}
                      >
                        Recommended Actions
                      </p>

                      <ul
                        style={{
                          color: THEME.colors.textSecondary,
                          fontSize: '0.85rem',
                          marginTop: '8px',
                        }}
                        className="space-y-1"
                      >
                        <li>• Monitor live vitals continuously</li>
                        <li>• Ensure hydration is maintained</li>
                        <li>• Verify GPS signal stability</li>
                        <li>• Observe panic status regularly</li>
                      </ul>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        </main>
      </div>
    </div>
  );
}