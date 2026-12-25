import { useEffect, useMemo, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { Activity, AlertTriangle, Clock3, ShieldCheck } from 'lucide-react';
import { THEME } from '../config/theme';
import { db } from '../config/firebase';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';
import { TELEMETRY_STALE_AFTER_MS } from '../types/telemetry';

interface SyntheticForecastPreview {
  history: Array<{
    step: string;
    heartRate: number;
    spo2: number;
    temp: number;
  }>;
  forecast: {
    heartRate: number;
    spo2: number;
    temp: number;
  };
  riskLevel: 'NORMAL' | 'WARNING';
}

const SYNTHETIC_PREVIEWS_BY_DEVICE: Record<string, SyntheticForecastPreview> = {
  ESP32D01: {
    history: [
      { step: 'T-3', heartRate: 77, spo2: 98, temp: 36.7 },
      { step: 'T-2', heartRate: 78, spo2: 98, temp: 36.8 },
      { step: 'T-1', heartRate: 78, spo2: 98, temp: 36.8 },
    ],
    forecast: { heartRate: 79, spo2: 98, temp: 36.8 },
    riskLevel: 'NORMAL',
  },
  ESP32D02: {
    history: [
      { step: 'T-3', heartRate: 101, spo2: 96, temp: 37.2 },
      { step: 'T-2', heartRate: 105, spo2: 96, temp: 37.3 },
      { step: 'T-1', heartRate: 108, spo2: 95, temp: 37.4 },
    ],
    forecast: { heartRate: 112, spo2: 94, temp: 37.5 },
    riskLevel: 'WARNING',
  },
  ESP32D03: {
    history: [
      { step: 'T-3', heartRate: 81, spo2: 97, temp: 36.9 },
      { step: 'T-2', heartRate: 82, spo2: 97, temp: 36.9 },
      { step: 'T-1', heartRate: 82, spo2: 98, temp: 36.8 },
    ],
    forecast: { heartRate: 83, spo2: 97, temp: 36.9 },
    riskLevel: 'NORMAL',
  },
};

interface HistoricalForecast {
  modelVersion: string;
  deviceId: string;
  status: 'ready' | 'insufficient_history' | 'unavailable_data';
  reason?: string;
  sequence: number | null;
  lastObservedAt: number | null;
  lastPredictionTime: number;
  horizon?: string;
  historyRecords: number;
  historyWindows: number;
  trainingWindows: number;
  minimumHistoryWindows: number;
  validationWindows?: number;
  minimumHistoryRecords: number;
  forecast?: {
    heartRate: number;
    spo2: number;
    temp: number;
  };
  riskLevel?: 'NORMAL' | 'WARNING' | 'CRITICAL';
  riskReason?: string | null;
  validationMae?: {
    heartRate: number;
    spo2: number;
    temp: number;
  };
}

interface PredictionEntry {
  loaded: boolean;
  failed: boolean;
  forecast: HistoricalForecast | null;
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const isNonNegativeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const parseForecast = (value: unknown, deviceId: string): HistoricalForecast | null => {
  const record = asRecord(value);
  if (
    !record ||
    record.deviceId !== deviceId ||
    !['ready', 'insufficient_history', 'unavailable_data'].includes(String(record.status)) ||
    typeof record.modelVersion !== 'string' ||
    !isNonNegativeInteger(record.lastPredictionTime) ||
    !isNonNegativeInteger(record.historyRecords) ||
    !isNonNegativeInteger(record.historyWindows) ||
    !isNonNegativeInteger(record.trainingWindows) ||
    !isNonNegativeInteger(record.minimumHistoryWindows) ||
    !isNonNegativeInteger(record.minimumHistoryRecords)
  ) {
    return null;
  }

  const forecastRecord = asRecord(record.forecast);
  const maeRecord = asRecord(record.validationMae);
  const hasForecast =
    forecastRecord &&
    Number.isFinite(forecastRecord.heartRate) &&
    Number.isFinite(forecastRecord.spo2) &&
    Number.isFinite(forecastRecord.temp);
  const hasMae =
    maeRecord &&
    Number.isFinite(maeRecord.heartRate) &&
    Number.isFinite(maeRecord.spo2) &&
    Number.isFinite(maeRecord.temp);

  if (
    record.status === 'ready' &&
    (!hasForecast ||
      !hasMae ||
      !['NORMAL', 'WARNING', 'CRITICAL'].includes(String(record.riskLevel)))
  ) {
    return null;
  }

  return {
    modelVersion: record.modelVersion,
    deviceId,
    status: record.status as HistoricalForecast['status'],
    reason: typeof record.reason === 'string' ? record.reason : undefined,
    sequence: typeof record.sequence === 'number' ? record.sequence : null,
    lastObservedAt: typeof record.lastObservedAt === 'number' ? record.lastObservedAt : null,
    lastPredictionTime: record.lastPredictionTime,
    horizon: typeof record.horizon === 'string' ? record.horizon : undefined,
    historyRecords: record.historyRecords,
    historyWindows: record.historyWindows,
    trainingWindows: record.trainingWindows,
    minimumHistoryWindows: record.minimumHistoryWindows,
    validationWindows: typeof record.validationWindows === 'number' ? record.validationWindows : undefined,
    minimumHistoryRecords: record.minimumHistoryRecords,
    forecast: hasForecast
      ? {
          heartRate: forecastRecord.heartRate as number,
          spo2: forecastRecord.spo2 as number,
          temp: forecastRecord.temp as number,
        }
      : undefined,
    riskLevel: ['NORMAL', 'WARNING', 'CRITICAL'].includes(String(record.riskLevel))
      ? record.riskLevel as HistoricalForecast['riskLevel']
      : undefined,
    riskReason: typeof record.riskReason === 'string' ? record.riskReason : null,
    validationMae: hasMae
      ? {
          heartRate: maeRecord.heartRate as number,
          spo2: maeRecord.spo2 as number,
          temp: maeRecord.temp as number,
        }
      : undefined,
  };
};

const riskColor = (riskLevel: HistoricalForecast['riskLevel']): string => {
  if (riskLevel === 'CRITICAL') return THEME.colors.critical;
  if (riskLevel === 'WARNING') return THEME.colors.high;
  return THEME.colors.safe;
};

export function HealthForecasts() {
  const [canonicalIds, setCanonicalIds] = useState<string[]>([]);
  const [legacyIds, setLegacyIds] = useState<string[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<Record<string, PredictionEntry>>({});
  const [now, setNow] = useState(0);

  useEffect(() => {
    const pendingReads = new Set(['telemetry', 'data']);
    const finishRead = (source: string) => {
      if (!pendingReads.delete(source)) return;
      if (pendingReads.size === 0) setDirectoryLoading(false);
    };

    const unsubscribeCanonical = onValue(
      ref(db, 'telemetry'),
      (snapshot) => {
        const devices = asRecord(snapshot.val()) ?? {};
        setCanonicalIds(
          Object.entries(devices)
            .filter(([, device]) => asRecord(asRecord(device)?.latest) !== null)
            .map(([deviceId]) => deviceId)
            .sort()
        );
        finishRead('telemetry');
      },
      (error) => {
        console.error('Unable to load devices for health forecasts:', error);
        setDirectoryError('Unable to load the device roster. Check Firebase access and connectivity.');
        finishRead('telemetry');
      }
    );

    const unsubscribeLegacy = onValue(
      ref(db, 'data'),
      (snapshot) => {
        const devices = asRecord(snapshot.val()) ?? {};
        setLegacyIds(
          Object.entries(devices)
            .filter(([, device]) => asRecord(asRecord(asRecord(device)?.Info)?.Latest) !== null)
            .map(([deviceId]) => deviceId)
            .sort()
        );
        finishRead('data');
      },
      (error) => {
        console.error('Unable to load legacy devices for health forecasts:', error);
        setDirectoryError('Unable to load legacy device records. Check Firebase access and connectivity.');
        finishRead('data');
      }
    );

    return () => {
      unsubscribeCanonical();
      unsubscribeLegacy();
    };
  }, []);

  useEffect(() => {
    const unsubscribePredictions = canonicalIds.map((deviceId) =>
      onValue(
        ref(db, `predictions/${deviceId}/historicalLatest`),
        (snapshot) => {
          setPredictions((current) => ({
            ...current,
            [deviceId]: {
              loaded: true,
              failed: false,
              forecast: parseForecast(snapshot.val(), deviceId),
            },
          }));
        },
        (error) => {
          console.error(`Unable to load historical forecast for ${deviceId}:`, error);
          setPredictions((current) => ({
            ...current,
            [deviceId]: { loaded: true, failed: true, forecast: null },
          }));
        }
      )
    );
    return () => unsubscribePredictions.forEach((unsubscribe) => unsubscribe());
  }, [canonicalIds]);

  useEffect(() => {
    const initialUpdate = window.setTimeout(() => setNow(Date.now()), 0);
    const interval = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(interval);
    };
  }, []);

  const deviceIds = useMemo(
    () => Array.from(new Set([...canonicalIds, ...legacyIds])).sort(),
    [canonicalIds, legacyIds]
  );
  const isFreshForecast = (forecast: HistoricalForecast | null | undefined) =>
    forecast?.status === 'ready' &&
    forecast.lastObservedAt !== null &&
    forecast.lastObservedAt !== undefined &&
    now - forecast.lastObservedAt <= TELEMETRY_STALE_AFTER_MS;
  const readyCount = canonicalIds.filter((deviceId) =>
    isFreshForecast(predictions[deviceId]?.forecast)
  ).length;
  const elevatedCount = canonicalIds.filter((deviceId) => {
    const forecast = predictions[deviceId]?.forecast;
    return forecast?.status === 'ready' &&
      isFreshForecast(forecast) &&
      ['WARNING', 'CRITICAL'].includes(forecast.riskLevel ?? '');
  }).length;

  return (
    <div style={{ backgroundColor: THEME.colors.background, minHeight: '100vh', color: THEME.colors.text }}>
      <Header />
      <div className="flex">
        <div className="sticky top-0 h-screen">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-x-hidden">
          <div className="p-6 lg:p-8 intel-grid">
            <header
              className="intel-panel mb-6 p-5"
              style={{ borderColor: THEME.colors.border }}
            >
              <div className="flex items-center gap-3">
                <Activity size={24} style={{ color: THEME.colors.accent }} />
                <div>
                  <div className="text-[10px] tracking-[0.18em]" style={{ color: THEME.colors.textSecondary }}>
                    PERSONNEL HEALTH / HISTORICAL FORECASTS
                  </div>
                  <h1 className="text-2xl font-extrabold">Health Risk Forecasts</h1>
                </div>
              </div>
              <p className="mt-3 text-sm" style={{ color: THEME.colors.textSecondary }}>
                Random Forest regression estimates the next sensor reading from recent verified history.
                Forecasts are advisory, depend on sensor reporting cadence, and are not medical diagnoses.
              </p>
            </header>

            <div
              role="note"
              className="intel-panel mb-6 p-4"
              style={{
                borderLeft: `3px solid ${THEME.colors.high}`,
                color: THEME.colors.textSecondary,
              }}
            >
              <strong style={{ color: THEME.colors.high }}>Operational limitation:</strong>{' '}
              Predictions require consecutive, authenticated gateway history. Legacy readings are not
              used for model training, and any warning must be independently assessed by qualified personnel.
            </div>

            {directoryError && (
              <div
                role="alert"
                className="intel-panel mb-6 p-4"
                style={{ color: THEME.colors.critical, borderColor: THEME.colors.critical }}
              >
                {directoryError}
              </div>
            )}

            <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                { label: 'Verified Devices', value: canonicalIds.length, icon: Activity, color: THEME.colors.accent },
                { label: 'Forecasts Ready', value: readyCount, icon: ShieldCheck, color: THEME.colors.safe },
                { label: 'Elevated Forecasts', value: elevatedCount, icon: AlertTriangle, color: THEME.colors.high },
              ].map((metric) => (
                <div key={metric.label} className="intel-panel p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <span style={{ color: THEME.colors.textSecondary }}>{metric.label}</span>
                    <metric.icon size={22} style={{ color: metric.color }} />
                  </div>
                  <div className="text-3xl font-bold" style={{ color: metric.color }}>{metric.value}</div>
                </div>
              ))}
            </div>

            {directoryLoading && (
              <div role="status" className="intel-panel p-5" style={{ color: THEME.colors.accent }}>
                Loading verified device history…
              </div>
            )}

            {!directoryLoading && deviceIds.length === 0 && !directoryError && (
              <div role="status" className="intel-panel p-5" style={{ color: THEME.colors.textSecondary }}>
                No sensor devices are registered. Connect a device through the authenticated telemetry gateway
                to begin collecting model-ready history.
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {deviceIds.map((deviceId) => {
                const isCanonical = canonicalIds.includes(deviceId);
                const entry = predictions[deviceId];
                const forecast = entry?.forecast;
                const syntheticPreview = SYNTHETIC_PREVIEWS_BY_DEVICE[deviceId];
                const stale = forecast?.lastObservedAt === null ||
                  (forecast?.lastObservedAt !== undefined &&
                    now - forecast.lastObservedAt > TELEMETRY_STALE_AFTER_MS);
                const risk = forecast?.riskLevel;
                const color = riskColor(risk);

                return (
                  <article
                    key={deviceId}
                    className="intel-panel p-5"
                    style={{ borderColor: risk ? color : THEME.colors.border }}
                  >
                    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold">{deviceId}</h2>
                        <p className="text-xs" style={{ color: THEME.colors.textSecondary }}>
                          {isCanonical ? 'Authenticated gateway history' : 'Legacy telemetry source'}
                        </p>
                      </div>
                      <span
                        className="rounded border px-2 py-1 text-[10px] font-bold tracking-wider"
                        style={{
                          color: !isCanonical
                            ? THEME.colors.high
                            : entry?.failed
                              ? THEME.colors.critical
                              : risk
                                ? color
                                : THEME.colors.textSecondary,
                          borderColor: !isCanonical
                            ? THEME.colors.high
                            : entry?.failed
                              ? THEME.colors.critical
                              : risk
                                ? color
                                : THEME.colors.border,
                        }}
                      >
                        {!isCanonical
                          ? 'GATEWAY REQUIRED'
                          : entry?.failed
                            ? 'PREDICTION READ ERROR'
                            : risk
                              ? stale
                                ? 'FORECAST STALE'
                                : `FORECAST / ${risk}`
                              : forecast?.status === 'insufficient_history'
                                ? 'COLLECTING HISTORY'
                                : forecast?.status === 'unavailable_data'
                                  ? 'DATA UNAVAILABLE'
                                  : 'PREDICTOR NOT REPORTING'}
                      </span>
                    </div>

                    {!isCanonical && (
                      <p className="text-sm" style={{ color: THEME.colors.textSecondary }}>
                        This source has no trusted event history. Migrate this device to the gateway before
                        generating forecasts.
                      </p>
                    )}

                    {isCanonical && entry?.failed && (
                      <p role="alert" className="text-sm" style={{ color: THEME.colors.critical }}>
                        Forecast access failed. Check the operator role and Firebase connection.
                      </p>
                    )}

                    {isCanonical && !entry?.failed && !forecast && (
                      <p className="text-sm" style={{ color: THEME.colors.textSecondary }}>
                        Waiting for the Random Forest service to publish a forecast for this device.
                      </p>
                    )}

                    {isCanonical && forecast?.status === 'insufficient_history' && (
                      <div>
                        <p className="text-sm" style={{ color: THEME.colors.textSecondary }}>
                          {forecast.historyWindows} of {forecast.minimumHistoryWindows} required consecutive
                          history windows available ({forecast.historyRecords} valid readings).
                          No prediction is shown until chronological validation is possible.
                        </p>
                        <div className="mt-3 h-2 overflow-hidden rounded" style={{ backgroundColor: THEME.colors.border }}>
                          <div
                            style={{
                              width: `${Math.min(100, (forecast.historyWindows / forecast.minimumHistoryWindows) * 100)}%`,
                              height: '100%',
                              backgroundColor: THEME.colors.accent,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {isCanonical && forecast?.status === 'unavailable_data' && (
                      <p className="text-sm" style={{ color: THEME.colors.textSecondary }}>
                        {forecast.reason ?? 'The latest verified reading is not suitable for a forecast.'}
                      </p>
                    )}

                    {isCanonical && forecast?.status === 'ready' && forecast.forecast && forecast.validationMae && (
                      <>
                        <div className="mb-4 grid grid-cols-3 gap-3">
                          {[
                            { label: 'Next HR', value: `${forecast.forecast.heartRate} bpm` },
                            { label: 'Next SpO₂', value: `${forecast.forecast.spo2}%` },
                            { label: 'Next Temp', value: `${forecast.forecast.temp}°C` },
                          ].map((reading) => (
                            <div key={reading.label} className="rounded p-3" style={{ backgroundColor: THEME.colors.surfaceLight }}>
                              <div className="text-xs" style={{ color: THEME.colors.textSecondary }}>{reading.label}</div>
                              <div className="mt-1 font-bold">{reading.value}</div>
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center gap-2 text-sm" style={{ color: THEME.colors.textSecondary }}>
                          <Clock3 size={16} />
                          {forecast.lastObservedAt
                            ? `Based on data received ${new Date(forecast.lastObservedAt).toLocaleString()}`
                            : 'Observation time unavailable'}
                        </div>
                        <div className="mt-3 text-xs" style={{ color: THEME.colors.textSecondary }}>
                          Chronological holdout MAE — HR: {forecast.validationMae.heartRate},
                          {' '}SpO₂: {forecast.validationMae.spo2}, temperature: {forecast.validationMae.temp}.
                          {' '}Trained on {forecast.trainingWindows} windows; model {forecast.modelVersion}.
                        </div>
                        {forecast.riskReason && (
                          <div className="mt-3 flex items-center gap-2 text-sm" style={{ color }}>
                            <AlertTriangle size={16} />
                            {forecast.riskReason}
                          </div>
                        )}
                        {stale && (
                          <p className="mt-3 text-xs" style={{ color: THEME.colors.high }}>
                            This forecast is based on stale telemetry and must not be treated as a live assessment.
                          </p>
                        )}
                      </>
                    )}

                    {syntheticPreview && forecast?.status !== 'ready' && (
                      <div
                        role="note"
                        className="mt-5 rounded border p-4"
                        style={{ borderColor: THEME.colors.accent, backgroundColor: THEME.colors.surfaceLight }}
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-bold">Synthetic preview mapped to {deviceId}</h3>
                          <span
                            className="rounded border px-2 py-1 text-[10px] font-bold tracking-wider"
                            style={{ color: THEME.colors.accent, borderColor: THEME.colors.accent }}
                          >
                            NOT LIVE / NOT MODEL OUTPUT
                          </span>
                        </div>
                        <p className="mb-3 text-xs" style={{ color: THEME.colors.textSecondary }}>
                          Example values only. They are not derived from this device&apos;s readings and do not affect
                          alerts, model training, or operational metrics.
                        </p>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead style={{ color: THEME.colors.textSecondary }}>
                              <tr>
                                <th className="p-2">Sample</th>
                                <th className="p-2">HR</th>
                                <th className="p-2">SpO₂</th>
                                <th className="p-2">Temp</th>
                              </tr>
                            </thead>
                            <tbody>
                              {syntheticPreview.history.map((reading) => (
                                <tr key={reading.step} style={{ borderTop: `1px solid ${THEME.colors.border}` }}>
                                  <td className="p-2">{reading.step}</td>
                                  <td className="p-2">{reading.heartRate} bpm</td>
                                  <td className="p-2">{reading.spo2}%</td>
                                  <td className="p-2">{reading.temp}°C</td>
                                </tr>
                              ))}
                              <tr
                                className="font-bold"
                                style={{
                                  borderTop: `1px solid ${THEME.colors.accent}`,
                                  color: THEME.colors.accent,
                                }}
                              >
                                <td className="p-2">Example forecast / {syntheticPreview.riskLevel}</td>
                                <td className="p-2">{syntheticPreview.forecast.heartRate} bpm</td>
                                <td className="p-2">{syntheticPreview.forecast.spo2}%</td>
                                <td className="p-2">{syntheticPreview.forecast.temp}°C</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

          </div>
        </main>
      </div>
    </div>
  );
}
