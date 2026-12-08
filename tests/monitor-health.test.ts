import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMonitorHealth } from '../src/pages/monitor/monitorHealth.ts';

test('high disk usage overrides a visually stable headline', () => {
  const health = evaluateMonitorHealth({
    deviationAlertCount: 0,
    queuePendingCount: 0,
    cpuUsage: 14.76,
    memoryUsage: 4.21,
    diskUsage: 91.86,
    systemStatus: 'degraded',
    serviceStatus: { postgresql: 'up', redis: 'up', rabbitmq: 'up', clickhouse: 'disabled' },
  });

  assert.equal(health.isStable, false);
  assert.deepEqual(health.reasons, ['disk_high', 'system_degraded']);
  assert.deepEqual(health.unavailableServices, []);
});

test('intentionally disabled optional service does not create pressure by itself', () => {
  const health = evaluateMonitorHealth({
    cpuUsage: 20,
    memoryUsage: 30,
    diskUsage: 40,
    systemStatus: 'healthy',
    serviceStatus: { postgresql: 'up', clickhouse: 'disabled' },
  });

  assert.equal(health.isStable, true);
  assert.deepEqual(health.reasons, []);
});

test('queue backlog and unavailable required service both contribute pressure', () => {
  const health = evaluateMonitorHealth({
    queuePendingCount: 2,
    oldestWaitMs: 1000,
    systemStatus: 'healthy',
    serviceStatus: { postgresql: 'up', redis: 'down' },
  });

  assert.equal(health.isStable, false);
  assert.deepEqual(health.reasons, ['queue_pressure', 'service_unavailable']);
  assert.deepEqual(health.unavailableServices, ['redis']);
});
