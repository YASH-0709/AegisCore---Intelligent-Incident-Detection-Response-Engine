import React, { useState } from 'react';
import { StatisticalWindow, Incident, ChaosInjection } from '../types/engine';
import { SERVICES_CONFIG } from '../engine/constants';
import {
  Server,
  Database,
  ArrowRight,
  AlertTriangle,
  Zap,
  CheckCircle2,
  ShieldAlert,
  Info,
  Radio,
  Network,
  Activity,
} from 'lucide-react';
import { soundFX } from '../utils/soundEffects';

import { ThemeMode } from './Header';

interface TopologyViewProps {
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
  glowEffects?: boolean;
}

interface NodeLayout {
  id: number;
  x: number;
  y: number;
  col: string;
}

// Crisp 3-tier DAG layout
const NODE_COORDINATES: NodeLayout[] = [
  // Edge tier (Left, x = 120)
  { id: 1, x: 125, y: 110, col: 'Edge Tier' }, // payment-gateway -> order-api
  { id: 5, x: 125, y: 250, col: 'Edge Tier' }, // notification-svc -> auth-service
  { id: 6, x: 125, y: 390, col: 'Edge Tier' }, // analytics-pipeline -> user-service

  // Core Service tier (Middle, x = 450)
  { id: 2, x: 450, y: 110, col: 'Core Services' }, // order-api -> inventory-db
  { id: 0, x: 450, y: 250, col: 'Core Services' }, // auth-service -> inventory-db
  { id: 4, x: 450, y: 390, col: 'Core Services' }, // user-service -> inventory-db

  // Data & Infrastructure Backbone tier (Right, x = 770)
  { id: 3, x: 770, y: 190, col: 'Data Backbone' }, // inventory-db (Root)
  { id: 7, x: 770, y: 340, col: 'Data Backbone' }, // cache-redis -> inventory-db
];

export const TopologyView: React.FC<TopologyViewProps> = ({
  stats,
  incidents,
  activeChaos,
  onInjectFault,
  onClearFault,
  onSelectIncident,
  theme = 'cyber',
  glowEffects = true,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(3); // default inventory-db

  const getNodeIncident = (id: number) => {
    const sName = SERVICES_CONFIG[id]?.name;
    return incidents.find(
      (inc) => inc.primary_service === sName && inc.status !== 'RESOLVED'
    );
  };

  const selectedNode = selectedNodeId !== null ? SERVICES_CONFIG[selectedNodeId] : null;
  const selectedStats = selectedNodeId !== null ? stats[selectedNodeId] : null;
  const selectedIncident = selectedNodeId !== null ? getNodeIncident(selectedNodeId) : null;

  const handleNodeClick = (id: number) => {
    soundFX.playClick(800);
    setSelectedNodeId(id);
  };

  const handleInjectWithSound = (
    svcId: number,
    type: 'latency_spike' | 'error_burst' | 'full_outage'
  ) => {
    soundFX.playCascadeWarning();
    onInjectFault(svcId, type);
  };

  const handleClearWithSound = (svcId: number) => {
    soundFX.playHealChime();
    onClearFault(svcId);
  };

  const isGlass = theme === 'glass';

  return (
    <div className="space-y-4">
      {/* Overview Banner */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b pb-3 ${
          isGlass ? 'border-white/15' : 'border-slate-800/90'
        }`}
      >
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Network className={`h-4 w-4 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`} />
            <span>Microservice Dependency Graph &amp; Dynamic Blast Radius</span>
          </h2>
          <p className="text-xs text-slate-400">
            Directed acyclic graph with live streaming RPC packet pulses. Anomaly detection propagates cascading impact upstream &amp; downstream.
          </p>
        </div>

        <div
          className={`flex items-center gap-4 text-xs font-mono px-3 py-1.5 rounded-lg ${
            isGlass
              ? 'glass-well border-white/15 text-slate-300'
              : 'text-slate-400 bg-slate-900/70 border border-slate-800'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50"></span>
            Nominal
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse shadow-sm shadow-rose-500/50"></span>
            Outlier (&gt;3σ)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping"></span>
            Cascade Path
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* SVG Interactive Topology Canvas */}
        <div
          className={`lg:col-span-8 rounded-xl p-4 relative overflow-hidden min-h-[510px] ${
            isGlass
              ? 'glass-panel glass-blurred-frame'
              : 'border border-slate-800/90 bg-gradient-to-b from-slate-950 via-slate-900/90 to-slate-950 shadow-2xl'
          }`}
        >
          {/* Holographic Radar Backdrop Overlay */}
          <div className={`absolute top-3 left-4 text-[11px] font-mono flex items-center gap-2 select-none z-10 ${isGlass ? 'text-sky-300/80' : 'text-cyan-500/70'}`}>
            <Radio className="h-3 w-3 animate-pulse" />
            <span>TOPOLOGY_RADAR: 8 NODES · ACTIVE RPC PIPELINE</span>
          </div>

          <div className="absolute top-3 right-4 text-[10px] font-mono text-slate-400 select-none hidden sm:block z-10">
            CLICK NODE TO PROFILE
          </div>

          <svg
            viewBox="0 0 920 480"
            className="w-full h-full select-none"
            style={{ minHeight: '450px' }}
          >
            <defs>
              {/* Neon Glow Filters */}
              <filter id="neon-glow-cyan" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter id="neon-glow-rose" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              {/* Arrow markers */}
              <marker
                id="arrow-nominal"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#38bdf8" opacity="0.7" />
              </marker>

              <marker
                id="arrow-cascade"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#f43f5e" />
              </marker>

              {/* Radial gradient for nodes */}
              <radialGradient id="node-radial-cyan" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#082f49" stopOpacity={isGlass ? '0.45' : '0.8'} />
                <stop offset="100%" stopColor="#020617" stopOpacity={isGlass ? '0.62' : '0.95'} />
              </radialGradient>

              <radialGradient id="node-radial-rose" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#4c0519" stopOpacity={isGlass ? '0.55' : '0.9'} />
                <stop offset="100%" stopColor="#020617" stopOpacity={isGlass ? '0.7' : '0.95'} />
              </radialGradient>

              <linearGradient id="node-glass-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
                <stop offset="50%" stopColor="#bae6fd" stopOpacity="0.04" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0.32" />
              </linearGradient>
            </defs>

            {/* Tactical Grid Background Elements */}
            <g opacity="0.15">
              <line x1="125" y1="20" x2="125" y2="460" stroke="#38bdf8" strokeDasharray="3 3" />
              <line x1="450" y1="20" x2="450" y2="460" stroke="#38bdf8" strokeDasharray="3 3" />
              <line x1="770" y1="20" x2="770" y2="460" stroke="#38bdf8" strokeDasharray="3 3" />
              <text x="125" y="30" fill="#38bdf8" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                TIER 1: EDGE GATEWAYS
              </text>
              <text x="450" y="30" fill="#38bdf8" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                TIER 2: CORE BUSINESS RPC
              </text>
              <text x="770" y="30" fill="#38bdf8" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                TIER 3: DATA BACKBONE
              </text>
            </g>

            {/* Dependency Edges with Flowing Animated Packets */}
            {SERVICES_CONFIG.map((service) => {
              if (service.dependsOnIndex === -1) return null;
              const sourceCoord = NODE_COORDINATES.find((n) => n.id === service.id);
              const targetCoord = NODE_COORDINATES.find(
                (n) => n.id === service.dependsOnIndex
              );
              if (!sourceCoord || !targetCoord) return null;

              const targetHasIncident = !!getNodeIncident(service.dependsOnIndex);
              const sourceHasIncident = !!getNodeIncident(service.id);
              const isCascadePath = targetHasIncident && sourceHasIncident;

              // Bezier curve connecting source node to target dependency
              const x1 = sourceCoord.x + 90;
              const y1 = sourceCoord.y;
              const x2 = targetCoord.x - 90;
              const y2 = targetCoord.y;
              const midX = (x1 + x2) / 2;
              const pathD = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

              return (
                <g key={`edge-${service.id}-${service.dependsOnIndex}`}>
                  {/* Base Track Edge */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={isCascadePath ? '#f43f5e' : targetHasIncident ? '#f59e0b' : '#1e293b'}
                    strokeWidth={isCascadePath ? '2.5' : '1.5'}
                    opacity={isCascadePath ? '0.9' : '0.6'}
                  />

                  {/* Flowing animated stream pulse */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={isCascadePath ? '#fb7185' : targetHasIncident ? '#fbbf24' : '#38bdf8'}
                    strokeWidth={isCascadePath ? '2.5' : '1.8'}
                    className={isCascadePath ? 'animate-cascade-flow' : 'animate-data-flow'}
                    markerEnd={isCascadePath ? 'url(#arrow-cascade)' : 'url(#arrow-nominal)'}
                  />

                  {isCascadePath && (
                    <g transform={`translate(${midX}, ${(y1 + y2) / 2 - 10})`}>
                      <rect
                        x="-45"
                        y="-10"
                        width="90"
                        height="18"
                        rx="4"
                        fill="#881337"
                        stroke="#f43f5e"
                        strokeWidth="1"
                        className="animate-pulse"
                      />
                      <text
                        x="0"
                        y="2"
                        fill="#ffe4e6"
                        fontSize="9"
                        fontWeight="bold"
                        fontFamily="JetBrains Mono"
                        textAnchor="middle"
                      >
                        CASCADE BLAST
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Microservice Nodes */}
            {NODE_COORDINATES.map((coord) => {
              const service = SERVICES_CONFIG[coord.id];
              const sw = stats[coord.id];
              const inc = getNodeIncident(coord.id);
              const isSelected = selectedNodeId === coord.id;
              const cascadeFlag = inc?.is_cascading_failure;

              let nodeBorderColor = isGlass ? 'rgba(255,255,255,0.22)' : '#334155';
              let nodeBgGradient = isGlass ? 'url(#node-glass-sheen)' : 'url(#node-radial-cyan)';
              let statusColor = '#10b981';

              if (inc) {
                if (cascadeFlag) {
                  nodeBorderColor = '#f59e0b';
                  nodeBgGradient = 'url(#node-radial-rose)';
                  statusColor = '#f59e0b';
                } else {
                  nodeBorderColor = '#f43f5e';
                  nodeBgGradient = 'url(#node-radial-rose)';
                  statusColor = '#f43f5e';
                }
              }

              return (
                <g
                  key={`node-${coord.id}`}
                  transform={`translate(${coord.x}, ${coord.y})`}
                  className="cursor-pointer transition-all duration-200 group"
                  onClick={() => handleNodeClick(coord.id)}
                >
                  {/* Expanding Radar Ping Ring if in incident */}
                  {inc && (
                    <circle
                      cx="0"
                      cy="0"
                      r="48"
                      fill="none"
                      stroke={cascadeFlag ? '#f59e0b' : '#f43f5e'}
                      strokeWidth="1.5"
                      opacity="0.4"
                      className="animate-ping"
                    />
                  )}

                  {/* Node Outer Box */}
                  <rect
                    x="-88"
                    y="-36"
                    width="176"
                    height="72"
                    rx="12"
                    fill={nodeBgGradient}
                    stroke={isSelected ? (isGlass ? '#bae6fd' : '#38bdf8') : nodeBorderColor}
                    strokeWidth={isSelected ? '2.5' : '1.5'}
                    filter={
                      isSelected
                        ? 'url(#neon-glow-cyan)'
                        : inc
                        ? 'url(#neon-glow-rose)'
                        : undefined
                    }
                  />

                  {/* Top LED Indicator */}
                  <circle
                    cx="-68"
                    cy="-18"
                    r="4.5"
                    fill={statusColor}
                    className={inc ? 'animate-ping' : ''}
                  />
                  <circle
                    cx="-68"
                    cy="-18"
                    r="4.5"
                    fill={statusColor}
                  />

                  {/* Service Name */}
                  <text
                    x="-56"
                    y="-14"
                    fill="#f8fafc"
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="JetBrains Mono"
                  >
                    {service.name}
                  </text>

                  {/* Metric Readouts */}
                  <text
                    x="-68"
                    y="7"
                    fill="#94a3b8"
                    fontSize="10"
                    fontFamily="JetBrains Mono"
                  >
                    EWMA: {sw?.ewma_latency ? sw.ewma_latency.toFixed(1) : '0'}ms
                  </text>
                  <text
                    x="-68"
                    y="22"
                    fill={
                      sw && Math.abs(sw.current_zscore) > 3
                        ? '#fb7185'
                        : '#64748b'
                    }
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="JetBrains Mono"
                  >
                    Z: {sw?.current_zscore ? (sw.current_zscore >= 0 ? '+' : '') + sw.current_zscore.toFixed(2) + 'σ' : '0.00σ'}
                    {cascadeFlag && ' [CASCADE]'}
                  </text>

                  {/* Category Pill Tag */}
                  <rect
                    x="44"
                    y="-30"
                    width="36"
                    height="14"
                    rx="4"
                    fill="#1e293b"
                    stroke="#334155"
                    strokeWidth="0.8"
                  />
                  <text
                    x="62"
                    y="-20"
                    fill="#38bdf8"
                    fontSize="7.5"
                    fontWeight="bold"
                    fontFamily="JetBrains Mono"
                    textAnchor="middle"
                  >
                    {service.id === 3 ? 'ROOT' : service.category.toUpperCase()}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Service Inspector Panel */}
        <div
          className={`lg:col-span-4 rounded-xl p-4 flex flex-col justify-between ${
            isGlass
              ? 'glass-panel glass-blurred-frame'
              : 'border border-slate-800/90 bg-gradient-to-b from-slate-900/90 via-slate-950 to-slate-950 shadow-xl'
          }`}
        >
          {selectedNode && selectedStats ? (
            <div className="space-y-4 relative z-10">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-[10px] uppercase tracking-wider font-mono font-bold flex items-center gap-1 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`}>
                    <Activity className={`h-3 w-3 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`} />
                    Telemetric Target Inspector
                  </span>
                  <span
                    className={`text-xs font-mono px-2 py-0.5 rounded border ${
                      isGlass
                        ? 'text-slate-300 bg-white/[0.06] border-white/15'
                        : 'text-slate-500 bg-slate-900 border-slate-800'
                    }`}
                  >
                    ID #{selectedNode.id}
                  </span>
                </div>
                <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
                  {selectedNode.id === 3 ? (
                    <Database className={`h-5 w-5 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`} />
                  ) : (
                    <Server className={`h-5 w-5 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`} />
                  )}
                  {selectedNode.name}
                </h3>
                <p className="text-xs text-slate-300 mt-1">{selectedNode.role}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {selectedNode.description}
                </p>
              </div>

              {/* Dependency Specs */}
              <div
                className={`rounded-lg p-3 space-y-2 text-xs font-mono ${
                  isGlass
                    ? 'glass-well border-white/10'
                    : 'bg-slate-950/80 border border-slate-800/90 shadow-inner'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Upstream Dependency:</span>
                  <span className={`${isGlass ? 'text-sky-300' : 'text-cyan-300'} font-semibold`}>
                    {selectedNode.dependsOnIndex !== -1
                      ? SERVICES_CONFIG[selectedNode.dependsOnIndex].name
                      : 'None (Root Node)'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Downstream Dependents:</span>
                  <span className="text-slate-200">
                    {SERVICES_CONFIG.filter(
                      (s) => s.dependsOnIndex === selectedNode.id
                    )
                      .map((s) => s.name)
                      .join(', ') || 'None (Edge Node)'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Expected Baseline:</span>
                  <span className="text-slate-200">
                    {selectedNode.baselineLatency} ms
                  </span>
                </div>
              </div>

              {/* Live Telemetry Window */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-300 font-mono flex items-center justify-between">
                  <span>Statistical Ring Buffer</span>
                  <span className={`text-[10px] ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`}>n={selectedStats.history_count} samples</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                  <div
                    className={`p-2 rounded-lg ${
                      isGlass ? 'glass-well border-white/10' : 'bg-slate-950 border border-slate-800'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">MEAN</div>
                    <div className="font-bold text-slate-100">
                      {selectedStats.mean_latency.toFixed(1)}ms
                    </div>
                  </div>
                  <div
                    className={`p-2 rounded-lg ${
                      isGlass ? 'glass-well border-white/10' : 'bg-slate-950 border border-slate-800'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">EWMA</div>
                    <div className={`font-bold ${isGlass ? 'text-sky-300' : 'text-cyan-300'}`}>
                      {selectedStats.ewma_latency.toFixed(1)}ms
                    </div>
                  </div>
                  <div
                    className={`p-2 rounded-lg ${
                      isGlass ? 'glass-well border-white/10' : 'bg-slate-950 border border-slate-800'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">Z-SCORE</div>
                    <div
                      className={`font-bold ${
                        Math.abs(selectedStats.current_zscore) > 3
                          ? 'text-rose-400 animate-pulse'
                          : 'text-slate-100'
                      }`}
                    >
                      {selectedStats.current_zscore >= 0 ? '+' : ''}
                      {selectedStats.current_zscore.toFixed(2)}σ
                    </div>
                  </div>
                </div>
              </div>

              {/* Incident Alert if Active */}
              {selectedIncident && (
                <div
                  className={`rounded-xl p-3 space-y-2 ${
                    isGlass
                      ? 'glass-panel-alert border-rose-400/35'
                      : 'bg-gradient-to-br from-rose-950/60 to-slate-950 border border-rose-600/70 shadow-lg shadow-rose-950/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300 font-mono">
                      <ShieldAlert className="h-4 w-4 text-rose-400" />
                      INCIDENT #{selectedIncident.incident_id}
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/30 border border-rose-400/30 text-rose-200 font-bold">
                      {selectedIncident.status}
                    </span>
                  </div>

                  <p className="text-xs text-rose-200/90 leading-relaxed font-sans">
                    {selectedIncident.summary}
                  </p>

                  <button
                    onClick={() => {
                      soundFX.playClick(850);
                      onSelectIncident(selectedIncident);
                    }}
                    className={`w-full text-xs font-semibold text-center py-2 rounded-lg text-white transition-all flex items-center justify-center gap-1 ${
                      isGlass
                        ? 'bg-rose-500/45 hover:bg-rose-500/60 border border-rose-300/35 backdrop-blur-md'
                        : 'bg-rose-700 hover:bg-rose-600 shadow-md shadow-rose-900/50'
                    }`}
                  >
                    <span>View Root Cause Analysis (RCA)</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center text-slate-400 py-8">
              <Info className="h-8 w-8 mb-2 text-slate-500" />
              <p className="text-xs">Click a node on the canvas to inspect</p>
            </div>
          )}

          {/* Service Action Controls */}
          {selectedNode && (
            <div
              className={`mt-4 pt-3 border-t space-y-2 relative z-10 ${
                isGlass ? 'border-white/15' : 'border-slate-800'
              }`}
            >
              <div className="text-[11px] font-mono text-slate-400 font-semibold">
                Chaos Fault Injection
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleInjectWithSound(selectedNode.id, 'latency_spike')}
                  className={`flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors shadow-sm ${
                    isGlass
                      ? 'text-amber-200 bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 backdrop-blur-sm'
                      : 'text-amber-300 bg-amber-950/40 border border-amber-800/70 hover:bg-amber-900/50'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  Latency Spike
                </button>
                <button
                  onClick={() => handleInjectWithSound(selectedNode.id, 'full_outage')}
                  className={`flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors shadow-sm ${
                    isGlass
                      ? 'text-rose-200 bg-rose-500/15 border border-rose-400/30 hover:bg-rose-500/25 backdrop-blur-sm'
                      : 'text-rose-300 bg-rose-950/40 border border-rose-800/70 hover:bg-rose-900/50'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Full Outage
                </button>
              </div>
              <button
                onClick={() => handleClearWithSound(selectedNode.id)}
                className={`w-full flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors shadow-sm ${
                  isGlass
                    ? 'text-emerald-200 bg-emerald-500/15 border border-emerald-400/30 hover:bg-emerald-500/25 backdrop-blur-sm'
                    : 'text-emerald-300 bg-emerald-950/40 border border-emerald-800/70 hover:bg-emerald-900/50'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Heal / Restore Baseline
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
