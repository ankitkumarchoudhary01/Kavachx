import { createHash, timingSafeEqual } from 'node:crypto';
import { getDatabase, ServerValue } from 'firebase-admin/database';
import { initializeApp } from 'firebase-admin/app';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import { onRequest } from 'firebase-functions/v2/https';
import { parseTelemetry, TelemetryValidationError, isValidDeviceId } from './validation.js';

initializeApp();

const deviceTokenHashes = defineSecret('KAVACHX_DEVICE_TOKEN_HASHES');

function tokenMatches(token: string, expectedHash: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(expectedHash)) return false;
  const tokenHash = createHash('sha256').update(token, 'utf8').digest();
  const storedHash = Buffer.from(expectedHash, 'hex');
  return storedHash.length === tokenHash.length && timingSafeEqual(tokenHash, storedHash);
}

export const ingestTelemetry = onRequest(
  {
    region: 'us-central1',
    secrets: [deviceTokenHashes],
    timeoutSeconds: 30,
    memory: '256MiB',
  },
  async (request, response) => {
    response.set('Cache-Control', 'no-store');
    if (request.method !== 'POST') {
      response.set('Allow', 'POST').status(405).json({ error: 'method_not_allowed' });
      return;
    }

    const deviceId = request.header('x-device-id') ?? '';
    if (!isValidDeviceId(deviceId)) {
      response.status(400).json({ error: 'invalid_device_id' });
      return;
    }

    const authorization = request.header('authorization') ?? '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) {
      response.status(401).json({ error: 'device_authentication_required' });
      return;
    }

    let credentials: Record<string, string>;
    try {
      credentials = JSON.parse(deviceTokenHashes.value()) as Record<string, string>;
    } catch (error) {
      logger.error('Device token hash secret is not valid JSON.', error);
      response.status(503).json({ error: 'ingestion_unavailable' });
      return;
    }

    const expectedHash = credentials[deviceId];
    if (typeof expectedHash !== 'string' || !tokenMatches(token, expectedHash)) {
      response.status(403).json({ error: 'device_authentication_failed' });
      return;
    }

    let event;
    try {
      event = parseTelemetry(request.body, deviceId);
    } catch (error) {
      if (error instanceof TelemetryValidationError) {
        response.status(400).json({ error: 'invalid_telemetry', detail: error.message });
        return;
      }
      logger.error('Unexpected telemetry validation failure.', error);
      response.status(500).json({ error: 'ingestion_failed' });
      return;
    }

    const database = getDatabase();
    const sequenceRef = database.ref(`deviceCredentials/${deviceId}/lastSequence`);
    const transaction = await sequenceRef.transaction((current: unknown) => {
      const lastSequence = typeof current === 'number' ? current : 0;
      return event.sequence > lastSequence ? event.sequence : lastSequence;
    });

    if (!transaction.committed || transaction.snapshot.val() !== event.sequence) {
      response.status(409).json({ error: 'sequence_replayed_or_out_of_order' });
      return;
    }

    const eventPath = `telemetryEvents/${deviceId}/${event.sequence}`;
    const previousEvent = await database.ref(eventPath).get();
    const eventHash = createHash('sha256').update(JSON.stringify(event)).digest('hex');
    if (previousEvent.exists()) {
      if (previousEvent.child('payloadHash').val() !== eventHash) {
        response.status(409).json({ error: 'sequence_reused_with_different_payload' });
        return;
      }
      response.status(200).json({ accepted: true, sequence: event.sequence, duplicate: true });
      return;
    }

    const receivedAt = ServerValue.TIMESTAMP;
    const storedEvent = { ...event, receivedAt };
    const latestPath = `telemetry/${deviceId}/latest`;
    const updates = {
      [latestPath]: storedEvent,
      [eventPath]: { ...storedEvent, payloadHash: eventHash },
    };

    try {
      await database.ref().update(updates);
    } catch (error) {
      logger.error('Validated telemetry could not be committed.', {
        deviceId,
        sequence: event.sequence,
        error,
      });
      response.status(503).json({ error: 'telemetry_commit_failed' });
      return;
    }

    response.status(202).json({
      accepted: true,
      sequence: event.sequence,
      receivedAt: Date.now(),
    });
  },
);
