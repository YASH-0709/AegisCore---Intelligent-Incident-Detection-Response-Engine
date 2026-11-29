import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  Zap,
  Terminal,
  Activity,
  Network,
  ListFilter,
  Flame,
  Volume2,
  VolumeX,
  Tv,
  Sparkles,
  Radio,
  Cpu,
  Lock,
  Search,
} from 'lucide-react';
import { soundFX } from '../utils/soundEffects';
import { Incident, RawEvent } from '../types/engine';
import { GlobalSearchBar } from './GlobalSearchBar';

export type ThemeMode = 'cyber' | 'radar' | 'matrix' | 'glass';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isRunning: boolean;
  setIsRunning: (running: boolean) => void;
  speed: number;
  setSpeed: (speed: number) => void;
  onReset: () => void;
  onQuickChaos: () => void;
  activeIncidentsCount: number;
  criticalCount: number;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  scanlines: boolean;
  setScanlines: (v: boolean) => void;
  glowEffects: boolean;
  setGlowEffects: (v: boolean) => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  eventsCount: number;
  incidents: Incident[];
  events: RawEvent[];
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  onSelectIncident: (inc: Incident) => void;
  onNavigateToIncidents: (q: string) => void;
  onNavigateToTelemetry: (q: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  isRunning,
  setIsRunning,
  speed,
  setSpeed,
  onReset,
  onQuickChaos,
  activeIncidentsCount,
  criticalCount,
  theme,
  setTheme,
  scanlines,
  setScanlines,
  glowEffects,
  setGlowEffects,
  soundEnabled,
  setSoundEnabled,
  eventsCount,
  incidents,
  events,
  globalSearchQuery,
  onGlobalSearchChange,
  onSelectIncident,
  onNavigateToIncidents,
  onNavigateToTelemetry,
}) => {
  const [mobileSearchOpen, setMobileSearchOpen] = React.useState(false);

  const toggleSound = () => {
    const next = !soundEnabled;
    soundFX.enabled = next;
    setSoundEnabled(next);
    if (next) soundFX.playClick(1000);
  };

  const handleTabClick = (tab: string) => {
    soundFX.playClick(750);
    setActiveTab(tab);
  };

  const handleResetClick = () => {
    soundFX.playHealChime();
    onReset();
  };

  const handleChaosClick = () => {
    soundFX.playCascadeWarning();
    onQuickChaos();
  };

  const isGlass = theme === 'glass';

  return (
    <header
      className={`sticky top-0 z-40 w-full border-b transition-all duration-300 ${
        isGlass
          ? 'glass-bar border-white/15'
          : 'border-slate-800/90 bg-slate-950/95 backdrop-blur-xl shadow-lg shadow-black/40'
      }`}
    >
      {/* Top HUD Telemetry Ribbon */}
      <div
        className={`border-b px-4 sm:px-6 py-1 flex items-center justify-between text-[11px] font-mono select-none transition-colors ${
          isGlass
            ? 'border-white/10 bg-white/[0.03]'
            : 'border-slate-900 bg-slate-950'
        }`}
      >
        <div className="flex items-center gap-4 text-slate-400 overflow-x-auto">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                criticalCount > 0 ? 'bg-rose-400' : 'bg-emerald-400'
              }`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${
                criticalCount > 0 ? 'bg-rose-500' : 'bg-emerald-500'
              }`}></span>
            </span>
            <span className="text-slate-300 font-semibold">AEGIS-KERNEL:</span>
            <span className="text-emerald-400">ONLINE</span>
          </div>

          <div className="hidden sm:flex items-center gap-1 shrink-0">
            <Cpu className="h-3 w-3 text-cyan-400" />
            <span className="text-slate-500">PRODUCER/CONSUMER:</span>
            <span className="text-cyan-300 font-bold">10 EV/S</span>
          </div>

          <div className="hidden md:flex items-center gap-1 shrink-0">
            <Lock className="h-3 w-3 text-amber-400" />
            <span className="text-slate-500">MUTEX:</span>
            <span className="text-amber-300">PTHREAD_UNLOCKED</span>
          </div>

          <div className="hidden lg:flex items-center gap-1 shrink-0">
            <Radio className="h-3 w-3 text-slate-400" />
            <span className="text-slate-500">CIRCULAR_QUEUE:</span>
            <span className="text-slate-300">{Math.min(eventsCount, 128)}/128 SLOTS</span>
          </div>
        </div>

        {/* Visual FX & Audio Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Theme Switcher */}
          <div
            className={`flex items-center rounded p-0.5 text-[10px] ${
              isGlass
                ? 'glass-well border-white/15'
                : 'border border-slate-800 bg-slate-900/90'
            }`}
          >
            <button
              onClick={() => {
                soundFX.playClick(850);
                setTheme('cyber');
              }}
              className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
                theme === 'cyber'
                  ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-700/60'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Cyberpunk Cobalt Theme"
            >
              Cyber
            </button>
            <button
              onClick={() => {
                soundFX.playClick(850);
                setTheme('radar');
              }}
              className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
                theme === 'radar'
                  ? 'bg-amber-950 text-amber-300 font-bold border border-amber-700/60'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Tactical Radar Amber Theme"
            >
              Radar
            </button>
            <button
              onClick={() => {
                soundFX.playClick(850);
                setTheme('matrix');
              }}
              className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
                theme === 'matrix'
                  ? 'bg-emerald-950 text-emerald-300 font-bold border border-emerald-700/60'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Matrix Phosphor Green Theme"
            >
              Matrix
            </button>
            <button
              onClick={() => {
                soundFX.playClick(850);
                setTheme('glass');
              }}
              className={`px-1.5 py-0.5 rounded transition-all whitespace-nowrap ${
                theme === 'glass'
                  ? 'bg-white/20 text-white font-bold border border-white/30 shadow-[0_0_12px_rgba(186,230,253,0.28)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Glass-Morphic Frosted Depth Theme"
            >
              Glass
            </button>
          </div>

          {/* CRT Scanlines Toggle */}
          <button
            onClick={() => {
              soundFX.playClick(900);
              setScanlines(!scanlines);
            }}
            title={`CRT Scanlines Effect: ${scanlines ? 'ON' : 'OFF'}`}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
              scanlines
                ? 'bg-cyan-950/60 text-cyan-300 border-cyan-700/80 shadow-sm shadow-cyan-900/50'
                : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
            }`}
          >
            <Tv className="h-3 w-3" />
            <span className="hidden sm:inline">CRT</span>
          </button>

          {/* Glow Neon Toggle */}
          <button
            onClick={() => {
              soundFX.playClick(950);
              setGlowEffects(!glowEffects);
            }}
            title={`Neon Glow FX: ${glowEffects ? 'ON' : 'OFF'}`}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
              glowEffects
                ? 'bg-fuchsia-950/60 text-fuchsia-300 border-fuchsia-700/80 shadow-sm shadow-fuchsia-900/50'
                : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span className="hidden sm:inline">Glow</span>
          </button>

          {/* Sound FX Toggle */}
          <button
            onClick={toggleSound}
            title={`Synthesized Tactical SFX: ${soundEnabled ? 'ON' : 'OFF'}`}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
              soundEnabled
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/80 shadow-sm shadow-emerald-900/50'
                : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
            }`}
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-3 w-3 text-emerald-400" />
                <span className="hidden sm:inline">SFX ON</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3 w-3" />
                <span className="hidden sm:inline">MUTE</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Nav Bar */}
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Brand Wordmark with glowing icon */}
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-lg ring-1 transition-all ${
              theme === 'radar'
                ? 'bg-amber-600/20 text-amber-400 ring-amber-500/50 shadow-md shadow-amber-500/20'
                : theme === 'matrix'
                ? 'bg-emerald-600/20 text-emerald-400 ring-emerald-500/50 shadow-md shadow-emerald-500/20'
                : isGlass
                ? 'bg-white/10 text-sky-200 ring-white/25 backdrop-blur-md shadow-[0_0_20px_rgba(125,211,252,0.22)]'
                : 'bg-cyan-600/20 text-cyan-400 ring-cyan-500/50 shadow-md shadow-cyan-500/20'
            }`}
          >
            <Activity className="h-5 w-5 animate-pulse" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-extrabold tracking-wider text-white font-mono flex items-center gap-2">
              AEGIS<span className={
                theme === 'radar'
                  ? 'text-amber-400'
                  : theme === 'matrix'
                  ? 'text-emerald-400'
                  : isGlass
                  ? 'text-sky-300'
                  : 'text-cyan-400'
              }>CORE</span>
              <span
                className={`text-[10px] font-normal px-1.5 py-0.2 rounded border hidden sm:inline-block ${
                  isGlass
                    ? 'bg-white/[0.08] text-slate-200 border-white/15 backdrop-blur-sm'
                    : 'bg-slate-900 text-slate-400 border-slate-800'
                }`}
              >
                C-POSIX
              </span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono tracking-tight hidden sm:block">
              Intelligent Incident Detection &amp; Response Engine
            </span>
          </div>
        </div>

        {/* Text navigation tabs */}
        <nav
          className={`hidden md:flex items-center gap-1 rounded-lg p-1 transition-all ${
            isGlass
              ? 'glass-well border-white/15'
              : 'border border-slate-800/80 bg-slate-900/70'
          }`}
        >
          <button
            onClick={() => handleTabClick('dashboard')}
            className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'dashboard'
                ? theme === 'radar'
                  ? 'bg-amber-950 text-amber-300 border border-amber-800/60 shadow-sm'
                  : theme === 'matrix'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60 shadow-sm'
                  : isGlass
                  ? 'bg-white/15 text-white border border-white/25 shadow-[0_2px_12px_rgba(125,211,252,0.18)] backdrop-blur-md'
                  : 'bg-slate-800 text-cyan-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Baselines &amp; Metrics</span>
          </button>
          <button
            onClick={() => handleTabClick('topology')}
            className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'topology'
                ? theme === 'radar'
                  ? 'bg-amber-950 text-amber-300 border border-amber-800/60 shadow-sm'
                  : theme === 'matrix'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60 shadow-sm'
                  : isGlass
                  ? 'bg-white/15 text-white border border-white/25 shadow-[0_2px_12px_rgba(125,211,252,0.18)] backdrop-blur-md'
                  : 'bg-slate-800 text-cyan-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Network className="h-3.5 w-3.5" />
            <span>Topology &amp; Cascades</span>
          </button>
          <button
            onClick={() => handleTabClick('incidents')}
            className={`relative flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'incidents'
                ? theme === 'radar'
                  ? 'bg-amber-950 text-amber-300 border border-amber-800/60 shadow-sm'
                  : theme === 'matrix'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60 shadow-sm'
                  : isGlass
                  ? 'bg-white/15 text-white border border-white/25 shadow-[0_2px_12px_rgba(125,211,252,0.18)] backdrop-blur-md'
                  : 'bg-slate-800 text-cyan-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Incidents</span>
            {activeIncidentsCount > 0 && (
              <span
                className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                  criticalCount > 0
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {activeIncidentsCount}
              </span>
            )}
          </button>
          <button
            onClick={() => handleTabClick('telemetry')}
            className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'telemetry'
                ? theme === 'radar'
                  ? 'bg-amber-950 text-amber-300 border border-amber-800/60 shadow-sm'
                  : theme === 'matrix'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60 shadow-sm'
                  : isGlass
                  ? 'bg-white/15 text-white border border-white/25 shadow-[0_2px_12px_rgba(125,211,252,0.18)] backdrop-blur-md'
                  : 'bg-slate-800 text-cyan-300 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListFilter className="h-3.5 w-3.5" />
            <span>Telemetry Feed</span>
          </button>
          <button
            onClick={() => handleTabClick('chaos')}
            className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'chaos'
                ? isGlass
                  ? 'bg-rose-500/25 text-rose-200 border border-rose-400/35 shadow-[0_2px_12px_rgba(244,63,94,0.25)] backdrop-blur-md'
                  : 'bg-rose-950 text-rose-300 border border-rose-800/60 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-rose-400" />
            <span>Chaos Lab</span>
          </button>
          <button
            onClick={() => handleTabClick('terminal')}
            className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'terminal'
                ? isGlass
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35 shadow-[0_2px_12px_rgba(16,185,129,0.22)] backdrop-blur-md'
                  : 'bg-emerald-950 text-emerald-300 border border-emerald-800/60 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="h-3.5 w-3.5 text-emerald-400" />
            <span>C-CLI &amp; Source</span>
          </button>
        </nav>

        {/* Engine Controls */}
        <div className="flex items-center gap-2">
          {/* Mobile Global Search Toggle */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick(800);
              setMobileSearchOpen((prev) => !prev);
            }}
            title="Search active incidents and telemetry events"
            className={`sm:hidden p-1.5 rounded-lg transition-colors ${
              mobileSearchOpen || globalSearchQuery
                ? isGlass
                  ? 'text-sky-200 border border-sky-400/40 bg-sky-500/20'
                  : 'text-cyan-300 border border-cyan-700/60 bg-cyan-950/60'
                : isGlass
                ? 'text-slate-300 hover:text-white border border-white/15 bg-white/[0.06]'
                : 'text-slate-400 hover:text-slate-200 border border-slate-800 bg-slate-900'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
          </button>

          {/* Speed Selector */}
          <div
            className={`hidden sm:flex items-center rounded-lg px-1 py-0.5 text-xs text-slate-300 ${
              isGlass
                ? 'glass-well border-white/15'
                : 'border border-slate-800 bg-slate-900'
            }`}
          >
            <span className="text-[11px] text-slate-500 px-1.5">Tick</span>
            {([0.5, 1, 2, 5] as const).map((s) => (
              <button
                key={s}
                onClick={() => {
                  soundFX.playClick(600);
                  setSpeed(s);
                }}
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono transition-colors ${
                  speed === s
                    ? isGlass
                      ? 'bg-white/20 text-white font-semibold border border-white/20'
                      : 'bg-slate-700 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          {/* Quick Chaos Fault Trigger */}
          <button
            onClick={handleChaosClick}
            title="Inject Database Outage (Trigger Cascading Anomaly)"
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
              isGlass
                ? 'text-amber-200 bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 backdrop-blur-md shadow-[0_0_16px_rgba(245,158,11,0.18)]'
                : 'text-amber-300 bg-amber-950/40 border border-amber-800/60 hover:bg-amber-900/60 hover:border-amber-700 shadow-sm shadow-amber-950/40'
            }`}
          >
            <Zap className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Cascade Fault</span>
          </button>

          {/* Pause / Resume Button */}
          <button
            onClick={() => {
              soundFX.playClick(isRunning ? 400 : 700);
              setIsRunning(!isRunning);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              isRunning
                ? isGlass
                  ? 'bg-white/10 text-white border border-white/20 hover:bg-white/15 backdrop-blur-md'
                  : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
                : 'bg-emerald-600/90 text-white hover:bg-emerald-500 border border-emerald-400/40 shadow-md shadow-emerald-700/30 backdrop-blur-md'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span className="hidden sm:inline">Resume</span>
              </>
            )}
          </button>

          {/* Reset Engine Button */}
          <button
            onClick={handleResetClick}
            title="Clear all incidents and reset statistical baselines"
            className={`p-1.5 rounded-lg transition-colors ${
              isGlass
                ? 'text-slate-300 hover:text-white border border-white/15 bg-white/[0.06] hover:bg-white/15 backdrop-blur-md'
                : 'text-slate-400 hover:text-slate-200 border border-slate-800 bg-slate-900 hover:bg-slate-800'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Global Search Bar */}
      <GlobalSearchBar
        incidents={incidents}
        events={events}
        query={globalSearchQuery}
        onQueryChange={onGlobalSearchChange}
        onSelectIncident={onSelectIncident}
        onNavigateToIncidents={onNavigateToIncidents}
        onNavigateToTelemetry={onNavigateToTelemetry}
        theme={theme}
        isMobileOpen={mobileSearchOpen}
        onCloseMobile={() => setMobileSearchOpen(false)}
      />

      {/* Mobile nav bar */}
      <div
        className={`flex md:hidden border-t px-2 py-1.5 overflow-x-auto gap-1 ${
          isGlass
            ? 'border-white/10 bg-white/[0.03]'
            : 'border-slate-800/80 bg-slate-950'
        }`}
      >
        {[
          { id: 'dashboard', label: 'Baselines' },
          { id: 'topology', label: 'Topology' },
          { id: 'incidents', label: `Incidents (${activeIncidentsCount})` },
          { id: 'telemetry', label: 'Telemetry' },
          { id: 'chaos', label: 'Chaos' },
          { id: 'terminal', label: 'C-CLI' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => handleTabClick(tab.id)}
            className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap font-medium transition-colors ${
              activeTab === tab.id
                ? isGlass
                  ? 'bg-white/15 text-white border border-white/25 font-bold'
                  : 'bg-slate-800 text-cyan-300 font-bold'
                : 'text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </header>
  );
};
