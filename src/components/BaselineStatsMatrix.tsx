import React from 'react';
import { StatisticalWindow, Incident, ChaosInjection } from '../types/engine';
import { SERVICES_CONFIG } from '../engine/constants';
import { ArrowUpRight, Zap, CheckCircle2, ShieldAlert, Activity, Flame } from 'lucide-react';
import { soundFX } from '../utils/soundEffects';

import { ThemeMode } from './Header';

interface BaselineStatsMatrixProps {
  stats: StatisticalWindow[];
  incidents: Incident[];
  activeChaos: ChaosInjection[];
  onInjectFault: (
    serviceIndex: number,
    type: 'latency_spike' | 'error_burst' | 'full_outage'
  ) => void;
  onClearFault: (serviceIndex: number) => void;
  onSelectIncident: (incident: Incident) => void;
  theme?: ThemeMode;
}

export const BaselineStatsMatrix: React.FC<BaselineStatsMatrixProps> = ({
  stats,
  incidents,
  activeChaos,
  onInjectFault,
  onClearFault,
  onSelectIncident,
  theme = 'cyber',
}) => {
  const isGlass = theme === 'glass';
  const handleSpike = (id: number) => {
    soundFX.playCascadeWarning();
    onInjectFault(id, 'latency_spike');
  };

  const handleOutage = (id: number) => {
    soundFX.playCascadeWarning();
    onInjectFault(id, 'full_outage');
  };

  const handleHeal = (id: number) => {
    soundFX.playHealChime();
    onClearFault(id);
  };

  return (
    <div className="space-y-4">
      {/* Header Overview */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b pb-3 ${
          isGlass ? 'border-white/15' : 'border-slate-800/90'
        }`}
      >
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Activity className={`h-4 w-4 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`} />
            <span>Statistical Baselines &amp; 3-Sigma Anomaly Matrix</span>
          </h2>
          <p className="text-xs text-slate-400">
            Window Size n=30 · EWMA decay factor α=0.20 · Real-time continuous Standard Deviation (σ) and Z-score tracking.
          </p>
        </div>
        <div
          className={`flex items-center gap-3 text-xs font-mono text-slate-300 px-3 py-1.5 rounded-lg ${
            isGlass
              ? 'glass-well border-white/15'
              : 'text-slate-400 bg-slate-900/70 border border-slate-800'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50"></span>
            Nominal (&lt;2σ)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400"></span>
            Elevated (2–3σ)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse shadow-sm shadow-rose-500/50"></span>
            Outlier (&gt;3σ)
          </span>
        </div>
      </div>

      {/* Grid of 8 services */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {SERVICES_CONFIG.map((service) => {
          const sw = stats[service.id];
          if (!sw) return null;

          const hasChaos = activeChaos.some((c) => c.serviceIndex === service.id);
          const activeIncident = incidents.find(
            (inc) =>
              inc.primary_service === service.name &&
              inc.status !== 'RESOLVED'
          );

          const isAnomalous = sw.is_anomalous || !!activeIncident;
          const zScoreVal = Math.abs(sw.current_zscore);

          // Build SVG Sparkline path & polygon from ring buffer history
          const validHistory = sw.latency_history.slice(0, Math.max(sw.history_count, 1));
          const maxVal = Math.max(...validHistory, service.baselineLatency * 1.5, 50);
          const minVal = Math.min(...validHistory, 0);
          const range = maxVal - minVal || 1;

          const pointsArr = validHistory.map((val, idx) => {
            const x = (idx / (validHistory.length - 1 || 1)) * 200;
            const y = 42 - ((val - minVal) / range) * 34;
            return { x, y };
          });

          const polylinePoints = pointsArr.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
          const areaPoints = [
            `0,48`,
            ...pointsArr.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`),
            `200,48`,
          ].join(' ');

          const depService =
            service.dependsOnIndex !== -1
              ? SERVICES_CONFIG[service.dependsOnIndex]?.name
              : null;

          return (
            <div
              key={service.id}
              className={`rounded-xl p-4 transition-all duration-300 relative overflow-hidden flex flex-col justify-between ${
                isGlass
                  ? isAnomalous
                    ? 'glass-panel-alert glass-blurred-frame-alert'
                    : 'glass-panel glass-panel-hover glass-blurred-frame'
                  : isAnomalous
                  ? 'border backdrop-blur-md border-rose-500/70 bg-gradient-to-b from-rose-950/40 via-slate-900/90 to-slate-950 shadow-lg shadow-rose-950/50'
                  : 'border backdrop-blur-md border-slate-800/90 bg-gradient-to-b from-slate-900/80 to-slate-950/90 hover:border-slate-700 hover:shadow-md'
              }`}
            >
              {/* Subtle pulsing background glow on anomaly */}
              {isAnomalous && (
                <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/15 rounded-full blur-2xl pointer-events-none" />
              )}

              {/* Top card header */}
              <div className="relative z-10">
                <div className="flex items-start justify-between gap-1 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                      {isAnomalous ? (
                        <>
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                        </>
                      ) : (
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400"></span>
                      )}
                    </span>
                    <h3 className="text-xs font-mono font-bold text-white truncate tracking-wide">
                      {service.name}
                    </h3>
                  </div>

                  {activeIncident ? (
                    <button
                      onClick={() => {
                        soundFX.playClick(850);
                        onSelectIncident(activeIncident);
                      }}
                      className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-200 border border-rose-400/40 flex items-center gap-1 hover:bg-rose-500/40 transition-colors backdrop-blur-sm"
                    >
                      <ShieldAlert className="h-3 w-3 text-rose-300" />
                      #{activeIncident.incident_id}
                    </button>
                  ) : (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                        isGlass
                          ? 'text-slate-300 bg-white/[0.06] border-white/15'
                          : 'text-slate-500 bg-slate-950 border-slate-800/80'
                      }`}
                    >
                      base {service.baselineLatency}ms
                    </span>
                  )}
                </div>

                <p className={`text-[11px] line-clamp-1 mb-2.5 ${isGlass ? 'text-slate-300/85' : 'text-slate-400'}`}>
                  {service.role}
                </p>

                {/* SVG Latency Sparkline with Glow Gradient Area */}
                <div
                  className={`h-12 w-full rounded-lg p-1 flex items-center mb-3 relative overflow-hidden ${
                    isGlass
                      ? 'glass-well border-white/10'
                      : 'bg-slate-950/80 border border-slate-800'
                  }`}
                >
                  <svg
                    viewBox="0 0 200 48"
                    className="w-full h-full overflow-visible select-none"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <linearGradient id={`grad-${service.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop
                          offset="0%"
                          stopColor={isAnomalous ? '#f43f5e' : isGlass ? '#7dd3fc' : '#38bdf8'}
                          stopOpacity="0.45"
                        />
                        <stop
                          offset="100%"
                          stopColor={isAnomalous ? '#f43f5e' : isGlass ? '#7dd3fc' : '#38bdf8'}
                          stopOpacity="0.0"
                        />
                      </linearGradient>
                    </defs>

                    {/* Gradient Area under curve */}
                    <polygon
                      points={areaPoints}
                      fill={`url(#grad-${service.id})`}
                    />

                    {/* Main stroke line */}
                    <polyline
                      fill="none"
                      stroke={isAnomalous ? '#f43f5e' : isGlass ? '#7dd3fc' : '#38bdf8'}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={polylinePoints}
                    />

                    {/* Last point glowing dot */}
                    {pointsArr.length > 0 && (
                      <circle
                        cx={pointsArr[pointsArr.length - 1].x}
                        cy={pointsArr[pointsArr.length - 1].y}
                        r="3"
                        fill={isAnomalous ? '#f43f5e' : isGlass ? '#7dd3fc' : '#38bdf8'}
                        className={isAnomalous ? 'animate-ping' : ''}
                      />
                    )}
                  </svg>

                  <div
                    className={`absolute right-2 bottom-1 text-[9px] font-mono px-1 rounded ${
                      isGlass
                        ? 'text-slate-300 bg-slate-950/50 backdrop-blur-sm'
                        : 'text-slate-500 bg-slate-950/80'
                    }`}
                  >
                    n={sw.history_count}
                  </div>
                </div>

                {/* Statistical Metrics Row */}
                <div className="grid grid-cols-3 gap-1.5 mb-3 text-center">
                  <div
                    className={`rounded-lg p-1.5 ${
                      isGlass
                        ? 'glass-well border-white/10'
                        : 'bg-slate-950/70 border border-slate-800/80'
                    }`}
                  >
                    <div className="text-[9px] uppercase tracking-wider text-slate-400 font-mono">
                      Mean μ
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-100">
                      {sw.mean_latency.toFixed(1)}
                      <span className="text-[9px] text-slate-400 font-normal">ms</span>
                    </div>
                  </div>

                  <div
                    className={`rounded-lg p-1.5 ${
                      isGlass
                        ? 'glass-well border-white/10'
                        : 'bg-slate-950/70 border border-slate-800/80'
                    }`}
                  >
                    <div className="text-[9px] uppercase tracking-wider text-slate-400 font-mono">
                      EWMA (α)
                    </div>
                    <div className={`text-xs font-mono font-bold ${isGlass ? 'text-sky-300' : 'text-cyan-300'}`}>
                      {sw.ewma_latency.toFixed(1)}
                      <span className="text-[9px] text-slate-400 font-normal">ms</span>
                    </div>
                  </div>

                  <div
                    className={`rounded-lg p-1.5 ${
                      isGlass
                        ? 'glass-well border-white/10'
                        : 'bg-slate-950/70 border border-slate-800/80'
                    }`}
                  >
                    <div className="text-[9px] uppercase tracking-wider text-slate-400 font-mono">
                      StdDev σ
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-200">
                      ±{sw.stddev_latency.toFixed(1)}
                    </div>
                  </div>
                </div>

                {/* Z-Score Anomaly Gauge Bar */}
                <div className="mb-2">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                    <span className="flex items-center gap-1">
                      <span>Z-Score Deviation</span>
                    </span>
                    <span
                      className={`font-bold ${
                        zScoreVal > 3.0
                          ? 'text-rose-400 animate-pulse'
                          : zScoreVal > 2.0
                          ? 'text-amber-400'
                          : 'text-slate-300'
                      }`}
                    >
                      {sw.current_zscore >= 0 ? '+' : ''}
                      {sw.current_zscore.toFixed(2)}σ
                    </span>
                  </div>

                  {/* 5-segment LED gauge */}
                  <div className="grid grid-cols-5 gap-1 h-2">
                    {[1, 2, 3, 4, 5].map((seg) => {
                      const isActive = zScoreVal >= seg - 0.5;
                      let segColor = isGlass ? 'bg-white/10' : 'bg-slate-800';
                      if (isActive) {
                        if (seg <= 2) segColor = 'bg-emerald-400 shadow-sm shadow-emerald-400/40';
                        else if (seg === 3) segColor = 'bg-amber-400 shadow-sm shadow-amber-400/40';
                        else segColor = 'bg-rose-500 shadow-sm shadow-rose-500/50 animate-pulse';
                      }
                      return (
                        <div
                          key={seg}
                          className={`rounded-sm h-full transition-all duration-300 ${segColor}`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Upstream Dependency */}
                <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between pt-1">
                  <span>Upstream Target:</span>
                  <span className={depService ? (isGlass ? 'text-sky-300 font-semibold' : 'text-cyan-400 font-semibold') : 'text-slate-400'}>
                    {depService ? `→ ${depService}` : 'Root Core (None)'}
                  </span>
                </div>
              </div>

              {/* Action Controls for this microservice */}
              <div
                className={`relative z-10 mt-3 pt-2.5 border-t flex items-center justify-between gap-1.5 ${
                  isGlass ? 'border-white/10' : 'border-slate-800/80'
                }`}
              >
                {hasChaos ? (
                  <button
                    onClick={() => handleHeal(service.id)}
                    className={`w-full flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all shadow-sm ${
                      isGlass
                        ? 'text-emerald-200 bg-emerald-500/20 border border-emerald-400/35 hover:bg-emerald-500/30 backdrop-blur-md'
                        : 'text-emerald-300 bg-emerald-950/50 border border-emerald-800/70 hover:bg-emerald-900/60'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Restore Baseline</span>
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => handleSpike(service.id)}
                      title="Inject 500ms latency spike"
                      className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-mono font-medium rounded-lg transition-colors ${
                        isGlass
                          ? 'text-amber-200 bg-amber-500/15 border border-amber-400/25 hover:bg-amber-500/25 backdrop-blur-sm'
                          : 'text-amber-300 bg-amber-950/30 border border-amber-800/50 hover:bg-amber-900/40'
                      }`}
                    >
                      <Zap className="h-3 w-3 text-amber-400" />
                      Spike
                    </button>
                    <button
                      onClick={() => handleOutage(service.id)}
                      title="Inject critical outage"
                      className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-mono font-medium rounded-lg transition-colors ${
                        isGlass
                          ? 'text-rose-200 bg-rose-500/15 border border-rose-400/25 hover:bg-rose-500/25 backdrop-blur-sm'
                          : 'text-rose-300 bg-rose-950/30 border border-rose-800/50 hover:bg-rose-900/40'
                      }`}
                    >
                      <ArrowUpRight className="h-3 w-3 text-rose-400" />
                      Fault
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
