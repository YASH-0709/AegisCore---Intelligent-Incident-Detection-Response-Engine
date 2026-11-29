import React, { useState, useEffect, useRef, useCallback } from 'react';
import { DetectionEngine } from './engine/engineCore';
import {
  Incident,
  StatisticalWindow,
  RawEvent,
  ChaosInjection,
  IncidentStatus,
} from './types/engine';
import { Header, ThemeMode } from './components/Header';
import { AnomalyBanner } from './components/AnomalyBanner';
import { BaselineStatsMatrix } from './components/BaselineStatsMatrix';
import { BlastRadiusD3Panel } from './components/BlastRadiusD3Panel';
import { TopologyView } from './components/TopologyView';
import { IncidentBoard } from './components/IncidentBoard';
import { TelemetryStream } from './components/TelemetryStream';
import { ChaosStudio } from './components/ChaosStudio';
import { TerminalCLI } from './components/TerminalCLI';
import { IncidentDetailModal } from './components/IncidentDetailModal';
import { soundFX } from './utils/soundEffects';

export default function App() {
  const engineRef = useRef<DetectionEngine>(new DetectionEngine());
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Visual Theme & Effects State
  const [theme, setTheme] = useState<ThemeMode>('glass');
  const [scanlines, setScanlines] = useState<boolean>(false);
  const [glowEffects, setGlowEffects] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  const [stats, setStats] = useState<StatisticalWindow[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [recentEvents, setRecentEvents] = useState<RawEvent[]>([]);
  const [activeChaos, setActiveChaos] = useState<ChaosInjection[]>([]);

  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>('');
  const prevIncidentCountRef = useRef<number>(0);

  // Sync state from engine
  const syncStateFromEngine = useCallback(() => {
    const engine = engineRef.current;
    const currentIncidents = engine.getIncidents();

    // Check if new incident occurred to trigger audio warning
    if (currentIncidents.length > prevIncidentCountRef.current) {
      const newest = currentIncidents[currentIncidents.length - 1];
      if (newest.is_cascading_failure) {
        soundFX.playCascadeWarning();
      } else {
        soundFX.playAnomalyAlert();
      }
    }
    prevIncidentCountRef.current = currentIncidents.length;

    setStats([...engine.getStats()]);
    setIncidents([...currentIncidents]);
    setRecentEvents([...engine.getRecentEvents(120)]);
    setActiveChaos([...engine.getActiveChaos()]);
  }, []);

  // Warmup initial baselines
  useEffect(() => {
    const engine = engineRef.current;
    for (let i = 0; i < 25; i++) {
      const ev = engine.generateNextRawEvent();
      engine.processEvent(ev);
    }
    syncStateFromEngine();
  }, [syncStateFromEngine]);

  // Main simulation tick loop
  useEffect(() => {
    if (!isRunning) return;

    const intervalMs = Math.max(20, Math.floor(100 / speed));

    const interval = setInterval(() => {
      const engine = engineRef.current;
      const ev = engine.generateNextRawEvent();
      engine.processEvent(ev);
      syncStateFromEngine();
    }, intervalMs);

    return () => clearInterval(interval);
  }, [isRunning, speed, syncStateFromEngine]);

  // Handlers
  const handleReset = () => {
    const engine = engineRef.current;
    engine.resetAll();
    for (let i = 0; i < 15; i++) {
      const ev = engine.generateNextRawEvent();
      engine.processEvent(ev);
    }
    syncStateFromEngine();
    setSelectedIncident(null);
  };

  const handleInjectFault = (
    serviceIndex: number,
    type: 'latency_spike' | 'error_burst' | 'full_outage',
    durationSeconds = 30
  ) => {
    engineRef.current.injectChaos(serviceIndex, type, durationSeconds);
    syncStateFromEngine();
  };

  const handleClearFault = (serviceIndex?: number) => {
    engineRef.current.clearChaos(serviceIndex);
    syncStateFromEngine();
  };

  const handleUpdateStatus = (incidentId: number, status: IncidentStatus) => {
    engineRef.current.updateIncidentStatus(incidentId, status);
    syncStateFromEngine();
    if (selectedIncident && selectedIncident.incident_id === incidentId) {
      setSelectedIncident({
        ...selectedIncident,
        status,
        updated_at: Math.floor(Date.now() / 1000),
      });
    }
  };

  const handleQuickChaos = () => {
    handleInjectFault(3, 'full_outage', 30);
    setActiveTab('topology');
  };

  const activeIncidents = incidents.filter(
    (i) => i.status !== IncidentStatus.INCIDENT_RESOLVED
  );
  const criticalCount = activeIncidents.filter((i) => i.severity === 4).length;

  // Compute theme background class
  let themeBgClass = 'bg-slate-950 cyber-grid-bg';
  if (theme === 'radar') themeBgClass = 'bg-[#0a0806] amber-grid-bg';
  if (theme === 'matrix') themeBgClass = 'bg-[#020d08] emerald-grid-bg';
  if (theme === 'glass') themeBgClass = 'glass-mesh-bg';

  const isGlass = theme === 'glass';

  return (
    <div
      className={`min-h-screen text-slate-100 flex flex-col transition-colors duration-500 relative ${themeBgClass} ${
        scanlines ? 'crt-scanlines crt-vignette' : ''
      }`}
    >
      {/* Ambient Depth Field Orbs for Glass-Morphic Backdrop Refraction */}
      {isGlass && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden z-0"
        >
          <div className="absolute -top-36 -left-24 w-[520px] h-[520px] rounded-full bg-sky-500/18 blur-[120px] animate-glass-orb" />
          <div className="absolute top-1/4 -right-28 w-[480px] h-[480px] rounded-full bg-indigo-500/20 blur-[130px] animate-glass-orb-slow" />
          <div className="absolute -bottom-32 left-1/3 w-[540px] h-[540px] rounded-full bg-teal-400/14 blur-[130px] animate-glass-orb" />
          <div className="absolute top-1/2 left-1/4 w-[320px] h-[320px] rounded-full bg-cyan-400/10 blur-[100px]" />
        </div>
      )}

      {/* Top HUD & Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isRunning={isRunning}
        setIsRunning={setIsRunning}
        speed={speed}
        setSpeed={setSpeed}
        onReset={handleReset}
        onQuickChaos={handleQuickChaos}
        activeIncidentsCount={activeIncidents.length}
        criticalCount={criticalCount}
        theme={theme}
        setTheme={setTheme}
        scanlines={scanlines}
        setScanlines={setScanlines}
        glowEffects={glowEffects}
        setGlowEffects={setGlowEffects}
        soundEnabled={soundEnabled}
        setSoundEnabled={setSoundEnabled}
        eventsCount={recentEvents.length}
        incidents={incidents}
        events={recentEvents}
        globalSearchQuery={globalSearchQuery}
        onGlobalSearchChange={setGlobalSearchQuery}
        onSelectIncident={(inc) => setSelectedIncident(inc)}
        onNavigateToIncidents={(q) => {
          setGlobalSearchQuery(q);
          setActiveTab('incidents');
        }}
        onNavigateToTelemetry={(q) => {
          setGlobalSearchQuery(q);
          setActiveTab('telemetry');
        }}
      />

      {/* Real-Time Anomaly Warning Ticker */}
      <AnomalyBanner
        incidents={incidents}
        onSelectIncident={(inc) => setSelectedIncident(inc)}
        theme={theme}
      />

      {/* Main Viewport Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 relative z-10">
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <BaselineStatsMatrix
              stats={stats}
              incidents={incidents}
              activeChaos={activeChaos}
              onInjectFault={handleInjectFault}
              onClearFault={handleClearFault}
              onSelectIncident={(inc) => setSelectedIncident(inc)}
              theme={theme}
            />
            <BlastRadiusD3Panel
              stats={stats}
              incidents={incidents}
              activeChaos={activeChaos}
              onInjectFault={handleInjectFault}
              onClearFault={handleClearFault}
              onSelectIncident={(inc) => setSelectedIncident(inc)}
              theme={theme}
            />
          </div>
        )}

        {activeTab === 'topology' && (
          <TopologyView
            stats={stats}
            incidents={incidents}
            activeChaos={activeChaos}
            onInjectFault={handleInjectFault}
            onClearFault={handleClearFault}
            onSelectIncident={(inc) => setSelectedIncident(inc)}
            theme={theme}
            glowEffects={glowEffects}
          />
        )}

        {activeTab === 'incidents' && (
          <IncidentBoard
            incidents={incidents}
            onUpdateStatus={handleUpdateStatus}
            onSelectIncident={(inc) => setSelectedIncident(inc)}
            onQuickChaos={handleQuickChaos}
            theme={theme}
            externalSearchQuery={globalSearchQuery}
          />
        )}

        {activeTab === 'telemetry' && (
          <TelemetryStream
            events={recentEvents}
            onClear={() => {
              setRecentEvents([]);
            }}
            isRunning={isRunning}
            onToggleRunning={() => setIsRunning(!isRunning)}
            theme={theme}
            externalSearchQuery={globalSearchQuery}
          />
        )}

        {activeTab === 'chaos' && (
          <ChaosStudio
            activeChaos={activeChaos}
            onInjectFault={handleInjectFault}
            onClearFault={handleClearFault}
            onSelectTab={(tab) => setActiveTab(tab)}
            theme={theme}
          />
        )}

        {activeTab === 'terminal' && (
          <TerminalCLI
            stats={stats}
            incidents={incidents}
            onUpdateStatus={handleUpdateStatus}
            onReset={handleReset}
            theme={theme}
          />
        )}
      </main>

      {/* Deep Incident Inspector Modal */}
      <IncidentDetailModal
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
        onUpdateStatus={handleUpdateStatus}
        theme={theme}
      />

      {/* High-Tech Technical Footer */}
      <footer
        className={`relative z-10 border-t py-3 px-6 text-center text-xs font-mono text-slate-400 flex flex-col sm:flex-row items-center justify-between max-w-7xl mx-auto w-full transition-colors ${
          isGlass
            ? 'glass-bar border-white/15 rounded-t-xl mb-0'
            : 'border-slate-900/80 bg-slate-950/90 text-slate-500'
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
          <span>AegisCore Intelligent Incident Detection Engine</span>
        </div>
        <div className={`text-[11px] mt-1 sm:mt-0 ${isGlass ? 'text-slate-400' : 'text-slate-600'}`}>
          POSIX Multi-Threaded Model · EWMA α=0.20 · 3-Sigma Anomaly Outlier Detection
        </div>
      </footer>
    </div>
  );
}
