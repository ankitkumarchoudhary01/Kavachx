import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from '../../config/firebase';
import { THEME } from '../../config/theme';
import { normalizeSoldier } from '../../utils/normalizeSoldier';
import type { Soldier } from '../../types/soldier';

type PanicEvent = {
  deviceId: string;
  soldier: Soldier;
};

const fmt = (n: number, digits = 4) => (Number.isFinite(n) ? n.toFixed(digits) : 'N/A');

export const PanicAlertOverlay: React.FC = () => {
  const [panicEvents, setPanicEvents] = useState<PanicEvent[]>([]);
  const [dismissedDevices, setDismissedDevices] = useState<string[]>([]);
  const lastPanicValuesRef = useRef<Record<string, number>>({});
  const [listenerError, setListenerError] = useState(false);

  useEffect(() => {
    const unsubscribe = onValue(ref(db, 'telemetry'), (snapshot) => {
      const devices = snapshot.val() as Record<string, { latest?: unknown }> | null;
      const currentPanicValues: Record<string, number> = {};
      const activeEvents = Object.entries(devices ?? {}).flatMap(([deviceId, device]) => {
        const latest = device?.latest;
        const isPanic = typeof latest === 'object' && latest !== null && 'panic' in latest && latest.panic === true;
        currentPanicValues[deviceId] = isPanic ? 1 : 0;
        if (!isPanic) return [];
        return [{ deviceId, soldier: normalizeSoldier(latest, deviceId) }];
      });
      const risingDeviceIds = activeEvents
        .filter((event) => lastPanicValuesRef.current[event.deviceId] !== 1)
        .map((event) => event.deviceId);
      lastPanicValuesRef.current = currentPanicValues;
      setPanicEvents(activeEvents);
      setDismissedDevices((current) =>
        current.filter((deviceId) =>
          activeEvents.some((event) => event.deviceId === deviceId) &&
          !risingDeviceIds.includes(deviceId)
        )
      );
      setListenerError(false);
    }, (error) => {
      console.error('Unable to monitor panic telemetry:', error);
      setListenerError(true);
    });

    return () => unsubscribe();
  }, []);

  const panicEvent = panicEvents.find((event) => !dismissedDevices.includes(event.deviceId)) ?? null;

  const content = useMemo(() => {
    if (!panicEvent) return null;
    const s = panicEvent.soldier;

    const lat = s.location?.latitude ?? s.sensorData?.lat ?? NaN;
    const lon = s.location?.longitude ?? s.sensorData?.lon ?? NaN;
    const alt = s.location?.altitude ?? s.sensorData?.alt ?? NaN;

    return {
      title: 'PANIC ALERT',
      soldierName: s.name,
      soldierId: s.id,
      rank: s.rank,
      unit: s.unit,
      status: s.status,
      heartRate: s.vitalSigns.heartRate,
      temp: s.vitalSigns.bodyTemperature,
      spo2: s.vitalSigns.bloodOxygen,
      lat,
      lon,
      alt,
    };
  }, [panicEvent]);

  if (!panicEvent || !content) {
    return listenerError ? (
      <div role="alert" style={{
        position: 'fixed',
        top: 16,
        right: 16,
        zIndex: 99999,
        padding: 12,
        color: '#fff',
        backgroundColor: THEME.colors.critical,
        borderRadius: 8,
      }}>
        Panic monitoring is unavailable. Check the connection and permissions.
      </div>
    ) : null;
  }

  const critical = THEME.colors.critical;

  return (
    <>
      {/* ✅ local styles for blinking glow */}
      <style>
        {`
          @keyframes panicBlink {
            0%   { box-shadow: 0 0 10px rgba(239,68,68,0.35), 0 0 0 rgba(239,68,68,0.0); transform: scale(1); }
            50%  { box-shadow: 0 0 28px rgba(239,68,68,0.95), 0 0 60px rgba(239,68,68,0.55); transform: scale(1.01); }
            100% { box-shadow: 0 0 10px rgba(239,68,68,0.35), 0 0 0 rgba(239,68,68,0.0); transform: scale(1); }
          }
          .panic-blink {
            animation: panicBlink 0.85s infinite;
          }
        `}
      </style>

      <div
        role="dialog"
        aria-modal="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          backgroundColor: 'rgba(0,0,0,0.70)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
        }}
        // ✅ do NOT close on backdrop click
      >
        <div
          className="panic-blink"
          style={{
            width: 'min(760px, 100%)',
            borderRadius: 12,
            borderWidth: 2,
            borderStyle: 'solid',
            borderColor: critical,
            backgroundColor: THEME.colors.surface,
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: `${critical}22`,
              borderBottomWidth: 1,
              borderBottomStyle: 'solid',
              borderBottomColor: THEME.colors.border,
            }}
          >
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: critical,
                  boxShadow: `0 0 14px ${critical}`,
                }}
              />
              <div>
                <div style={{ fontWeight: 900, letterSpacing: 0.8, color: critical }}>
                  {content.title}
                </div>
                <div style={{ color: THEME.colors.textSecondary, fontSize: 12 }}>
                  Active device panic signal. Dismissing this display does not clear or resolve the device alert.
                </div>
              </div>
            </div>

            {/* no close button (strict) */}
          </div>

          {/* Body */}
          <div style={{ padding: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div
              style={{
                border: `1px solid ${THEME.colors.border}`,
                borderRadius: 10,
                padding: 12,
                backgroundColor: THEME.colors.surfaceLight,
              }}
            >
              <div style={{ fontWeight: 800, color: THEME.colors.accent, marginBottom: 8 }}>
                Soldier Details
              </div>
              <div style={{ color: THEME.colors.text, fontSize: 14, lineHeight: 1.6 }}>
                <div>
                  <span style={{ color: THEME.colors.textSecondary }}>Name:</span> {content.soldierName}
                </div>
                <div>
                  <span style={{ color: THEME.colors.textSecondary }}>ID:</span> {content.soldierId}
                </div>
                <div>
                  <span style={{ color: THEME.colors.textSecondary }}>Rank:</span> {content.rank}
                </div>
                <div>
                  <span style={{ color: THEME.colors.textSecondary }}>Unit:</span> {content.unit}
                </div>
                <div>
                  <span style={{ color: THEME.colors.textSecondary }}>Status:</span>{' '}
                  <span style={{ color: critical, fontWeight: 900 }}>
                    {String(content.status).toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            <div
              style={{
                border: `1px solid ${THEME.colors.border}`,
                borderRadius: 10,
                padding: 12,
                backgroundColor: THEME.colors.surfaceLight,
              }}
            >
              <div style={{ fontWeight: 800, color: THEME.colors.accent, marginBottom: 8 }}>
                Location
              </div>
              <div
                style={{
                  color: THEME.colors.text,
                  fontSize: 14,
                  lineHeight: 1.6,
                  fontFamily: 'monospace',
                }}
              >
                <div>Lat: {fmt(content.lat, 6)}</div>
                <div>Lon: {fmt(content.lon, 6)}</div>
                <div>Alt: {fmt(content.alt, 2)} m</div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const lat = content.lat;
                  const lon = content.lon;
                  if (Number.isFinite(lat) && Number.isFinite(lon)) {
                    window.open(
                      `https://www.google.com/maps?q=${lat},${lon}`,
                      '_blank',
                      'noopener,noreferrer'
                    );
                  }
                }}
                style={{
                  marginTop: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: `1px solid ${THEME.colors.border}`,
                  backgroundColor: THEME.colors.surface,
                  color: THEME.colors.accent,
                  fontWeight: 900,
                  cursor: 'pointer',
                  width: '100%',
                }}
              >
                Open Location in Google Maps
              </button>
            </div>

            <div
              style={{
                gridColumn: '1 / -1',
                border: `1px solid ${THEME.colors.border}`,
                borderRadius: 10,
                padding: 12,
                backgroundColor: THEME.colors.surfaceLight,
              }}
            >
              <div style={{ fontWeight: 800, color: THEME.colors.accent, marginBottom: 8 }}>
                Vital Signs (latest)
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 10,
                  color: THEME.colors.text,
                  fontSize: 14,
                }}
              >
                <div>
                  <div style={{ color: THEME.colors.textSecondary, fontSize: 12 }}>Heart Rate</div>
                  <div style={{ fontWeight: 900 }}>{fmt(content.heartRate, 0)} bpm</div>
                </div>
                <div>
                  <div style={{ color: THEME.colors.textSecondary, fontSize: 12 }}>Temperature</div>
                  <div style={{ fontWeight: 900 }}>{fmt(content.temp, 1)} °C</div>
                </div>
                <div>
                  <div style={{ color: THEME.colors.textSecondary, fontSize: 12 }}>SpO₂</div>
                  <div style={{ fontWeight: 900 }}>{fmt(content.spo2, 1)} %</div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: 16,
              display: 'flex',
              gap: 12,
              justifyContent: 'flex-end',
              borderTop: `1px solid ${THEME.colors.border}`,
              backgroundColor: THEME.colors.surface,
            }}
          >
            <button
              type="button"
              onClick={() => setDismissedDevices((current) => [...current, panicEvent.deviceId])}
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                border: 'none',
                backgroundColor: critical,
                color: '#fff',
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              Dismiss display
            </button>
          </div>
        </div>
      </div>
    </>
  );
};