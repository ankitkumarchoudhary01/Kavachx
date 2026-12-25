import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';

const rules = await readFile(new URL('../database.rules.json', import.meta.url), 'utf8');
const environment = await initializeTestEnvironment({
  projectId: 'demo-kavachx',
  database: { rules },
});

before(async () => {
  await environment.clearDatabase();
  await environment.withSecurityRulesDisabled(async (context) => {
    await context.database().ref('telemetry/device_01/latest').set({
      schemaVersion: 1,
      deviceId: 'device_01',
      sequence: 1,
      panic: false,
    });
    await context.database().ref('data/device_01/Info/Latest').set({
      heartRate: 80,
      spo2: 98,
      temp: 37,
    });
    await context.database().ref('admin/soldiers/test-profile').set({
      name: 'Test Profile',
      age: 30,
      rank: 'Test Rank',
      unit: 'Test Unit',
      deviceId: 'device_01',
    });
    await context.database().ref('telemetryEvents/device_01/1').set({
      sequence: 1,
      panic: true,
    });
    await context.database().ref('predictions/device_01/historicalLatest').set({
      modelVersion: 'random_forest_forecast_v1',
      status: 'insufficient_history',
    });
  });
});

after(async () => {
  await environment.cleanup();
});

test('unauthenticated clients cannot read telemetry', async () => {
  const context = environment.unauthenticatedContext();
  await assert.rejects(context.database().ref('telemetry').get(), /permission denied/i);
  await assert.rejects(context.database().ref('data').get(), /permission denied/i);
  await assert.rejects(context.database().ref('admin/soldiers').get(), /permission denied/i);
});

test('operators can read latest telemetry but cannot read event history or write', async () => {
  const context = environment.authenticatedContext('operator-1', { operator: true });
  const latest = await context.database().ref('telemetry').get();
  assert.equal(latest.child('device_01/latest/sequence').val(), 1);
  const legacy = await context.database().ref('data').get();
  assert.equal(legacy.child('device_01/Info/Latest/heartRate').val(), 80);
  const roster = await context.database().ref('admin/soldiers').get();
  assert.equal(roster.child('test-profile/name').val(), 'Test Profile');
  const prediction = await context.database().ref('predictions/device_01/historicalLatest').get();
  assert.equal(prediction.child('status').val(), 'insufficient_history');
  await assert.rejects(context.database().ref('telemetryEvents').get(), /permission denied/i);
  await assert.rejects(
    context.database().ref('telemetry/device_01/latest/panic').set(true),
    /permission denied/i,
  );
  await assert.rejects(
    context.database().ref('data/device_01/Info/Latest/heartRate').set(200),
    /permission denied/i,
  );
  await assert.rejects(
    context.database().ref('predictions/device_01/historicalLatest').set({ status: 'ready' }),
    /permission denied/i,
  );
  await assert.rejects(
    context.database().ref('admin/soldiers/test-profile/age').set(31),
    /permission denied/i,
  );
  await assert.rejects(
    context.database().ref('admin/equipment').get(),
    /permission denied/i,
  );
});

test('administrators can read event history but cannot write telemetry', async () => {
  const context = environment.authenticatedContext('admin-1', { admin: true });
  const events = await context.database().ref('telemetryEvents').get();
  assert.equal(events.child('device_01/1/panic').val(), true);
  const indexedEvents = await context.database()
    .ref('telemetryEvents/device_01')
    .orderByChild('sequence')
    .limitToLast(1)
    .get();
  assert.equal(indexedEvents.numChildren(), 1);
  await context.database().ref('/').update({
    'admin/soldiers/demo-profile': {
      deviceId: 'device_02',
      name: 'Demo Test Profile',
      age: 32,
    },
  });
  const profile = await context.database().ref('admin/soldiers/demo-profile').get();
  assert.equal(profile.child('name').val(), 'Demo Test Profile');
  await assert.rejects(
    context.database().ref('telemetry/device_01/latest/panic').set(true),
    /permission denied/i,
  );
});

test('authenticated accounts without a role cannot read telemetry', async () => {
  const context = environment.authenticatedContext('unassigned-user');
  await assert.rejects(context.database().ref('telemetry').get(), /permission denied/i);
  await assert.rejects(context.database().ref('data').get(), /permission denied/i);
  await assert.rejects(context.database().ref('admin/soldiers').get(), /permission denied/i);
});
