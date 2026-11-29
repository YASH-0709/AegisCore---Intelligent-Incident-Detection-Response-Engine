import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Incident,
  IncidentSeverity,
  IncidentStatus,
  RawEvent,
  LogSeverity,
} from '../types/engine';
import {
  Search,
  X,
  ShieldAlert,
  Activity,
  ArrowRight,
  Flame,
  Hash,
} from 'lucide-react';
import { soundFX } from '../utils/soundEffects';
import type { ThemeMode } from './Header';

export type SearchScope = 'all' | 'incidents' | 'telemetry';

interface GlobalSearchBarProps {
  incidents: Incident[];
  events: RawEvent[];
  query: string;
  onQueryChange: (q: string) => void;
  onSelectIncident: (inc: Incident) => void;
  onNavigateToIncidents: (q: string) => void;
  onNavigateToTelemetry: (q: string) => void;
  theme: ThemeMode;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const GlobalSearchBar: React.FC<GlobalSearchBarProps> = ({
  incidents,
  events,
  query,
  onQueryChange,
  onSelectIncident,
  onNavigateToIncidents,
  onNavigateToTelemetry,
  theme,
  isMobileOpen,
  onCloseMobile,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [scope, setScope] = useState<SearchScope>('all');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isGlass = theme === 'glass';

  // Keyboard shortcuts: Cmd/Ctrl+K or '/' to focus, Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
        return;
      }

      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
        return;
      }

      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        inputRef.current?.blur();
        onCloseMobile();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCloseMobile]);

  // Focus input when mobile search drawer opens
  useEffect(() => {
    if (isMobileOpen) {
      setIsOpen(true);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isMobileOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeIncidents = useMemo(
    () => incidents.filter((i) => i.status !== IncidentStatus.INCIDENT_RESOLVED),
    [incidents]
  );

  const trimmed = query.trim().toLowerCase();
  const idQuery = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;

  const matchedIncidents = useMemo(() => {
    if (!trimmed) return [];
    const matches = activeIncidents.filter((inc) => {
      const idStr = inc.incident_id.toString();
      const sevStr = (IncidentSeverity[inc.severity] || '').toLowerCase();
      return (
        (idQuery.length > 0 && idStr.includes(idQuery)) ||
        inc.primary_service.toLowerCase().includes(trimmed) ||
        inc.summary.toLowerCase().includes(trimmed) ||
        inc.root_cause_hypothesis.toLowerCase().includes(trimmed) ||
        inc.status.toLowerCase().includes(trimmed) ||
        sevStr.includes(trimmed) ||
        (inc.is_cascading_failure && 'cascade cascading'.includes(trimmed))
      );
    });

    // Prioritize exact ID matches first, then newest
    return matches.sort((a, b) => {
      const aExact = idQuery && a.incident_id.toString() === idQuery ? 1 : 0;
      const bExact = idQuery && b.incident_id.toString() === idQuery ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      return b.incident_id - a.incident_id;
    });
  }, [activeIncidents, trimmed, idQuery]);

  const matchedEvents = useMemo(() => {
    if (!trimmed) return [];
    const matches: RawEvent[] = [];
    // Iterate newest first
    for (let i = events.length - 1; i >= 0; i--) {
      const ev = events[i];
      const idStr = ev.event_id.toString();
      const hit =
        (idQuery.length > 0 && idStr.includes(idQuery)) ||
        ev.service_name.toLowerCase().includes(trimmed) ||
        ev.message.toLowerCase().includes(trimmed) ||
        ev.source.toLowerCase().includes(trimmed) ||
        ev.log_level.toLowerCase().includes(trimmed);
      if (hit) matches.push(ev);
    }

    // Prioritize exact ID match at top
    if (idQuery) {
      matches.sort((a, b) => {
        const aExact = a.event_id.toString() === idQuery ? 1 : 0;
        const bExact = b.event_id.toString() === idQuery ? 1 : 0;
        return bExact - aExact;
      });
    }
    return matches;
  }, [events, trimmed, idQuery]);

  const showIncidents = scope === 'all' || scope === 'incidents';
  const showTelemetry = scope === 'all' || scope === 'telemetry';

  const visibleIncidents = showIncidents ? matchedIncidents.slice(0, 5) : [];
  const visibleEvents = showTelemetry ? matchedEvents.slice(0, 6) : [];
  const totalVisibleMatches =
    (showIncidents ? matchedIncidents.length : 0) +
    (showTelemetry ? matchedEvents.length : 0);

  const quickHints = useMemo(() => {
    const hints: string[] = [];
    if (activeIncidents.length > 0) {
      hints.push(`#${activeIncidents[0].incident_id}`);
      hints.push(activeIncidents[0].primary_service);
    } else {
      hints.push('inventory-db');
    }
    hints.push('CRITICAL', 'ERROR', 'latency');
    return Array.from(new Set(hints)).slice(0, 5);
  }, [activeIncidents]);

  const accentBorderFocus =
    theme === 'radar'
      ? 'focus-within:border-amber-500/70'
      : theme === 'matrix'
      ? 'focus-within:border-emerald-500/70'
      : isGlass
      ? 'focus-within:border-sky-300/50 focus-within:shadow-[0_0_20px_rgba(125,211,252,0.18)]'
      : 'focus-within:border-cyan-500/70';

  const getLogBadgeColor = (lvl: LogSeverity) => {
    switch (lvl) {
      case LogSeverity.LOG_CRITICAL:
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case LogSeverity.LOG_ERROR:
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case LogSeverity.LOG_WARNING:
        return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40';
      default:
        return 'bg-slate-700/40 text-slate-300 border-slate-600/40';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    soundFX.playClick(850);
    if (showIncidents && matchedIncidents.length > 0 && scope === 'incidents') {
      onNavigateToIncidents(query.trim());
      setIsOpen(false);
      return;
    }
    if (showTelemetry && matchedEvents.length > 0 && scope === 'telemetry') {
      onNavigateToTelemetry(query.trim());
      setIsOpen(false);
      return;
    }
    if (matchedIncidents.length > 0) {
      onSelectIncident(matchedIncidents[0]);
      setIsOpen(false);
    } else if (matchedEvents.length > 0) {
      onNavigateToTelemetry(query.trim());
      setIsOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`${
        isMobileOpen ? 'block' : 'hidden sm:block'
      } border-t transition-colors relative z-40 ${
        isGlass ? 'border-white/10 bg-white/[0.02]' : 'border-slate-800/80 bg-slate-950/60'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5">
        <form
          onSubmit={handleSubmit}
          className={`relative flex items-center gap-2 rounded-lg px-2.5 py-1 transition-all border ${
            isGlass
              ? 'glass-well border-white/15'
              : 'bg-slate-900/80 border-slate-800'
          } ${accentBorderFocus}`}
        >
          <Search
            className={`h-3.5 w-3.5 shrink-0 ${
              isGlass
                ? 'text-sky-300'
                : theme === 'radar'
                ? 'text-amber-400'
                : theme === 'matrix'
                ? 'text-emerald-400'
                : 'text-cyan-400'
            }`}
          />

          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              onQueryChange(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            placeholder="Global search active incidents & telemetry by #ID, service, or keyword..."
            aria-label="Global search active incidents and telemetry events"
            className="flex-1 min-w-0 bg-transparent border-none text-xs font-mono text-slate-100 placeholder-slate-400 focus:outline-none py-0.5"
          />

          {/* Live match count indicator */}
          {trimmed && (
            <div className="hidden md:flex items-center gap-1.5 text-[10px] font-mono shrink-0">
              {showIncidents && (
                <span
                  className={`px-1.5 py-0.5 rounded border whitespace-nowrap ${
                    matchedIncidents.length > 0
                      ? 'bg-rose-500/20 text-rose-200 border-rose-400/35'
                      : isGlass
                      ? 'bg-white/[0.05] text-slate-400 border-white/10'
                      : 'bg-slate-800/70 text-slate-500 border-slate-700'
                  }`}
                >
                  {matchedIncidents.length} active
                </span>
              )}
              {showTelemetry && (
                <span
                  className={`px-1.5 py-0.5 rounded border whitespace-nowrap ${
                    matchedEvents.length > 0
                      ? isGlass
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400/35'
                        : 'bg-cyan-950/70 text-cyan-300 border-cyan-700/60'
                      : isGlass
                      ? 'bg-white/[0.05] text-slate-400 border-white/10'
                      : 'bg-slate-800/70 text-slate-500 border-slate-700'
                  }`}
                >
                  {matchedEvents.length} events
                </span>
              )}
            </div>
          )}

          {/* Scope selector */}
          <div
            className={`hidden sm:flex items-center gap-0.5 p-0.5 rounded border text-[10px] font-mono shrink-0 ${
              isGlass
                ? 'bg-white/[0.05] border-white/10'
                : 'bg-slate-950/80 border-slate-800'
            }`}
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'incidents', label: 'Incidents' },
                { id: 'telemetry', label: 'Telemetry' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundFX.playClick(750);
                  setScope(item.id);
                  setIsOpen(true);
                  inputRef.current?.focus();
                }}
                className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
                  scope === item.id
                    ? isGlass
                      ? 'bg-white/20 text-white font-semibold'
                      : 'bg-slate-800 text-cyan-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Clear or Shortcut hint */}
          {query ? (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick(650);
                onQueryChange('');
                inputRef.current?.focus();
              }}
              title="Clear global search"
              className={`p-1 rounded transition-colors shrink-0 ${
                isGlass
                  ? 'text-slate-300 hover:text-white hover:bg-white/10'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd
              className={`hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono rounded border shrink-0 select-none ${
                isGlass
                  ? 'bg-white/[0.06] border-white/15 text-slate-300'
                  : 'bg-slate-950 border-slate-800 text-slate-500'
              }`}
            >
              ⌘K
            </kbd>
          )}
        </form>

        {/* Live Search Dropdown */}
        {isOpen && (
          <div
            className={`mt-1.5 rounded-xl overflow-hidden shadow-2xl max-h-[70vh] overflow-y-auto ${
              isGlass
                ? 'glass-bar glass-blurred-frame border border-white/20'
                : 'border border-slate-700/90 bg-slate-950/95 backdrop-blur-xl'
            }`}
          >
            {!trimmed ? (
              /* Quick Hints when focused & empty */
              <div className="relative z-10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 mr-1">
                    Quick filters:
                  </span>
                  {quickHints.map((hint) => (
                    <button
                      key={hint}
                      type="button"
                      onClick={() => {
                        soundFX.playClick(800);
                        onQueryChange(hint);
                        inputRef.current?.focus();
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${
                        isGlass
                          ? 'bg-white/[0.08] hover:bg-white/15 border-white/15 text-sky-200'
                          : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-cyan-300'
                      }`}
                    >
                      {hint}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-slate-500">
                  {activeIncidents.length} active incidents · {events.length} buffered events
                </span>
              </div>
            ) : totalVisibleMatches === 0 ? (
              /* No matches state */
              <div className="relative z-10 p-6 text-center font-mono">
                <p className="text-xs text-slate-300">
                  No active incidents or buffered telemetry events match{' '}
                  <span className="text-white font-semibold">&ldquo;{query.trim()}&rdquo;</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Try searching by numeric ID (e.g. #1, 42), service name, severity (CRITICAL, ERROR), or log keyword.
                </p>
              </div>
            ) : (
              <div className="relative z-10 divide-y divide-white/10">
                {/* Active Incidents Results */}
                {showIncidents && (
                  <div className="p-2.5">
                    <div className="flex items-center justify-between px-2 pb-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-rose-300 flex items-center gap-1.5">
                        <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                        Active Incidents ({matchedIncidents.length})
                      </span>
                      {matchedIncidents.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playClick(850);
                            onNavigateToIncidents(query.trim());
                            setIsOpen(false);
                            onCloseMobile();
                          }}
                          className={`text-[11px] font-mono flex items-center gap-1 hover:underline ${
                            isGlass ? 'text-sky-300' : 'text-cyan-400'
                          }`}
                        >
                          <span>Filter in Incidents Board</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {visibleIncidents.length > 0 ? (
                      <div className="space-y-1">
                        {visibleIncidents.map((inc) => (
                          <button
                            key={inc.incident_id}
                            type="button"
                            onClick={() => {
                              soundFX.playClick(900);
                              onSelectIncident(inc);
                              setIsOpen(false);
                              onCloseMobile();
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors flex items-center justify-between gap-3 ${
                              isGlass
                                ? 'hover:bg-white/[0.08]'
                                : 'hover:bg-slate-900'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 text-xs font-mono">
                                <span className="font-bold text-white flex items-center gap-0.5">
                                  <Hash className="h-3 w-3 text-rose-400" />
                                  {inc.incident_id}
                                </span>
                                <span
                                  className={`font-semibold ${
                                    isGlass ? 'text-sky-300' : 'text-cyan-300'
                                  }`}
                                >
                                  {inc.primary_service}
                                </span>
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/35">
                                  {IncidentSeverity[inc.severity]?.replace('SEV_', '')}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  {inc.status}
                                </span>
                                {inc.is_cascading_failure && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-300 font-bold">
                                    <Flame className="h-2.5 w-2.5" />
                                    CASCADE
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-300/85 truncate mt-0.5">
                                {inc.summary}
                              </p>
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">
                              Inspect RCA →
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="px-2 py-2 text-[11px] font-mono text-slate-500">
                        No active incidents match &ldquo;{query.trim()}&rdquo;
                      </div>
                    )}
                  </div>
                )}

                {/* Telemetry Events Results */}
                {showTelemetry && (
                  <div className="p-2.5">
                    <div className="flex items-center justify-between px-2 pb-1.5">
                      <span
                        className={`text-[10px] font-mono uppercase tracking-wider font-bold flex items-center gap-1.5 ${
                          isGlass ? 'text-sky-300' : 'text-cyan-400'
                        }`}
                      >
                        <Activity className="h-3.5 w-3.5" />
                        Telemetry Events ({matchedEvents.length})
                      </span>
                      {matchedEvents.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playClick(850);
                            onNavigateToTelemetry(query.trim());
                            setIsOpen(false);
                            onCloseMobile();
                          }}
                          className={`text-[11px] font-mono flex items-center gap-1 hover:underline ${
                            isGlass ? 'text-sky-300' : 'text-cyan-400'
                          }`}
                        >
                          <span>Filter in Telemetry Feed</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {visibleEvents.length > 0 ? (
                      <div className="space-y-1">
                        {visibleEvents.map((ev) => (
                          <button
                            key={ev.event_id}
                            type="button"
                            onClick={() => {
                              soundFX.playClick(850);
                              onNavigateToTelemetry(
                                idQuery && ev.event_id.toString().includes(idQuery)
                                  ? `#${ev.event_id}`
                                  : query.trim()
                              );
                              setIsOpen(false);
                              onCloseMobile();
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors flex items-center justify-between gap-3 ${
                              isGlass
                                ? 'hover:bg-white/[0.08]'
                                : 'hover:bg-slate-900'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 text-[11px] font-mono">
                                <span className="text-slate-400 font-bold">
                                  #{ev.event_id}
                                </span>
                                <span
                                  className={`font-semibold ${
                                    isGlass ? 'text-sky-300' : 'text-cyan-300'
                                  }`}
                                >
                                  {ev.service_name}
                                </span>
                                <span
                                  className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${getLogBadgeColor(
                                    ev.log_level
                                  )}`}
                                >
                                  {ev.log_level}
                                </span>
                                <span className="text-slate-500 text-[10px] hidden sm:inline">
                                  {new Date(ev.timestamp * 1000).toLocaleTimeString()}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300 truncate mt-0.5 font-mono">
                                {ev.message}
                              </p>
                            </div>
                            <div className="text-right font-mono text-[11px] shrink-0">
                              <span
                                className={
                                  ev.latency_ms > 400
                                    ? 'text-rose-400 font-bold'
                                    : ev.latency_ms > 150
                                    ? 'text-amber-400 font-semibold'
                                    : 'text-slate-300'
                                }
                              >
                                {ev.latency_ms.toFixed(1)}ms
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="px-2 py-2 text-[11px] font-mono text-slate-500">
                        No buffered telemetry events match &ldquo;{query.trim()}&rdquo;
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
