import React, { useState, useRef, useEffect } from 'react';
import { RawEvent, LogSeverity } from '../types/engine';
import { SERVICES_CONFIG } from '../engine/constants';
import {
  ListFilter,
  Search,
  Pause,
  Play,
  Trash2,
  Terminal,
  ArrowDownCircle,
  Activity,
} from 'lucide-react';

import { ThemeMode } from './Header';

interface TelemetryStreamProps {
  events: RawEvent[];
  onClear: () => void;
  isRunning: boolean;
  onToggleRunning: () => void;
  theme?: ThemeMode;
  externalSearchQuery?: string;
}

export const TelemetryStream: React.FC<TelemetryStreamProps> = ({
  events,
  onClear,
  isRunning,
  onToggleRunning,
  theme = 'cyber',
  externalSearchQuery,
}) => {
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>(externalSearchQuery ?? '');
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const tableEndRef = useRef<HTMLDivElement>(null);
  const isGlass = theme === 'glass';

  useEffect(() => {
    if (externalSearchQuery !== undefined) {
      setSearch(externalSearchQuery);
    }
  }, [externalSearchQuery]);

  useEffect(() => {
    if (autoScroll && tableEndRef.current) {
      tableEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [events, autoScroll]);

  const filteredEvents = events.filter((ev) => {
    if (severityFilter !== 'all' && ev.log_level !== severityFilter) return false;
    if (serviceFilter !== 'all' && ev.service_name !== serviceFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const idQ = q.startsWith('#') ? q.slice(1) : q;
      return (
        ev.message.toLowerCase().includes(q) ||
        ev.source.toLowerCase().includes(q) ||
        ev.service_name.toLowerCase().includes(q) ||
        ev.log_level.toLowerCase().includes(q) ||
        (idQ.length > 0 && ev.event_id.toString().includes(idQ))
      );
    }
    return true;
  });

  const getLogLevelClass = (lvl: LogSeverity) => {
    switch (lvl) {
      case LogSeverity.LOG_CRITICAL:
        return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
      case LogSeverity.LOG_ERROR:
        return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
      case LogSeverity.LOG_WARNING:
        return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
      default:
        return 'text-slate-400 bg-slate-800/50 border-slate-700/50';
    }
  };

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
            <span>Real-Time Ingestion Event Pipeline</span>
            <span className="text-xs font-mono font-normal text-slate-400">
              ({events.length} buffered · ~10 events/sec)
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            High-frequency producer-consumer circular event queue with concurrency locks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setAutoScroll(!autoScroll)}
            className={`flex items-center gap-1 px-2.5 py-1 text-xs font-mono rounded-lg border transition-colors ${
              autoScroll
                ? isGlass
                  ? 'bg-sky-500/20 text-sky-200 border-sky-400/35 backdrop-blur-md'
                  : 'bg-cyan-950/40 text-cyan-300 border-cyan-800/60'
                : isGlass
                ? 'glass-well text-slate-300 border-white/15'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
          >
            <ArrowDownCircle className="h-3 w-3" />
            Auto-Scroll {autoScroll ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={onToggleRunning}
            className={`flex items-center gap-1 px-2.5 py-1 text-xs font-mono rounded-lg border transition-colors ${
              isRunning
                ? isGlass
                  ? 'glass-well text-slate-200 border-white/15 hover:bg-white/10'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                : isGlass
                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35 backdrop-blur-md'
                : 'bg-emerald-950/40 text-emerald-300 border-emerald-800/60'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="h-3 w-3" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3 w-3" />
                Resume
              </>
            )}
          </button>

          <button
            onClick={onClear}
            className={`p-1.5 rounded-lg transition-colors ${
              isGlass
                ? 'glass-well text-slate-300 hover:text-white border-white/15 hover:bg-white/10'
                : 'text-slate-400 hover:text-slate-200 border border-slate-800 bg-slate-900 hover:bg-slate-800'
            }`}
            title="Clear buffer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className={`text-xs rounded-lg px-2.5 py-1.5 focus:outline-none font-mono ${
            isGlass
              ? 'glass-well border-white/15 bg-slate-900/70 text-slate-200 focus:border-sky-300/60'
              : 'bg-slate-900 border border-slate-800 text-slate-300 focus:border-cyan-500'
          }`}
        >
          <option value="all">All Severities</option>
          <option value={LogSeverity.LOG_CRITICAL}>CRITICAL Only</option>
          <option value={LogSeverity.LOG_ERROR}>ERROR &amp; Above</option>
          <option value={LogSeverity.LOG_WARNING}>WARNING</option>
          <option value={LogSeverity.LOG_INFO}>INFO (Nominal)</option>
        </select>

        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className={`text-xs rounded-lg px-2.5 py-1.5 focus:outline-none font-mono ${
            isGlass
              ? 'glass-well border-white/15 bg-slate-900/70 text-slate-200 focus:border-sky-300/60'
              : 'bg-slate-900 border border-slate-800 text-slate-300 focus:border-cyan-500'
          }`}
        >
          <option value="all">All Microservices (8)</option>
          {SERVICES_CONFIG.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search payload messages..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full rounded-lg pl-8 pr-3 py-1.5 text-xs placeholder-slate-400 focus:outline-none font-mono ${
              isGlass
                ? 'glass-well border-white/15 text-slate-100 focus:border-sky-300/60'
                : 'bg-slate-900 border border-slate-800 text-slate-200 placeholder-slate-500 focus:border-cyan-500'
            }`}
          />
        </div>
      </div>

      {/* Feed Table */}
      <div
        className={`rounded-xl overflow-hidden ${
          isGlass
            ? 'glass-panel glass-blurred-frame'
            : 'border border-slate-800 bg-slate-950 shadow-inner'
        }`}
      >
        <div className="max-h-[560px] overflow-y-auto relative z-10">
          <table className="w-full text-left text-xs font-mono">
            <thead
              className={`sticky top-0 backdrop-blur-md border-b text-[10px] uppercase tracking-wider ${
                isGlass
                  ? 'bg-slate-900/70 border-white/15 text-slate-300'
                  : 'bg-slate-900/90 border-slate-800 text-slate-400'
              }`}
            >
              <tr>
                <th className="py-2 px-3 font-semibold w-16">ID</th>
                <th className="py-2 px-3 font-semibold w-24">Time</th>
                <th className="py-2 px-3 font-semibold w-36">Service</th>
                <th className="py-2 px-3 font-semibold w-24">Severity</th>
                <th className="py-2 px-3 font-semibold w-24 text-right">Latency</th>
                <th className="py-2 px-3 font-semibold w-24 text-right">Error Rate</th>
                <th className="py-2 px-3 font-semibold">Message &amp; Source</th>
              </tr>
            </thead>
            <tbody
              className={`text-slate-300 ${
                isGlass ? 'divide-y divide-white/[0.07]' : 'divide-y divide-slate-900/80'
              }`}
            >
              {filteredEvents.map((ev) => (
                <tr
                  key={ev.event_id}
                  className={`transition-colors ${
                    isGlass ? 'hover:bg-white/[0.06]' : 'hover:bg-slate-900/50'
                  } ${
                    ev.log_level === LogSeverity.LOG_CRITICAL
                      ? 'bg-rose-500/15'
                      : ev.log_level === LogSeverity.LOG_ERROR
                      ? 'bg-amber-500/10'
                      : ''
                  }`}
                >
                  <td className="py-1.5 px-3 text-slate-500">#{ev.event_id}</td>
                  <td className="py-1.5 px-3 text-slate-400 text-[11px]">
                    {new Date(ev.timestamp * 1000).toLocaleTimeString()}
                  </td>
                  <td className="py-1.5 px-3 font-bold text-cyan-300">
                    {ev.service_name}
                  </td>
                  <td className="py-1.5 px-3">
                    <span
                      className={`inline-block px-1.5 py-0.2 rounded border text-[10px] font-bold ${getLogLevelClass(
                        ev.log_level
                      )}`}
                    >
                      {ev.log_level}
                    </span>
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    <span
                      className={`font-semibold ${
                        ev.latency_ms > 400
                          ? 'text-rose-400'
                          : ev.latency_ms > 150
                          ? 'text-amber-400'
                          : 'text-slate-300'
                      }`}
                    >
                      {ev.latency_ms.toFixed(1)}ms
                    </span>
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    <span
                      className={`${
                        ev.error_rate > 0.3
                          ? 'text-rose-400 font-bold'
                          : ev.error_rate > 0.05
                          ? 'text-amber-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {(ev.error_rate * 100).toFixed(0)}%
                    </span>
                  </td>
                  <td className="py-1.5 px-3 text-slate-400 truncate max-w-xs">
                    <span className="text-slate-200">{ev.message}</span>{' '}
                    <span className="text-[10px] text-slate-600">[{ev.source}]</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div ref={tableEndRef} />
        </div>
      </div>
    </div>
  );
};
