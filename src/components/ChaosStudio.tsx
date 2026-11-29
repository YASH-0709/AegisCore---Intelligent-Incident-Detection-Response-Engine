import React, { useState } from 'react';
import { ChaosInjection } from '../types/engine';
import { SERVICES_CONFIG } from '../engine/constants';
import {
  Flame,
  Zap,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Radio,
  Server,
  Database,
  ArrowRight,
} from 'lucide-react';

import { ThemeMode } from './Header';

interface ChaosStudioProps {
  activeChaos: ChaosInjection[];
  onInjectFault: (
    serviceIndex: number,
    type: 'latency_spike' | 'error_burst' | 'full_outage',
    durationSeconds?: number
  ) => void;
  onClearFault: (serviceIndex?: number) => void;
  onSelectTab: (tab: string) => void;
  theme?: ThemeMode;
}

export const ChaosStudio: React.FC<ChaosStudioProps> = ({
  activeChaos,
  onInjectFault,
  onClearFault,
  onSelectTab,
  theme = 'cyber',
}) => {
  const [selectedService, setSelectedService] = useState<number>(3); // inventory-db
  const isGlass = theme === 'glass';
  const [faultType, setFaultType] = useState<
    'latency_spike' | 'error_burst' | 'full_outage'
  >('full_outage');
  const [duration, setDuration] = useState<number>(25);

  const presets = [
    {
      title: 'Primary DB Outage (Cascading Disaster)',
      serviceIndex: 3, // inventory-db
      type: 'full_outage' as const,
      duration: 30,
      description:
        'Crashes the root database node. Cascades failures to auth-service, order-api, payment-gateway, user-service, and cache-redis.',
      impact: '6 Services Impacted (Full Cascade)',
      badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    },
    {
      title: 'Payment Gateway 3rd-Party Timeout',
      serviceIndex: 1, // payment-gateway
      type: 'latency_spike' as const,
      duration: 25,
      description:
        'Simulates slow external bank authorization RPC responses causing latency > 500ms and 4.2σ Z-Score anomaly.',
      impact: 'Isolated to Payment Flow',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    },
    {
      title: 'Auth Service CPU Starvation',
      serviceIndex: 0, // auth-service
      type: 'latency_spike' as const,
      duration: 25,
      description:
        'Slows JWT token generation. Cascades down to notification-svc due to upstream dependency.',
      impact: 'Cascades to Notification Svc',
      badgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    },
    {
      title: 'Redis Cache Thundering Herd',
      serviceIndex: 7, // cache-redis
      type: 'error_burst' as const,
      duration: 20,
      description:
        'Simulates eviction burst and key misses generating 60% error rate.',
      impact: 'Cache Layer Saturation',
      badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-3 ${
          isGlass ? 'border-white/15' : 'border-slate-800'
        }`}
      >
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Flame className="h-4 w-4 text-rose-400" />
            <span>Chaos Engineering &amp; Anomaly Injection Studio</span>
          </h2>
          <p className="text-xs text-slate-400">
            Inject synthetic faults to test Z-score anomaly sensitivity, correlation windowing, and cascading failure detection.
          </p>
        </div>

        {activeChaos.length > 0 && (
          <button
            onClick={() => onClearFault()}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              isGlass
                ? 'text-emerald-200 bg-emerald-500/20 border border-emerald-400/35 hover:bg-emerald-500/30 backdrop-blur-md'
                : 'text-emerald-300 bg-emerald-950/40 border border-emerald-800/60 hover:bg-emerald-900/50'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Heal All Cluster Faults ({activeChaos.length})
          </button>
        )}
      </div>

      {/* Active Faults Banner */}
      {activeChaos.length > 0 && (
        <div
          className={`rounded-xl p-4 space-y-3 ${
            isGlass
              ? 'glass-panel-alert glass-blurred-frame-alert'
              : 'border border-rose-800/70 bg-rose-950/30'
          }`}
        >
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-2 text-xs font-bold font-mono text-rose-300">
              <Radio className="h-4 w-4 text-rose-400 animate-pulse" />
              <span>ACTIVE CHAOS EXPERIMENTS ({activeChaos.length})</span>
            </div>
            <button
              onClick={() => onSelectTab('topology')}
              className="text-xs text-sky-300 hover:underline font-mono flex items-center gap-1"
            >
              Watch Topology Ripple <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 relative z-10">
            {activeChaos.map((c) => {
              const svc = SERVICES_CONFIG[c.serviceIndex];
              return (
                <div
                  key={c.serviceIndex}
                  className={`rounded-lg p-3 flex items-center justify-between font-mono text-xs ${
                    isGlass
                      ? 'glass-well border-rose-400/30'
                      : 'bg-slate-950/80 border border-rose-700/60'
                  }`}
                >
                  <div>
                    <div className="font-bold text-white">{svc.name}</div>
                    <div className="text-[11px] text-rose-300 mt-0.5">
                      {c.type.toUpperCase().replace('_', ' ')}
                    </div>
                  </div>
                  <button
                    onClick={() => onClearFault(c.serviceIndex)}
                    className={`px-2 py-1 rounded text-[10px] text-emerald-300 border transition-colors ${
                      isGlass
                        ? 'bg-white/10 hover:bg-white/20 border-emerald-400/30'
                        : 'bg-slate-800 hover:bg-slate-700 border-emerald-800/40'
                    }`}
                  >
                    Restore
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Presets Grid */}
      <div className="space-y-2">
        <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
          Curated Failure Scenarios
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {presets.map((p, idx) => (
            <div
              key={idx}
              className={`rounded-xl p-4 flex flex-col justify-between transition-all ${
                isGlass
                  ? 'glass-panel glass-panel-hover glass-blurred-frame'
                  : 'border border-slate-800 bg-slate-900/60 hover:border-slate-700'
              }`}
            >
              <div className="relative z-10">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <h4 className="text-sm font-bold text-slate-100 font-mono">
                    {p.title}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${p.badgeColor}`}
                  >
                    {p.impact}
                  </span>
                </div>
                <p className="text-xs text-slate-300/85 mt-1 leading-relaxed">
                  {p.description}
                </p>
              </div>

              <div
                className={`relative z-10 mt-4 pt-3 border-t flex items-center justify-between ${
                  isGlass ? 'border-white/10' : 'border-slate-800'
                }`}
              >
                <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Duration: {p.duration}s
                </span>

                <button
                  onClick={() => {
                    onInjectFault(p.serviceIndex, p.type, p.duration);
                    onSelectTab('incidents');
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors ${
                    isGlass
                      ? 'bg-rose-500/45 hover:bg-rose-500/60 border border-rose-300/35 backdrop-blur-md shadow-[0_0_16px_rgba(244,63,94,0.28)]'
                      : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  Launch Scenario
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Fault Injection Studio */}
      <div
        className={`rounded-xl p-4 space-y-4 ${
          isGlass
            ? 'glass-panel glass-blurred-frame'
            : 'border border-slate-800 bg-slate-900/60'
        }`}
      >
        <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 font-semibold relative z-10">
          Custom Parametric Fault Injector
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs relative z-10">
          {/* Target Service */}
          <div>
            <label className="block text-slate-400 mb-1">Target Service</label>
            <select
              value={selectedService}
              onChange={(e) => setSelectedService(Number(e.target.value))}
              className={`w-full rounded-lg px-3 py-2 text-slate-200 focus:outline-none ${
                isGlass
                  ? 'glass-well border-white/15 bg-slate-900/70 focus:border-sky-300/60'
                  : 'bg-slate-950 border border-slate-800 focus:border-cyan-500'
              }`}
            >
              {SERVICES_CONFIG.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.id === 3 ? 'ROOT' : s.category})
                </option>
              ))}
            </select>
          </div>

          {/* Fault Profile */}
          <div>
            <label className="block text-slate-400 mb-1">Fault Mode</label>
            <select
              value={faultType}
              onChange={(e) =>
                setFaultType(
                  e.target.value as 'latency_spike' | 'error_burst' | 'full_outage'
                )
              }
              className={`w-full rounded-lg px-3 py-2 text-slate-200 focus:outline-none ${
                isGlass
                  ? 'glass-well border-white/15 bg-slate-900/70 focus:border-sky-300/60'
                  : 'bg-slate-950 border border-slate-800 focus:border-cyan-500'
              }`}
            >
              <option value="full_outage">
                Full Outage (+1200ms &amp; 85% 500s)
              </option>
              <option value="latency_spike">
                Latency Spike (+500ms delay)
              </option>
              <option value="error_burst">
                Error Storm (60% HTTP 502/503)
              </option>
            </select>
          </div>

          {/* Duration */}
          <div>
            <label className="block text-slate-400 mb-1">Duration</label>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className={`w-full rounded-lg px-3 py-2 text-slate-200 focus:outline-none ${
                isGlass
                  ? 'glass-well border-white/15 bg-slate-900/70 focus:border-sky-300/60'
                  : 'bg-slate-950 border border-slate-800 focus:border-cyan-500'
              }`}
            >
              <option value={15}>15 Seconds</option>
              <option value={30}>30 Seconds</option>
              <option value={60}>60 Seconds</option>
              <option value={120}>2 Minutes</option>
            </select>
          </div>
        </div>

        <div
          className={`relative z-10 flex items-center justify-between pt-2 border-t ${
            isGlass ? 'border-white/10' : 'border-slate-800'
          }`}
        >
          <p className="text-xs text-slate-400">
            The detection engine will automatically track ring buffer latency and trigger an incident if Z-Score &gt; 3.0.
          </p>

          <button
            onClick={() => {
              onInjectFault(selectedService, faultType, duration);
            }}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
              isGlass
                ? 'bg-rose-500/45 hover:bg-rose-500/60 border border-rose-300/35 backdrop-blur-md shadow-[0_0_16px_rgba(244,63,94,0.28)]'
                : 'bg-rose-600 hover:bg-rose-500'
            }`}
          >
            <Zap className="h-4 w-4" />
            Inject Parametric Fault
          </button>
        </div>
      </div>
    </div>
  );
};
