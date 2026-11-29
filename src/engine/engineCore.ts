import {
  LogSeverity,
  IncidentSeverity,
  IncidentStatus,
  RawEvent,
  Incident,
  StatisticalWindow,
  ChaosInjection,
} from '../types/engine';
import {
  SERVICES_CONFIG,
  WINDOW_SIZE,
  MAX_EVENTS,
  CORRELATION_WINDOW_SECONDS,
} from './constants';

export class DetectionEngine {
  private stats: StatisticalWindow[] = [];
  private incidents: Incident[] = [];
  private eventHistory: RawEvent[] = [];
  private globalEventCounter = 1;
  private activeChaos: ChaosInjection[] = [];

  constructor() {
    this.initStats();
  }

  public initStats(): void {
    this.stats = SERVICES_CONFIG.map(() => ({
      latency_history: new Array(WINDOW_SIZE).fill(0),
      history_idx: 0,
      history_count: 0,
      mean_latency: 0,
      stddev_latency: 0,
      ewma_latency: 0,
      alpha: 0.2, // 20% weight to recent sample
      current_zscore: 0,
      is_anomalous: false,
    }));
  }

  public resetAll(): void {
    this.initStats();
    this.incidents = [];
    this.eventHistory = [];
    this.activeChaos = [];
    this.globalEventCounter = 1;
  }

  public getStats(): StatisticalWindow[] {
    return this.stats;
  }

  public getIncidents(): Incident[] {
    return this.incidents;
  }

  public getRecentEvents(limit = 100): RawEvent[] {
    return this.eventHistory.slice(-limit);
  }

  public getActiveChaos(): ChaosInjection[] {
    const now = Math.floor(Date.now() / 1000);
    // filter out expired
    this.activeChaos = this.activeChaos.filter(
      (c) => now - c.startTime < c.durationSeconds
    );
    return this.activeChaos;
  }

  public injectChaos(
    serviceIndex: number,
    type: 'latency_spike' | 'error_burst' | 'full_outage',
    durationSeconds = 25
  ): void {
    const chaos: ChaosInjection = {
      serviceIndex,
      type,
      latencyAddMs:
        type === 'latency_spike'
          ? 400 + Math.random() * 500
          : type === 'full_outage'
          ? 1200 + Math.random() * 800
          : 150,
      errorRate:
        type === 'full_outage'
          ? 0.85
          : type === 'error_burst'
          ? 0.6
          : 0.12,
      durationSeconds,
      startTime: Math.floor(Date.now() / 1000),
    };
    // Replace or add
    this.activeChaos = this.activeChaos.filter(
      (c) => c.serviceIndex !== serviceIndex
    );
    this.activeChaos.push(chaos);
  }

  public clearChaos(serviceIndex?: number): void {
    if (serviceIndex !== undefined) {
      this.activeChaos = this.activeChaos.filter(
        (c) => c.serviceIndex !== serviceIndex
      );
    } else {
      this.activeChaos = [];
    }
  }

  public updateAndDetectAnomaly(
    s_idx: number,
    latency: number
  ): { isAnomaly: boolean; zScore: number } {
    const sw = this.stats[s_idx];
    if (!sw) return { isAnomaly: false, zScore: 0 };

    // Update Ring Buffer
    sw.latency_history[sw.history_idx] = latency;
    sw.history_idx = (sw.history_idx + 1) % WINDOW_SIZE;
    if (sw.history_count < WINDOW_SIZE) sw.history_count++;

    // Calculate EWMA
    if (sw.history_count === 1) {
      sw.ewma_latency = latency;
    } else {
      sw.ewma_latency =
        sw.alpha * latency + (1.0 - sw.alpha) * sw.ewma_latency;
    }

    // Need minimum dynamic sample set to baseline
    if (sw.history_count < 5) {
      sw.current_zscore = 0;
      sw.is_anomalous = false;
      return { isAnomaly: false, zScore: 0 };
    }

    // Mean computation
    let sum = 0;
    for (let i = 0; i < sw.history_count; i++) {
      sum += sw.latency_history[i];
    }
    sw.mean_latency = sum / sw.history_count;

    // Standard Deviation computation
    let variance_sum = 0;
    for (let i = 0; i < sw.history_count; i++) {
      variance_sum += Math.pow(sw.latency_history[i] - sw.mean_latency, 2);
    }
    sw.stddev_latency = Math.sqrt(variance_sum / sw.history_count);

    if (sw.stddev_latency < 0.001) {
      sw.current_zscore = 0;
      sw.is_anomalous = false;
      return { isAnomaly: false, zScore: 0 };
    }

    // Compute Z-Score relative to dynamic baseline
    const zScore = (latency - sw.mean_latency) / sw.stddev_latency;
    sw.current_zscore = zScore;
    // Flag anomaly if Z-Score > 3.0 (3 Sigmas from mean)
    const isAnomaly = zScore > 3.0;
    sw.is_anomalous = isAnomaly;

    return { isAnomaly, zScore };
  }

  public checkCascadingFailure(serviceIndex: number): boolean {
    const depIndex = SERVICES_CONFIG[serviceIndex]?.dependsOnIndex;
    if (depIndex === undefined || depIndex === -1) return false;

    const upstreamService = SERVICES_CONFIG[depIndex]?.name;
    if (!upstreamService) return false;

    // Check if dependent upstream service has an active unresolved incident
    return this.incidents.some(
      (inc) =>
        inc.primary_service === upstreamService &&
        inc.status !== IncidentStatus.INCIDENT_RESOLVED
    );
  }

  public generateLlmInsights(inc: Incident): void {
    if (inc.is_cascading_failure) {
      inc.summary = `Cascading Failure: Root degradation downstream in infrastructure impacting ${inc.primary_service}.`;
      inc.root_cause_hypothesis = `Upstream service dependency offline or experiencing resource exhaustion causing timeout proliferation.`;
    } else if (inc.severity === IncidentSeverity.SEV_CRITICAL) {
      inc.summary = `Severe Latency Anomaly and Error Spike detected on ${inc.primary_service}.`;
      inc.root_cause_hypothesis = `Memory leak, database connection pool exhaustion, or unindexed slow database query execution.`;
    } else if (inc.severity === IncidentSeverity.SEV_HIGH) {
      inc.summary = `Elevated Z-Score Latency Distribution on ${inc.primary_service}.`;
      inc.root_cause_hypothesis = `High thread contention, intermittent packet loss, or GC pauses exceeding SLA budget.`;
    } else {
      inc.summary = `Transient performance degradation on ${inc.primary_service}.`;
      inc.root_cause_hypothesis = `Temporary traffic burst, CPU throttling, or garbage collection pause.`;
    }
  }

  public processEvent(ev: RawEvent): {
    correlatedIncident?: Incident;
    isNewIncident: boolean;
    isAnomaly: boolean;
    zScore: number;
  } {
    const s_idx = SERVICES_CONFIG.findIndex(
      (s) => s.name === ev.service_name
    );
    if (s_idx === -1) return { isNewIncident: false, isAnomaly: false, zScore: 0 };

    const { isAnomaly, zScore } = this.updateAndDetectAnomaly(s_idx, ev.latency_ms);
    const isError =
      ev.log_level === LogSeverity.LOG_ERROR ||
      ev.log_level === LogSeverity.LOG_CRITICAL ||
      ev.error_rate > 0.15;

    // Store in global event history
    this.eventHistory.push(ev);
    if (this.eventHistory.length > MAX_EVENTS) {
      this.eventHistory.shift();
    }

    if (!isAnomaly && !isError) {
      return { isNewIncident: false, isAnomaly: false, zScore };
    }

    // Look for existing active incident within dynamic window (20s) for correlation
    let targetInc: Incident | undefined = undefined;
    for (let i = 0; i < this.incidents.length; i++) {
      const candidate = this.incidents[i];
      if (
        candidate.primary_service === ev.service_name &&
        candidate.status !== IncidentStatus.INCIDENT_RESOLVED &&
        ev.timestamp - candidate.updated_at < CORRELATION_WINDOW_SECONDS
      ) {
        targetInc = candidate;
        break;
      }
    }

    if (targetInc) {
      // Correlate to existing incident
      if (targetInc.event_count < MAX_EVENTS) {
        targetInc.correlated_event_ids.push(ev.event_id);
        targetInc.event_count++;
      }
      targetInc.updated_at = ev.timestamp;
      if (!targetInc.correlated_events) {
        targetInc.correlated_events = [];
      }
      targetInc.correlated_events.push(ev);
      if (targetInc.correlated_events.length > 50) {
        targetInc.correlated_events.shift();
      }

      // Auto-escalate severity if volume or z-score escalates
      if (zScore > 4.5 || targetInc.event_count > 10) {
        targetInc.severity = IncidentSeverity.SEV_CRITICAL;
      } else if (zScore > 3.5 || targetInc.event_count > 5) {
        if (targetInc.severity < IncidentSeverity.SEV_HIGH) {
          targetInc.severity = IncidentSeverity.SEV_HIGH;
        }
      }
      this.generateLlmInsights(targetInc);
      return {
        correlatedIncident: targetInc,
        isNewIncident: false,
        isAnomaly,
        zScore,
      };
    } else {
      // Create new Incident
      const isCascade = this.checkCascadingFailure(s_idx);
      let severity = IncidentSeverity.SEV_MEDIUM;
      if (isCascade || zScore > 4.0 || ev.log_level === LogSeverity.LOG_CRITICAL) {
        severity = IncidentSeverity.SEV_CRITICAL;
      } else if (zScore > 3.0 || ev.log_level === LogSeverity.LOG_ERROR) {
        severity = IncidentSeverity.SEV_HIGH;
      }

      const newInc: Incident = {
        incident_id: 1000 + this.incidents.length + 1,
        created_at: ev.timestamp,
        updated_at: ev.timestamp,
        primary_service: ev.service_name,
        severity,
        status: IncidentStatus.INCIDENT_OPEN,
        correlated_event_ids: [ev.event_id],
        event_count: 1,
        summary: '',
        root_cause_hypothesis: '',
        is_cascading_failure: isCascade,
        correlated_events: [ev],
      };

      this.generateLlmInsights(newInc);
      this.incidents.unshift(newInc); // Most recent incident on top

      return {
        correlatedIncident: newInc,
        isNewIncident: true,
        isAnomaly,
        zScore,
      };
    }
  }

  public updateIncidentStatus(
    incidentId: number,
    newStatus: IncidentStatus
  ): boolean {
    const inc = this.incidents.find((i) => i.incident_id === incidentId);
    if (!inc) return false;
    inc.status = newStatus;
    inc.updated_at = Math.floor(Date.now() / 1000);
    return true;
  }

  public generateNextRawEvent(): RawEvent {
    const now = Math.floor(Date.now() / 1000);
    const event_id = this.globalEventCounter++;
    const s_idx = Math.floor(Math.random() * SERVICES_CONFIG.length);
    const service = SERVICES_CONFIG[s_idx];
    const nodeIndex = Math.floor(Math.random() * 10) + 1;
    const source = `node-${nodeIndex}.cluster.internal`;

    // Check if active chaos injection on this service
    const activeChaosList = this.getActiveChaos();
    const chaos = activeChaosList.find((c) => c.serviceIndex === s_idx);

    // Also check if upstream service has an active chaos/incident to induce realistic cascading delay
    const upstreamIndex = service.dependsOnIndex;
    const upstreamChaos =
      upstreamIndex !== -1
        ? activeChaosList.find((c) => c.serviceIndex === upstreamIndex)
        : null;

    let log_level = LogSeverity.LOG_INFO;
    let latency_ms = service.baselineLatency + (Math.random() * 30 - 15);
    if (latency_ms < 5) latency_ms = 5;
    let error_rate = 0.01;
    let message = 'HTTP 200 OK - Processing successful.';

    if (chaos) {
      if (chaos.type === 'full_outage') {
        log_level = LogSeverity.LOG_CRITICAL;
        latency_ms = 1200 + Math.random() * 800;
        error_rate = 0.85;
        message = 'HTTP 500 Internal Error - DB Connection Pool Exhaustion!';
      } else if (chaos.type === 'latency_spike') {
        log_level = LogSeverity.LOG_WARNING;
        latency_ms = 450 + Math.random() * 550;
        error_rate = 0.12;
        message = 'Latency spike detected in RPC call. Threshold violated.';
      } else {
        log_level = LogSeverity.LOG_ERROR;
        latency_ms = 180 + Math.random() * 200;
        error_rate = 0.62;
        message = 'HTTP 502 Bad Gateway - Upstream timeout burst.';
      }
    } else if (upstreamChaos) {
      // Cascading side-effect from upstream dependency!
      const cascadeDice = Math.random();
      if (cascadeDice < 0.7) {
        log_level =
          cascadeDice < 0.4
            ? LogSeverity.LOG_CRITICAL
            : LogSeverity.LOG_ERROR;
        latency_ms = 600 + Math.random() * 600;
        error_rate = 0.35 + Math.random() * 0.4;
        message = `Cascading Timeout: Upstream ${SERVICES_CONFIG[upstreamIndex].name} unresponsive!`;
      }
    } else {
      // Natural probabilistic event distribution as modeled in the C program:
      // 85% normal state, 10% warning/spike, 5% severe fault
      const dice = Math.floor(Math.random() * 100);
      if (dice < 85) {
        log_level = LogSeverity.LOG_INFO;
        latency_ms = 40.0 + Math.floor(Math.random() * 30);
        error_rate = 0.01;
        message = 'HTTP 200 OK - Processing successful.';
      } else if (dice < 95) {
        log_level = LogSeverity.LOG_WARNING;
        latency_ms = 350.0 + Math.floor(Math.random() * 400);
        error_rate = 0.08;
        message = 'Latency spike detected in RPC call.';
      } else {
        log_level = LogSeverity.LOG_CRITICAL;
        latency_ms = 1200.0 + Math.floor(Math.random() * 800);
        error_rate = 0.65;
        message = 'HTTP 500 Internal Error - DB Connection Timeout!';
      }
    }

    return {
      event_id,
      timestamp: now,
      source,
      service_name: service.name,
      log_level,
      latency_ms: Math.round(latency_ms * 10) / 10,
      error_rate: Math.round(error_rate * 100) / 100,
      message,
    };
  }
}
