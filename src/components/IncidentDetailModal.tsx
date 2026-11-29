import React from 'react';
import { Incident, IncidentSeverity, IncidentStatus } from '../types/engine';
import { SERVICES_CONFIG } from '../engine/constants';
import {
  X,
  ShieldAlert,
  Clock,
  Activity,
  Bot,
  Terminal,
  ArrowRight,
  Flame,
  CheckCircle2,
  Wrench,
} from 'lucide-react';

import { ThemeMode } from './Header';

interface IncidentDetailModalProps {
  incident: Incident | null;
  onClose: () => void;
  onUpdateStatus: (incidentId: number, status: IncidentStatus) => void;
  theme?: ThemeMode;
}

export const IncidentDetailModal: React.FC<IncidentDetailModalProps> = ({
  incident,
  onClose,
  onUpdateStatus,
  theme = 'cyber',
}) => {
  if (!incident) return null;
  const isGlass = theme === 'glass';

  const serviceMeta = SERVICES_CONFIG.find(
    (s) => s.name === incident.primary_service
  );
  const upstreamDep =
    serviceMeta && serviceMeta.dependsOnIndex !== -1
      ? SERVICES_CONFIG[serviceMeta.dependsOnIndex]
      : null;

  const getSeverityBadge = (sev: IncidentSeverity) => {
    switch (sev) {
      case IncidentSeverity.SEV_CRITICAL:
        return (
          <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
            SEV-1 · CRITICAL
          </span>
        );
      case IncidentSeverity.SEV_HIGH:
        return (
          <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
            SEV-2 · HIGH
          </span>
        );
      case IncidentSeverity.SEV_MEDIUM:
        return (
          <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40">
            SEV-3 · MEDIUM
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-slate-500/20 text-slate-300 border border-slate-500/40">
            SEV-4 · LOW
          </span>
        );
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto ${
        isGlass ? 'bg-slate-950/60 backdrop-blur-md' : 'bg-black/80 backdrop-blur-sm'
      }`}
    >
      <div
        className={`relative w-full max-w-3xl rounded-xl overflow-hidden my-6 ${
          isGlass
            ? 'glass-bar glass-blurred-frame border border-white/20 shadow-[0_24px_80px_rgba(0,0,0,0.75)]'
            : 'border border-slate-700 bg-slate-900 shadow-2xl'
        }`}
      >
        {/* Modal Top Header */}
        <div
          className={`relative z-10 flex items-center justify-between border-b px-6 py-4 ${
            isGlass ? 'border-white/15 bg-white/[0.04]' : 'border-slate-800 bg-slate-950/80'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-400/25 text-rose-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white font-mono">
                  INCIDENT #{incident.incident_id}
                </h3>
                {getSeverityBadge(incident.severity)}
                {incident.is_cascading_failure && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-rose-500/25 text-rose-200 border border-rose-400/40 flex items-center gap-1">
                    <Flame className="h-3 w-3 text-rose-400" />
                    CASCADING
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5 font-mono">
                <span>Service: {incident.primary_service}</span>
                <span>·</span>
                <span>
                  Detected:{' '}
                  {new Date(incident.created_at * 1000).toLocaleTimeString()}
                </span>
                <span>·</span>
                <span>
                  Last Seen:{' '}
                  {new Date(incident.updated_at * 1000).toLocaleTimeString()}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`p-1.5 rounded-lg text-slate-400 hover:text-white transition-colors ${
              isGlass ? 'hover:bg-white/10' : 'hover:bg-slate-800'
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative z-10 p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Status Progression Bar */}
          <div
            className={`rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isGlass ? 'glass-well border-white/15' : 'bg-slate-950 border border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-400">Workflow State:</span>
              <span className={`font-bold ${isGlass ? 'text-sky-300' : 'text-cyan-300'}`}>{incident.status}</span>
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { s: IncidentStatus.INCIDENT_OPEN, label: 'Open' },
                { s: IncidentStatus.INCIDENT_ACKNOWLEDGED, label: 'Acknowledge' },
                { s: IncidentStatus.INCIDENT_INVESTIGATING, label: 'Investigate' },
                { s: IncidentStatus.INCIDENT_RESOLVED, label: 'Resolve' },
              ].map(({ s, label }) => (
                <button
                  key={s}
                  onClick={() => onUpdateStatus(incident.incident_id, s)}
                  className={`px-3 py-1 rounded text-xs font-medium font-mono transition-colors ${
                    incident.status === s
                      ? isGlass
                        ? 'bg-sky-500/40 text-white border border-sky-300/40 font-bold shadow-sm'
                        : 'bg-cyan-600 text-white font-bold shadow-sm'
                      : isGlass
                      ? 'bg-white/[0.08] text-slate-300 hover:bg-white/15 border border-white/10'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* AI Root Cause Analysis Section */}
          <div className="space-y-3">
            <div className={`flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`}>
              <Bot className="h-4 w-4" />
              <span>Automated LLM Incident Synthesis & RCA</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div
                className={`p-4 rounded-xl space-y-1.5 ${
                  isGlass ? 'glass-well border-white/12' : 'bg-slate-950/70 border border-slate-800'
                }`}
              >
                <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                  Incident Summary
                </span>
                <p className="text-xs text-slate-200 leading-relaxed font-sans">
                  {incident.summary}
                </p>
              </div>

              <div
                className={`p-4 rounded-xl space-y-1.5 ${
                  isGlass ? 'glass-well border-white/12' : 'bg-slate-950/70 border border-slate-800'
                }`}
              >
                <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                  Root Cause Hypothesis
                </span>
                <p className="text-xs text-rose-200/90 leading-relaxed font-sans">
                  {incident.root_cause_hypothesis}
                </p>
              </div>
            </div>
          </div>

          {/* Dependency Blast Radius Topology */}
          <div
            className={`p-4 rounded-xl space-y-2 ${
              isGlass ? 'glass-well border-white/12' : 'bg-slate-950/60 border border-slate-800'
            }`}
          >
            <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Activity className={`h-3.5 w-3.5 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`} />
              Dependency Topology & Blast Radius Analysis
            </span>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono py-1">
              {upstreamDep ? (
                <>
                  <div className="p-2 rounded bg-slate-900 border border-slate-700">
                    <div className="text-[10px] text-slate-400">Upstream Dependency</div>
                    <div className="font-bold text-slate-200">{upstreamDep.name}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-600" />
                </>
              ) : null}

              <div className="p-2 rounded bg-rose-950/60 border border-rose-700 text-rose-300">
                <div className="text-[10px] text-rose-400 font-semibold">Affected Primary</div>
                <div className="font-bold text-white">{incident.primary_service}</div>
              </div>

              {incident.is_cascading_failure && (
                <span className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800 px-3 py-1.5 rounded-lg">
                  ⚠ Propagation confirmed: Degraded upstream node is starving this service of RPC connection pools.
                </span>
              )}
            </div>
          </div>

          {/* SRE Remediation Playbook */}
          <div
            className={`p-4 rounded-xl space-y-2.5 ${
              isGlass ? 'glass-well border-white/12' : 'bg-slate-950/70 border border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 text-emerald-400" />
                Recommended SRE Runbook Playbooks
              </span>
              <span className="text-[10px] font-mono text-slate-400">Auto-generated</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                onClick={() =>
                  onUpdateStatus(
                    incident.incident_id,
                    IncidentStatus.INCIDENT_INVESTIGATING
                  )
                }
                className={`p-2.5 rounded-lg border text-left transition-colors group ${
                  isGlass
                    ? 'bg-white/[0.06] hover:bg-white/[0.12] border-white/12'
                    : 'bg-slate-900 hover:bg-slate-800 border-slate-800'
                }`}
              >
                <div className="text-xs font-semibold text-slate-200 group-hover:text-sky-300 font-mono">
                  1. Drain Pod Replicas
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Route traffic away to healthy regional availability zones.
                </div>
              </button>

              <button
                onClick={() =>
                  onUpdateStatus(
                    incident.incident_id,
                    IncidentStatus.INCIDENT_INVESTIGATING
                  )
                }
                className={`p-2.5 rounded-lg border text-left transition-colors group ${
                  isGlass
                    ? 'bg-white/[0.06] hover:bg-white/[0.12] border-white/12'
                    : 'bg-slate-900 hover:bg-slate-800 border-slate-800'
                }`}
              >
                <div className="text-xs font-semibold text-slate-200 group-hover:text-sky-300 font-mono">
                  2. Trip Circuit Breaker
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Prevent retry storms against degraded downstream backends.
                </div>
              </button>

              <button
                onClick={() =>
                  onUpdateStatus(
                    incident.incident_id,
                    IncidentStatus.INCIDENT_RESOLVED
                  )
                }
                className={`p-2.5 rounded-lg border text-left transition-colors group ${
                  isGlass
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/30'
                    : 'bg-emerald-950/40 hover:bg-emerald-900/50 border-emerald-800/60'
                }`}
              >
                <div className="text-xs font-semibold text-emerald-300 font-mono flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  3. Mitigate & Resolve
                </div>
                <div className="text-[11px] text-emerald-400/80 mt-0.5">
                  Acknowledge baseline restabilization and mark resolved.
                </div>
              </button>
            </div>
          </div>

          {/* Chronological Correlated Event Log Trail */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Terminal className={`h-3.5 w-3.5 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`} />
                Correlated Raw Events Trail ({incident.event_count} Total)
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                20s Ingestion Correlation Window
              </span>
            </div>

            <div
              className={`rounded-lg overflow-hidden ${
                isGlass ? 'glass-well border-white/12' : 'border border-slate-800 bg-slate-950'
              }`}
            >
              <div
                className={`max-h-56 overflow-y-auto font-mono text-xs ${
                  isGlass ? 'divide-y divide-white/[0.07]' : 'divide-y divide-slate-900'
                }`}
              >
                {incident.correlated_events && incident.correlated_events.length > 0 ? (
                  incident.correlated_events.map((ev) => (
                    <div
                      key={ev.event_id}
                      className={`p-2.5 flex items-start justify-between gap-2 transition-colors ${
                        isGlass ? 'hover:bg-white/[0.06]' : 'hover:bg-slate-900/50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="font-bold text-slate-300">
                            ID #{ev.event_id}
                          </span>
                          <span className="text-slate-400">
                            {new Date(ev.timestamp * 1000).toLocaleTimeString()}
                          </span>
                          <span className="text-slate-400">[{ev.source}]</span>
                          <span
                            className={`px-1 rounded text-[10px] ${
                              ev.log_level === 'CRITICAL'
                                ? 'bg-rose-500/20 text-rose-300'
                                : ev.log_level === 'ERROR'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {ev.log_level}
                          </span>
                        </div>
                        <p className="text-slate-300 text-xs mt-1">{ev.message}</p>
                      </div>

                      <div className="text-right shrink-0 text-[11px]">
                        <div className="text-rose-400 font-bold">
                          {ev.latency_ms} ms
                        </div>
                        <div className="text-slate-400">
                          err: {(ev.error_rate * 100).toFixed(0)}%
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center text-slate-400 text-xs">
                    Event IDs: {incident.correlated_event_ids.join(', ')}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div
          className={`relative z-10 border-t px-6 py-3 flex items-center justify-between ${
            isGlass ? 'border-white/15 bg-white/[0.04]' : 'border-slate-800 bg-slate-950/80'
          }`}
        >
          <span className="text-xs font-mono text-slate-400">
            AegisCore Correlation Engine · Anomaly Threshold &gt; 3.0σ
          </span>
          <button
            onClick={onClose}
            className={`px-4 py-1.5 rounded-lg text-slate-200 text-xs font-medium transition-colors ${
              isGlass
                ? 'bg-white/10 hover:bg-white/20 border border-white/15'
                : 'bg-slate-800 hover:bg-slate-700'
            }`}
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
};
