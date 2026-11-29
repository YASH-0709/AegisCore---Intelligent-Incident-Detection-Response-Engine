import React, { useState, useEffect } from 'react';
import { Incident, IncidentSeverity, IncidentStatus } from '../types/engine';
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  Search,
  CheckCheck,
  Eye,
  Activity,
  Layers,
} from 'lucide-react';

import { ThemeMode } from './Header';

interface IncidentBoardProps {
  incidents: Incident[];
  onUpdateStatus: (incidentId: number, status: IncidentStatus) => void;
  onSelectIncident: (incident: Incident) => void;
  onQuickChaos: () => void;
  theme?: ThemeMode;
  externalSearchQuery?: string;
}

export const IncidentBoard: React.FC<IncidentBoardProps> = ({
  incidents,
  onUpdateStatus,
  onSelectIncident,
  onQuickChaos,
  theme = 'cyber',
  externalSearchQuery,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>(externalSearchQuery ?? '');
  const isGlass = theme === 'glass';

  useEffect(() => {
    if (externalSearchQuery !== undefined) {
      setSearchQuery(externalSearchQuery);
    }
  }, [externalSearchQuery]);

  const filteredIncidents = incidents.filter((inc) => {
    if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
    if (
      severityFilter !== 'all' &&
      IncidentSeverity[inc.severity] !== severityFilter
    )
      return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const idQ = q.startsWith('#') ? q.slice(1) : q;
      const matchesService = inc.primary_service.toLowerCase().includes(q);
      const matchesId = idQ.length > 0 && inc.incident_id.toString().includes(idQ);
      const matchesSummary = inc.summary.toLowerCase().includes(q);
      const matchesHypothesis = inc.root_cause_hypothesis.toLowerCase().includes(q);
      const matchesSeverity = (IncidentSeverity[inc.severity] || '').toLowerCase().includes(q);
      const matchesStatus = inc.status.toLowerCase().includes(q);
      if (
        !matchesService &&
        !matchesId &&
        !matchesSummary &&
        !matchesHypothesis &&
        !matchesSeverity &&
        !matchesStatus
      ) {
        return false;
      }
    }
    return true;
  });

  const getSeverityBadge = (sev: IncidentSeverity) => {
    switch (sev) {
      case IncidentSeverity.SEV_CRITICAL:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse"></span>
            CRITICAL
          </span>
        );
      case IncidentSeverity.SEV_HIGH:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40">
            HIGH
          </span>
        );
      case IncidentSeverity.SEV_MEDIUM:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-sky-500/20 text-sky-300 border border-sky-500/40">
            MEDIUM
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-normal bg-slate-500/20 text-slate-300 border border-slate-500/40">
            LOW
          </span>
        );
    }
  };

  const getStatusBadge = (status: IncidentStatus) => {
    switch (status) {
      case IncidentStatus.INCIDENT_OPEN:
        return (
          <span className="text-[11px] font-mono font-semibold text-rose-400">
            OPEN
          </span>
        );
      case IncidentStatus.INCIDENT_ACKNOWLEDGED:
        return (
          <span className="text-[11px] font-mono font-semibold text-amber-400">
            ACKNOWLEDGED
          </span>
        );
      case IncidentStatus.INCIDENT_INVESTIGATING:
        return (
          <span className="text-[11px] font-mono font-semibold text-sky-400">
            INVESTIGATING
          </span>
        );
      case IncidentStatus.INCIDENT_RESOLVED:
        return (
          <span className="text-[11px] font-mono font-semibold text-emerald-400">
            RESOLVED
          </span>
        );
    }
  };

  const handleResolveAll = () => {
    incidents.forEach((inc) => {
      if (inc.status !== IncidentStatus.INCIDENT_RESOLVED) {
        onUpdateStatus(inc.incident_id, IncidentStatus.INCIDENT_RESOLVED);
      }
    });
  };

  const activeCount = incidents.filter(
    (i) => i.status !== IncidentStatus.INCIDENT_RESOLVED
  ).length;

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-3 ${
          isGlass ? 'border-white/15' : 'border-slate-800'
        }`}
      >
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <span>Incident Correlation & Response Board</span>
            <span className="text-xs font-mono font-normal text-slate-400">
              ({incidents.length} Tracked · {activeCount} Active)
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            Events correlated within 20s sliding windows. Severity auto-escalated on Z-score spikes or cascading dependencies.
          </p>
        </div>

        {incidents.length > 0 && activeCount > 0 && (
          <button
            onClick={handleResolveAll}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              isGlass
                ? 'text-emerald-200 bg-emerald-500/20 border border-emerald-400/35 hover:bg-emerald-500/30 backdrop-blur-md'
                : 'text-emerald-300 bg-emerald-950/40 border border-emerald-800/60 hover:bg-emerald-900/50'
            }`}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Resolve All Active ({activeCount})
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        {/* Status segmented tabs */}
        <div
          className={`flex items-center gap-1 p-1 rounded-lg overflow-x-auto ${
            isGlass
              ? 'glass-well border-white/15'
              : 'bg-slate-900 border border-slate-800/80'
          }`}
        >
          {[
            { id: 'all', label: 'All Incidents' },
            { id: IncidentStatus.INCIDENT_OPEN, label: 'Open' },
            { id: IncidentStatus.INCIDENT_ACKNOWLEDGED, label: 'Ack' },
            { id: IncidentStatus.INCIDENT_INVESTIGATING, label: 'Investigating' },
            { id: IncidentStatus.INCIDENT_RESOLVED, label: 'Resolved' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                statusFilter === tab.id
                  ? isGlass
                    ? 'bg-white/15 text-white border border-white/25 shadow-sm'
                    : 'bg-slate-800 text-cyan-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Severity & Search */}
        <div className="flex items-center gap-2">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className={`text-xs text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none font-mono ${
              isGlass
                ? 'glass-well border-white/15 focus:border-sky-300/60 bg-slate-900/70'
                : 'bg-slate-900 border border-slate-800 text-slate-300 focus:border-cyan-500'
            }`}
          >
            <option value="all">All Severities</option>
            <option value="SEV_CRITICAL">Critical</option>
            <option value="SEV_HIGH">High</option>
            <option value="SEV_MEDIUM">Medium</option>
            <option value="SEV_LOW">Low</option>
          </select>

          <div className="relative flex-1 md:w-64">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search service, ID, summary..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-400 focus:outline-none font-mono ${
                isGlass
                  ? 'glass-well border-white/15 focus:border-sky-300/60'
                  : 'bg-slate-900 border border-slate-800 text-slate-200 placeholder-slate-500 focus:border-cyan-500'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Incidents Table */}
      {filteredIncidents.length > 0 ? (
        <div
          className={`rounded-xl overflow-hidden ${
            isGlass
              ? 'glass-panel glass-blurred-frame'
              : 'border border-slate-800 bg-slate-900/60 shadow-sm'
          }`}
        >
          <div className="overflow-x-auto relative z-10">
            <table className="w-full text-left text-xs">
              <thead
                className={`border-b font-mono text-[11px] uppercase tracking-wider ${
                  isGlass
                    ? 'bg-white/[0.04] border-white/15 text-slate-300'
                    : 'bg-slate-950/80 border-slate-800 text-slate-400'
                }`}
              >
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Incident</th>
                  <th className="py-2.5 px-3 font-semibold">Primary Service</th>
                  <th className="py-2.5 px-3 font-semibold">Severity</th>
                  <th className="py-2.5 px-3 font-semibold">Cascade?</th>
                  <th className="py-2.5 px-3 font-semibold">Correlated Events</th>
                  <th className="py-2.5 px-3 font-semibold">Status Workflow</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody
                className={`font-mono text-slate-300 ${
                  isGlass ? 'divide-y divide-white/10' : 'divide-y divide-slate-800/70'
                }`}
              >
                {filteredIncidents.map((inc) => (
                  <tr
                    key={inc.incident_id}
                    className={`transition-colors group cursor-pointer ${
                      isGlass ? 'hover:bg-white/[0.06]' : 'hover:bg-slate-800/40'
                    }`}
                    onClick={() => onSelectIncident(inc)}
                  >
                    {/* ID & Age */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">
                          #{inc.incident_id}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {new Date(inc.created_at * 1000).toLocaleTimeString()}
                        </span>
                      </div>
                    </td>

                    {/* Service */}
                    <td className="py-3 px-3">
                      <span className="font-semibold text-cyan-300 font-mono">
                        {inc.primary_service}
                      </span>
                    </td>

                    {/* Severity */}
                    <td className="py-3 px-3">
                      {getSeverityBadge(inc.severity)}
                    </td>

                    {/* Cascade */}
                    <td className="py-3 px-3">
                      {inc.is_cascading_failure ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                          <Flame className="h-3 w-3 text-rose-400" />
                          CASCADE
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">Direct</span>
                      )}
                    </td>

                    {/* Events Count */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1 text-slate-200">
                        <Activity className="h-3 w-3 text-slate-500" />
                        <span>{inc.event_count}</span>
                        <span className="text-slate-500 text-[10px]">logs</span>
                      </div>
                    </td>

                    {/* Status dropdown */}
                    <td
                      className="py-3 px-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        value={inc.status}
                        onChange={(e) =>
                          onUpdateStatus(
                            inc.incident_id,
                            e.target.value as IncidentStatus
                          )
                        }
                        className={`rounded px-2 py-1 text-[11px] font-mono focus:outline-none ${
                          isGlass
                            ? 'glass-well border-white/15 bg-slate-900/70 focus:border-sky-300/60'
                            : 'bg-slate-950 border border-slate-800 focus:border-cyan-500'
                        }`}
                      >
                        <option value={IncidentStatus.INCIDENT_OPEN}>OPEN</option>
                        <option value={IncidentStatus.INCIDENT_ACKNOWLEDGED}>
                          ACKNOWLEDGED
                        </option>
                        <option value={IncidentStatus.INCIDENT_INVESTIGATING}>
                          INVESTIGATING
                        </option>
                        <option value={IncidentStatus.INCIDENT_RESOLVED}>
                          RESOLVED
                        </option>
                      </select>
                    </td>

                    {/* Inspect CTA */}
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectIncident(inc);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-sans transition-colors ${
                          isGlass
                            ? 'bg-white/10 hover:bg-white/20 text-sky-200 border border-white/15 backdrop-blur-sm'
                            : 'bg-slate-800 hover:bg-slate-700 text-cyan-300'
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        <span>Inspect RCA</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div
          className={`rounded-xl p-12 text-center ${
            isGlass
              ? 'glass-panel glass-blurred-frame'
              : 'border border-dashed border-slate-800 bg-slate-900/30'
          }`}
        >
          <ShieldAlert className="h-10 w-10 text-slate-500 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-100">
            No incidents found in this filter
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-4">
            System baseline statistical monitoring is nominal. To trigger the anomaly detection and correlation engine, inject a fault.
          </p>
          <button
            onClick={onQuickChaos}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
              isGlass
                ? 'text-amber-200 bg-amber-500/20 border border-amber-400/35 hover:bg-amber-500/30 backdrop-blur-md'
                : 'text-amber-300 bg-amber-950/50 border border-amber-800/70 hover:bg-amber-900/60'
            }`}
          >
            <Flame className="h-4 w-4 text-amber-400" />
            Inject Cascading Failure Test
          </button>
        </div>
      )}
    </div>
  );
};
