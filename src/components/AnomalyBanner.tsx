import React from 'react';
import { Incident } from '../types/engine';
import { ShieldAlert, Flame, ArrowRight } from 'lucide-react';
import { soundFX } from '../utils/soundEffects';
import { ThemeMode } from './Header';

interface AnomalyBannerProps {
  incidents: Incident[];
  onSelectIncident: (inc: Incident) => void;
  theme?: ThemeMode;
}

export const AnomalyBanner: React.FC<AnomalyBannerProps> = ({
  incidents,
  onSelectIncident,
  theme = 'cyber',
}) => {
  const activeIncidents = incidents.filter((i) => i.status !== 'RESOLVED');

  if (activeIncidents.length === 0) return null;

  const topIncident = activeIncidents[0];
  const isGlass = theme === 'glass';

  return (
    <div
      className={`w-full border-b px-4 sm:px-6 py-2 relative z-20 overflow-hidden transition-all ${
        isGlass
          ? 'glass-panel-alert border-rose-400/30'
          : 'bg-gradient-to-r from-rose-950/80 via-rose-900/50 to-slate-950 border-rose-500/50 shadow-lg shadow-rose-950/40 backdrop-blur-md'
      }`}
    >
      {/* Subtle pulsing background aura */}
      <div className="absolute inset-0 bg-rose-500/5 animate-pulse pointer-events-none" />

      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 relative z-10 text-xs font-mono">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-3 w-3 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-80"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600"></span>
          </span>

          <span className="font-bold text-rose-300 uppercase tracking-wider flex items-center gap-1 shrink-0">
            <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
            ALERT: {activeIncidents.length} ACTIVE {activeIncidents.length === 1 ? 'INCIDENT' : 'INCIDENTS'}
          </span>

          <span className="text-rose-200/80 hidden md:inline truncate max-w-xl">
            [#{topIncident.incident_id} {topIncident.primary_service}]: {topIncident.summary}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {topIncident.is_cascading_failure && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold text-rose-200 animate-pulse ${
                isGlass
                  ? 'bg-rose-500/25 border border-rose-400/40 backdrop-blur-md'
                  : 'bg-rose-900/80 border border-rose-600'
              }`}
            >
              <Flame className="h-3 w-3 text-rose-400" />
              CASCADING DOWNSTREAM
            </span>
          )}

          <button
            onClick={() => {
              soundFX.playClick(900);
              onSelectIncident(topIncident);
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded text-white font-semibold transition-all ${
              isGlass
                ? 'bg-rose-500/40 hover:bg-rose-500/55 border border-rose-300/35 backdrop-blur-md shadow-[0_0_16px_rgba(244,63,94,0.3)]'
                : 'bg-rose-700 hover:bg-rose-600 shadow-sm shadow-rose-900/60'
            }`}
          >
            <span>Inspect Root Cause</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
