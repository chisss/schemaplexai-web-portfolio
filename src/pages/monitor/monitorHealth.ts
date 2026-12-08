export type MonitorPressureReason =
  | 'quality_alerts'
  | 'queue_pressure'
  | 'service_unavailable'
  | 'cpu_high'
  | 'memory_high'
  | 'disk_high'
  | 'system_degraded';

export interface MonitorHealthInput {
  deviationAlertCount?: number;
  queuePendingCount?: number;
  oldestWaitMs?: number;
  cpuUsage?: number;
  memoryUsage?: number;
  diskUsage?: number;
  systemStatus?: string;
  serviceStatus?: Record<string, string>;
}

export interface MonitorHealthState {
  isStable: boolean;
  reasons: MonitorPressureReason[];
  unavailableServices: string[];
}

export const MONITOR_PRESSURE_THRESHOLDS = {
  cpuPercent: 85,
  memoryPercent: 90,
  diskPercent: 85,
  queueWaitMs: 300_000,
} as const;

const HEALTHY_STATUSES = new Set(['healthy', 'normal', 'ok', 'up']);
const IGNORED_SERVICE_STATUSES = new Set(['up', 'disabled']);
const UNHEALTHY_SERVICE_STATUSES = new Set(['down', 'error', 'failed', 'unavailable', 'degraded']);

export function evaluateMonitorHealth(input: MonitorHealthInput): MonitorHealthState {
  const reasons = new Set<MonitorPressureReason>();
  const normalizedSystemStatus = input.systemStatus?.trim().toLowerCase();
  const unavailableServices = Object.entries(input.serviceStatus ?? {})
    .filter(([, status]) => {
      const normalizedStatus = status.trim().toLowerCase();
      return UNHEALTHY_SERVICE_STATUSES.has(normalizedStatus)
        || (!IGNORED_SERVICE_STATUSES.has(normalizedStatus) && normalizedStatus !== '');
    })
    .map(([name]) => name);

  if ((input.deviationAlertCount ?? 0) > 0) {
    reasons.add('quality_alerts');
  }
  if ((input.queuePendingCount ?? 0) > 0
    || (input.oldestWaitMs ?? 0) >= MONITOR_PRESSURE_THRESHOLDS.queueWaitMs) {
    reasons.add('queue_pressure');
  }
  if (unavailableServices.length > 0) {
    reasons.add('service_unavailable');
  }
  if ((input.cpuUsage ?? 0) >= MONITOR_PRESSURE_THRESHOLDS.cpuPercent) {
    reasons.add('cpu_high');
  }
  if ((input.memoryUsage ?? 0) >= MONITOR_PRESSURE_THRESHOLDS.memoryPercent) {
    reasons.add('memory_high');
  }
  if ((input.diskUsage ?? 0) >= MONITOR_PRESSURE_THRESHOLDS.diskPercent) {
    reasons.add('disk_high');
  }
  if (normalizedSystemStatus && !HEALTHY_STATUSES.has(normalizedSystemStatus)) {
    reasons.add('system_degraded');
  }

  return {
    isStable: reasons.size === 0,
    reasons: [...reasons],
    unavailableServices,
  };
}
