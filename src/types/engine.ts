export enum LogSeverity {
  LOG_INFO = 'INFO',
  LOG_WARNING = 'WARNING',
  LOG_ERROR = 'ERROR',
  LOG_CRITICAL = 'CRITICAL',
}

export enum IncidentSeverity {
  SEV_LOW = 1,
  SEV_MEDIUM = 2,
  SEV_HIGH = 3,
  SEV_CRITICAL = 4,
}

export enum IncidentStatus {
  INCIDENT_OPEN = 'OPEN',
  INCIDENT_ACKNOWLEDGED = 'ACKNOWLEDGED',
  INCIDENT_INVESTIGATING = 'INVESTIGATING',
  INCIDENT_RESOLVED = 'RESOLVED',
}

export interface RawEvent {
  event_id: number;
  timestamp: number; // Unix timestamp in seconds
  source: string; // e.g. "node-4.cluster.internal"
  service_name: string;
  log_level: LogSeverity;
  latency_ms: number;
  error_rate: number;
  message: string;
}

export interface Incident {
  incident_id: number;
  created_at: number;
  updated_at: number;
  primary_service: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  correlated_event_ids: number[];
  event_count: number;
  summary: string;
  root_cause_hypothesis: string;
  is_cascading_failure: boolean;
  correlated_events?: RawEvent[];
}

export interface StatisticalWindow {
  latency_history: number[];
  history_idx: number;
  history_count: number;
  mean_latency: number;
  stddev_latency: number;
  ewma_latency: number;
  alpha: number; // default 0.2
  current_zscore: number;
  is_anomalous: boolean;
}

export interface ServiceMeta {
  id: number;
  name: string;
  dependsOnIndex: number; // -1 for root
  role: string;
  description: string;
  baselineLatency: number;
  category: 'core' | 'data' | 'edge' | 'async';
}

export interface ChaosInjection {
  serviceIndex: number;
  type: 'latency_spike' | 'error_burst' | 'full_outage';
  latencyAddMs: number;
  errorRate: number;
  durationSeconds: number;
  startTime: number;
}
