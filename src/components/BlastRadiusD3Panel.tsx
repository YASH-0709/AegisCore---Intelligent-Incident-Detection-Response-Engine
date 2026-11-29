import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  ChaosInjection,
  Incident,
  IncidentSeverity,
  IncidentStatus,
  StatisticalWindow,
} from '../types/engine';
import { SERVICES_CONFIG } from '../engine/constants';
import {
  Radar,
  ShieldAlert,
  Flame,
  Zap,
  CheckCircle2,
  ArrowRight,
  Crosshair,
} from 'lucide-react';
import { soundFX } from '../utils/soundEffects';
import type { ThemeMode } from './Header';

interface BlastRadiusD3PanelProps {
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

interface BlastNode extends d3.SimulationNodeDatum {
  id: number;
  name: string;
  category: string;
  role: string;
  hop: number; // 0 = epicenter, 1 = direct dependent, 2 = transitive dependent, 99 = unaffected
  impactScore: number; // 0..100 predicted impact %
  ringRadius: number;
}

interface BlastLink extends d3.SimulationLinkDatum<BlastNode> {
  source: number | BlastNode;
  target: number | BlastNode;
  isCascadePath: boolean;
  hopLevel: number;
}

/**
 * Computes downstream BFS blast radius from a target root service.
 * Note: In SERVICES_CONFIG, `s.dependsOnIndex === x` means `s` depends on `x`,
 * so failure at `x` propagates downstream to `s`.
 */
function computeBlastRadius(rootServiceId: number) {
  const hopMap = new Map<number, number>();
  hopMap.set(rootServiceId, 0);

  const queue: number[] = [rootServiceId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currHop = hopMap.get(curr) ?? 0;
    for (const svc of SERVICES_CONFIG) {
      if (svc.dependsOnIndex === curr && !hopMap.has(svc.id)) {
        hopMap.set(svc.id, currHop + 1);
        queue.push(svc.id);
      }
    }
  }

  const nodes: BlastNode[] = SERVICES_CONFIG.map((svc) => {
    const hop = hopMap.get(svc.id) ?? 99;
    const impactScore =
      hop === 0 ? 100 : hop === 1 ? 88 : hop === 2 ? 64 : 0;
    const ringRadius =
      hop === 0 ? 0 : hop === 1 ? 112 : hop === 2 ? 196 : 254;
    return {
      id: svc.id,
      name: svc.name,
      category: svc.category,
      role: svc.role,
      hop,
      impactScore,
      ringRadius,
    };
  });

  // Links point in propagation direction: dependency -> dependent (downstream blast)
  const links: BlastLink[] = SERVICES_CONFIG.filter(
    (s) => s.dependsOnIndex !== -1
  ).map((svc) => {
    const srcHop = hopMap.get(svc.dependsOnIndex) ?? 99;
    const dstHop = hopMap.get(svc.id) ?? 99;
    const isCascadePath = srcHop < 99 && dstHop < 99 && dstHop === srcHop + 1;
    return {
      source: svc.dependsOnIndex,
      target: svc.id,
      isCascadePath,
      hopLevel: dstHop,
    };
  });

  const affectedNodes = nodes.filter((n) => n.hop < 99);
  const directNodes = nodes.filter((n) => n.hop === 1);
  const transitiveNodes = nodes.filter((n) => n.hop === 2);
  const safeNodes = nodes.filter((n) => n.hop === 99);

  return {
    nodes,
    links,
    hopMap,
    affectedNodes,
    directNodes,
    transitiveNodes,
    safeNodes,
  };
}

export const BlastRadiusD3Panel: React.FC<BlastRadiusD3PanelProps> = ({
  stats,
  incidents,
  activeChaos,
  onInjectFault,
  onClearFault,
  onSelectIncident,
  theme = 'cyber',
}) => {
  const isGlass = theme === 'glass';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const gaugeRef = useRef<SVGSVGElement | null>(null);

  const activeIncidents = useMemo(
    () => incidents.filter((i) => i.status !== IncidentStatus.INCIDENT_RESOLVED),
    [incidents]
  );

  // Track user-picked incident ID or manual service preview ID
  const [selectedIncidentId, setSelectedIncidentId] = useState<number | null>(
    null
  );
  const [previewServiceId, setPreviewServiceId] = useState<number>(3); // inventory-db default
  const [hoveredNode, setHoveredNode] = useState<{
    id: number;
    name: string;
    role: string;
    hop: number;
    impactScore: number;
    x: number;
    y: number;
  } | null>(null);

  // Resolve which incident / root service is currently displayed
  const activeSelectedIncident = useMemo(() => {
    if (activeIncidents.length === 0) return null;
    if (selectedIncidentId !== null) {
      const found = activeIncidents.find(
        (i) => i.incident_id === selectedIncidentId
      );
      if (found) return found;
    }
    // Prefer highest-severity non-cascading root incident, or most severe active incident
    const sorted = [...activeIncidents].sort((a, b) => {
      if (b.severity !== a.severity) return b.severity - a.severity;
      if (a.is_cascading_failure !== b.is_cascading_failure) {
        return a.is_cascading_failure ? 1 : -1;
      }
      return b.incident_id - a.incident_id;
    });
    return sorted[0];
  }, [activeIncidents, selectedIncidentId]);

  const targetServiceId = useMemo(() => {
    if (activeSelectedIncident && selectedIncidentId !== -1) {
      const idx = SERVICES_CONFIG.findIndex(
        (s) => s.name === activeSelectedIncident.primary_service
      );
      if (idx !== -1) return idx;
    }
    return previewServiceId;
  }, [activeSelectedIncident, selectedIncidentId, previewServiceId]);

  const targetService = SERVICES_CONFIG[targetServiceId] || SERVICES_CONFIG[3];
  const blast = useMemo(
    () => computeBlastRadius(targetServiceId),
    [targetServiceId]
  );

  const coveragePct = Math.round(
    (blast.affectedNodes.length / SERVICES_CONFIG.length) * 100
  );

  // Palette tokens per theme
  const palette = useMemo(() => {
    if (theme === 'radar') {
      return {
        accent: '#f59e0b',
        accentSoft: 'rgba(245, 158, 11, 0.22)',
        ringStroke: 'rgba(245, 158, 11, 0.25)',
        safeFill: '#1c1917',
        safeStroke: '#44403c',
      };
    }
    if (theme === 'matrix') {
      return {
        accent: '#10b981',
        accentSoft: 'rgba(16, 185, 129, 0.22)',
        ringStroke: 'rgba(16, 185, 129, 0.25)',
        safeFill: '#052e16',
        safeStroke: '#14532d',
      };
    }
    if (theme === 'glass') {
      return {
        accent: '#7dd3fc',
        accentSoft: 'rgba(125, 211, 252, 0.22)',
        ringStroke: 'rgba(255, 255, 255, 0.18)',
        safeFill: 'rgba(15, 23, 42, 0.65)',
        safeStroke: 'rgba(255, 255, 255, 0.22)',
      };
    }
    return {
      accent: '#38bdf8',
      accentSoft: 'rgba(56, 189, 248, 0.22)',
      ringStroke: 'rgba(56, 189, 248, 0.2)',
      safeFill: '#0f172a',
      safeStroke: '#334155',
    };
  }, [theme]);

  // D3 Arc Gauge for Blast Radius Coverage
  useEffect(() => {
    const svgEl = gaugeRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const size = 104;
    const cx = size / 2;
    const cy = size / 2;
    const outerR = 44;
    const innerR = 34;

    const g = svg.append('g').attr('transform', `translate(${cx},${cy})`);

    const trackArc = d3
      .arc<unknown>()
      .innerRadius(innerR)
      .outerRadius(outerR)
      .startAngle(0)
      .endAngle(Math.PI * 2);

    g.append('path')
      .attr('d', trackArc({}) || '')
      .attr('fill', isGlass ? 'rgba(255,255,255,0.08)' : 'rgba(30,41,59,0.85)');

    const ratio = blast.affectedNodes.length / SERVICES_CONFIG.length;
    const valueColor =
      coveragePct >= 75
        ? '#f43f5e'
        : coveragePct >= 25
        ? '#f59e0b'
        : palette.accent;

    const valueArc = d3
      .arc<number>()
      .innerRadius(innerR)
      .outerRadius(outerR)
      .startAngle(0)
      .cornerRadius(6)
      .endAngle((d) => d * Math.PI * 2);

    g.append('path')
      .datum(ratio)
      .attr('d', valueArc)
      .attr('fill', valueColor)
      .style('filter', `drop-shadow(0 0 8px ${valueColor}66)`);

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.1em')
      .attr('fill', '#f8fafc')
      .attr('font-size', '18px')
      .attr('font-weight', '700')
      .attr('font-family', 'JetBrains Mono, monospace')
      .text(`${coveragePct}%`);

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.35em')
      .attr('fill', '#94a3b8')
      .attr('font-size', '9px')
      .attr('font-family', 'JetBrains Mono, monospace')
      .text(`${blast.affectedNodes.length}/${SERVICES_CONFIG.length} SVCS`);
  }, [blast.affectedNodes.length, coveragePct, isGlass, palette.accent]);

  // Main D3 Force-Radial Blast Radius Visualization
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const width = 660;
    const height = 520;
    const cx = width / 2;
    const cy = height / 2;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const defs = svg.append('defs');

    // Radial shockwave backdrop gradient
    const shockGrad = defs
      .append('radialGradient')
      .attr('id', 'd3-blast-shockwave')
      .attr('cx', '50%')
      .attr('cy', '50%')
      .attr('r', '50%');
    shockGrad
      .append('stop')
      .attr('offset', '0%')
      .attr('stop-color', '#f43f5e')
      .attr('stop-opacity', '0.26');
    shockGrad
      .append('stop')
      .attr('offset', '45%')
      .attr('stop-color', '#f59e0b')
      .attr('stop-opacity', '0.10');
    shockGrad
      .append('stop')
      .attr('offset', '80%')
      .attr('stop-color', '#0f172a')
      .attr('stop-opacity', '0.0');

    // Arrowhead marker for blast propagation
    defs
      .append('marker')
      .attr('id', 'd3-blast-arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 28)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-4L8,0L0,4Z')
      .attr('fill', '#fb7185');

    defs
      .append('marker')
      .attr('id', 'd3-safe-arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 27)
      .attr('refY', 0)
      .attr('markerWidth', 5)
      .attr('markerHeight', 5)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-3.5L7,0L0,3.5Z')
      .attr('fill', '#475569');

    // Ambient blast radial fill
    svg
      .append('circle')
      .attr('cx', cx)
      .attr('cy', cy)
      .attr('r', 235)
      .attr('fill', 'url(#d3-blast-shockwave)')
      .style('pointer-events', 'none');

    // Concentric blast radius rings
    const ringSpecs = [
      {
        r: 112,
        label: 'HOP 1 · DIRECT BLAST (88% RISK)',
        color: 'rgba(244, 63, 94, 0.45)',
        dash: '4 4',
      },
      {
        r: 196,
        label: 'HOP 2 · CASCADE ZONE (64% RISK)',
        color: 'rgba(245, 158, 11, 0.36)',
        dash: '6 5',
      },
      {
        r: 254,
        label: 'ISOLATED PERIMETER',
        color: palette.ringStroke,
        dash: '2 6',
      },
    ];

    const ringGroup = svg.append('g').style('pointer-events', 'none');
    ringSpecs.forEach((ring) => {
      ringGroup
        .append('circle')
        .attr('cx', cx)
        .attr('cy', cy)
        .attr('r', ring.r)
        .attr('fill', 'none')
        .attr('stroke', ring.color)
        .attr('stroke-width', 1.25)
        .attr('stroke-dasharray', ring.dash);

      ringGroup
        .append('text')
        .attr('x', cx)
        .attr('y', cy - ring.r - 5)
        .attr('text-anchor', 'middle')
        .attr('fill', '#94a3b8')
        .attr('font-size', '8.5px')
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('letter-spacing', '0.06em')
        .text(ring.label);
    });

    // Crosshairs
    ringGroup
      .append('line')
      .attr('x1', cx - 265)
      .attr('y1', cy)
      .attr('x2', cx + 265)
      .attr('y2', cy)
      .attr('stroke', palette.ringStroke)
      .attr('stroke-width', 0.7)
      .attr('opacity', 0.45);
    ringGroup
      .append('line')
      .attr('x1', cx)
      .attr('y1', cy - 250)
      .attr('x2', cx)
      .attr('y2', cy + 250)
      .attr('stroke', palette.ringStroke)
      .attr('stroke-width', 0.7)
      .attr('opacity', 0.45);

    // Clone nodes & links for D3 simulation
    const simNodes: BlastNode[] = blast.nodes.map((n, idx) => {
      const angle = (idx / blast.nodes.length) * Math.PI * 2 - Math.PI / 2;
      return {
        ...n,
        x: n.hop === 0 ? cx : cx + Math.cos(angle) * n.ringRadius,
        y: n.hop === 0 ? cy : cy + Math.sin(angle) * n.ringRadius,
      };
    });

    const simLinks: BlastLink[] = blast.links.map((l) => ({ ...l }));

    const linkGroup = svg.append('g');
    const linkPaths = linkGroup
      .selectAll<SVGPathElement, BlastLink>('path')
      .data(simLinks)
      .enter()
      .append('path')
      .attr('fill', 'none')
      .attr('stroke', (d) =>
        d.isCascadePath
          ? d.hopLevel === 1
            ? '#f43f5e'
            : '#f59e0b'
          : '#334155'
      )
      .attr('stroke-width', (d) => (d.isCascadePath ? 2.2 : 1.2))
      .attr('stroke-opacity', (d) => (d.isCascadePath ? 0.9 : 0.45))
      .attr('class', (d) => (d.isCascadePath ? 'animate-cascade-flow' : ''))
      .attr('marker-end', (d) =>
        d.isCascadePath ? 'url(#d3-blast-arrow)' : 'url(#d3-safe-arrow)'
      );

    const nodeGroup = svg.append('g');
    const nodeElements = nodeGroup
      .selectAll<SVGGElement, BlastNode>('g')
      .data(simNodes, (d) => String(d.id))
      .enter()
      .append('g')
      .style('cursor', 'pointer')
      .on('click', (_event, d) => {
        soundFX.playClick(820);
        setSelectedIncidentId(-1);
        setPreviewServiceId(d.id);
      })
      .on('mouseenter', (_event, d) => {
        setHoveredNode({
          id: d.id,
          name: d.name,
          role: d.role,
          hop: d.hop,
          impactScore: d.impactScore,
          x: d.x ?? cx,
          y: d.y ?? cy,
        });
      })
      .on('mouseleave', () => {
        setHoveredNode(null);
      });

    // Outer halo ring on affected nodes
    nodeElements
      .filter((d) => d.hop <= 2)
      .append('circle')
      .attr('r', (d) => (d.hop === 0 ? 31 : 25))
      .attr('fill', 'none')
      .attr('stroke', (d) =>
        d.hop === 0 ? '#f43f5e' : d.hop === 1 ? '#fb7185' : '#fbbf24'
      )
      .attr('stroke-width', (d) => (d.hop === 0 ? 2 : 1.2))
      .attr('stroke-opacity', (d) => (d.hop === 0 ? 0.75 : 0.45))
      .attr('class', (d) => (d.hop === 0 ? 'animate-ping' : ''));

    // Main node circle
    nodeElements
      .append('circle')
      .attr('class', 'd3-node-body')
      .attr('r', (d) => (d.hop === 0 ? 24 : d.hop <= 2 ? 20 : 17))
      .attr('fill', (d) => {
        if (d.hop === 0) return 'rgba(136, 19, 55, 0.92)';
        if (d.hop === 1) return 'rgba(159, 18, 57, 0.65)';
        if (d.hop === 2) return 'rgba(120, 53, 15, 0.65)';
        return palette.safeFill;
      })
      .attr('stroke', (d) => {
        if (d.hop === 0) return '#fda4af';
        if (d.hop === 1) return '#fb7185';
        if (d.hop === 2) return '#fbbf24';
        return palette.safeStroke;
      })
      .attr('stroke-width', (d) => (d.hop === 0 ? 2.4 : 1.6))
      .style('filter', (d) =>
        d.hop === 0
          ? 'drop-shadow(0 0 12px rgba(244, 63, 94, 0.7))'
          : d.hop === 1
          ? 'drop-shadow(0 0 8px rgba(251, 113, 133, 0.45))'
          : 'none'
      );

    // Hop / Impact score inside circle
    nodeElements
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .attr('fill', '#ffffff')
      .attr('font-size', (d) => (d.hop === 0 ? '10px' : '9px'))
      .attr('font-weight', '700')
      .attr('font-family', 'JetBrains Mono, monospace')
      .style('pointer-events', 'none')
      .text((d) =>
        d.hop === 0 ? 'ROOT' : d.hop <= 2 ? `${d.impactScore}%` : 'SAFE'
      );

    // Service name pill label below node
    nodeElements
      .append('text')
      .attr('y', (d) => (d.hop === 0 ? 38 : 32))
      .attr('text-anchor', 'middle')
      .attr('fill', (d) => (d.hop <= 2 ? '#f8fafc' : '#94a3b8'))
      .attr('font-size', '10px')
      .attr('font-weight', (d) => (d.hop === 0 ? '700' : '600'))
      .attr('font-family', 'JetBrains Mono, monospace')
      .style('pointer-events', 'none')
      .text((d) => d.name);

    // Live metric sub-label updated in separate effect
    nodeElements
      .append('text')
      .attr('class', 'd3-node-metric')
      .attr('y', (d) => (d.hop === 0 ? 50 : 44))
      .attr('text-anchor', 'middle')
      .attr('fill', '#94a3b8')
      .attr('font-size', '8.5px')
      .attr('font-family', 'JetBrains Mono, monospace')
      .style('pointer-events', 'none')
      .text('');

    // Force-directed radial simulation
    const simulation = d3
      .forceSimulation<BlastNode>(simNodes)
      .force(
        'link',
        d3
          .forceLink<BlastNode, BlastLink>(simLinks)
          .id((d) => d.id)
          .distance((d) => (d.isCascadePath ? 95 : 130))
          .strength(0.28)
      )
      .force(
        'radial',
        d3
          .forceRadial<BlastNode>(
            (d) => d.ringRadius,
            cx,
            cy
          )
          .strength((d) => (d.hop === 0 ? 1.0 : 0.85))
      )
      .force('collide', d3.forceCollide<BlastNode>(44).strength(0.95))
      .force('charge', d3.forceManyBody<BlastNode>().strength(-140));

    // Drag behavior
    const dragHandler = d3
      .drag<SVGGElement, BlastNode>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.25).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = Math.max(48, Math.min(width - 48, event.x));
        d.fy = Math.max(48, Math.min(height - 54, event.y));
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    nodeElements.call(dragHandler);

    simulation.on('tick', () => {
      linkPaths.attr('d', (d) => {
        const s = d.source as BlastNode;
        const t = d.target as BlastNode;
        const sx = s.x ?? cx;
        const sy = s.y ?? cy;
        const tx = t.x ?? cx;
        const ty = t.y ?? cy;
        const dx = tx - sx;
        const dy = ty - sy;
        const dr = Math.sqrt(dx * dx + dy * dy) * 1.45;
        return `M${sx},${sy}A${dr},${dr} 0 0,1 ${tx},${ty}`;
      });

      nodeElements.attr(
        'transform',
        (d) => `translate(${d.x ?? cx}, ${d.y ?? cy})`
      );
    });

    // Warm up quickly for crisp initial positioning
    simulation.alpha(0.9).restart();

    return () => {
      simulation.stop();
    };
  }, [blast, palette]);

  // Lightweight live metric label update without restarting force simulation
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    d3.select(svgEl)
      .selectAll<SVGTextElement, BlastNode>('text.d3-node-metric')
      .text((d) => {
        const sw = stats[d.id];
        if (!sw) return '';
        const z = sw.current_zscore;
        return `${sw.ewma_latency.toFixed(0)}ms · ${z >= 0 ? '+' : ''}${z.toFixed(1)}σ`;
      })
      .attr('fill', (d) => {
        const sw = stats[d.id];
        if (!sw) return '#94a3b8';
        return Math.abs(sw.current_zscore) > 3 ? '#fb7185' : '#94a3b8';
      });
  }, [stats]);

  const hasChaosOnTarget = activeChaos.some(
    (c) => c.serviceIndex === targetServiceId
  );

  return (
    <section className="space-y-3 pt-2">
      {/* Section Header */}
      <div
        className={`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 border-b pb-3 ${
          isGlass ? 'border-white/15' : 'border-slate-800/90'
        }`}
      >
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Radar
              className={`h-4 w-4 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`}
            />
            <span>Predicted Incident Blast Radius (D3 Force-Radial Graph)</span>
          </h2>
          <p className="text-xs text-slate-400">
            Downstream dependency propagation model computing 1-hop direct and 2-hop cascading failure impact across microservices.
          </p>
        </div>

        {/* Target / Incident Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {activeIncidents.length > 0 && (
            <select
              aria-label="Select active incident for blast radius"
              value={
                selectedIncidentId === -1
                  ? 'preview'
                  : String(activeSelectedIncident?.incident_id ?? '')
              }
              onChange={(e) => {
                soundFX.playClick(780);
                if (e.target.value === 'preview') {
                  setSelectedIncidentId(-1);
                } else {
                  setSelectedIncidentId(Number(e.target.value));
                }
              }}
              className={`text-xs font-mono rounded-lg px-2.5 py-1.5 focus:outline-none ${
                isGlass
                  ? 'glass-well border-white/15 bg-slate-900/70 text-rose-200 focus:border-sky-300/60'
                  : 'bg-slate-900 border border-rose-800/60 text-rose-200 focus:border-cyan-500'
              }`}
            >
              {activeIncidents.map((inc) => (
                <option key={inc.incident_id} value={inc.incident_id}>
                  Active #{inc.incident_id} · {inc.primary_service} (
                  {IncidentSeverity[inc.severity]?.replace('SEV_', '')})
                </option>
              ))}
              <option value="preview">What-If Service Preview...</option>
            </select>
          )}

          <select
            aria-label="Preview blast radius for microservice"
            value={targetServiceId}
            onChange={(e) => {
              soundFX.playClick(780);
              setSelectedIncidentId(-1);
              setPreviewServiceId(Number(e.target.value));
            }}
            className={`text-xs font-mono rounded-lg px-2.5 py-1.5 focus:outline-none ${
              isGlass
                ? 'glass-well border-white/15 bg-slate-900/70 text-slate-200 focus:border-sky-300/60'
                : 'bg-slate-900 border border-slate-800 text-slate-200 focus:border-cyan-500'
            }`}
          >
            {SERVICES_CONFIG.map((s) => (
              <option key={s.id} value={s.id}>
                Origin: {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Blast Radius Card */}
      <div
        className={`rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 ${
          isGlass
            ? 'glass-panel glass-blurred-frame'
            : 'border border-slate-800/90 bg-gradient-to-b from-slate-900/85 to-slate-950 shadow-xl'
        }`}
      >
        {/* Left: Interactive D3 Force-Radial SVG */}
        <div
          className={`lg:col-span-7 relative p-3 flex items-center justify-center border-b lg:border-b-0 lg:border-r min-h-[460px] ${
            isGlass ? 'border-white/10' : 'border-slate-800/80'
          }`}
        >
          <div className="absolute top-3 left-4 text-[10px] font-mono text-slate-400 flex items-center gap-1.5 z-10 select-none">
            <Crosshair className="h-3 w-3 text-rose-400" />
            <span>
              EPICENTER: <strong className="text-white">{targetService.name}</strong> · DRAG OR CLICK NODE
            </span>
          </div>

          <svg
            ref={svgRef}
            viewBox="0 0 660 520"
            className="w-full h-full max-h-[480px] select-none"
          />

          {/* Floating D3 Hover Tooltip */}
          {hoveredNode && (
            <div
              className={`pointer-events-none absolute bottom-3 left-4 right-4 sm:right-auto sm:max-w-xs rounded-lg p-2.5 text-xs font-mono z-20 ${
                isGlass
                  ? 'glass-bar border border-white/20'
                  : 'bg-slate-950/95 border border-slate-700 shadow-xl'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-white">{hoveredNode.name}</span>
                <span
                  className={`text-[10px] font-bold ${
                    hoveredNode.hop === 0
                      ? 'text-rose-400'
                      : hoveredNode.hop === 1
                      ? 'text-rose-300'
                      : hoveredNode.hop === 2
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {hoveredNode.hop === 0
                    ? 'ORIGIN (100%)'
                    : hoveredNode.hop <= 2
                    ? `HOP ${hoveredNode.hop} (${hoveredNode.impactScore}% RISK)`
                    : 'OUTSIDE BLAST'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 font-sans mt-0.5">
                {hoveredNode.role}
              </p>
            </div>
          )}
        </div>

        {/* Right: Predicted Impact Breakdown & D3 Coverage Gauge */}
        <div className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-4 relative z-10">
          <div className="space-y-4">
            {/* Top D3 Arc Gauge + Summary */}
            <div
              className={`rounded-xl p-3.5 flex items-center gap-4 ${
                isGlass
                  ? 'glass-well border-white/12'
                  : 'bg-slate-950/70 border border-slate-800/80'
              }`}
            >
              <svg
                ref={gaugeRef}
                width={104}
                height={104}
                className="shrink-0"
                aria-label={`Predicted blast radius ${coveragePct}%`}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Predicted Cluster Exposure
                </div>
                <div className="text-sm font-bold text-white font-mono truncate">
                  {targetService.name}
                </div>
                <p className="text-xs text-slate-300 leading-snug">
                  {blast.affectedNodes.length === 1
                    ? 'Isolated edge/leaf service. No downstream microservices depend on this node.'
                    : `Failure impacts ${blast.affectedNodes.length} of ${SERVICES_CONFIG.length} microservices across ${
                        blast.transitiveNodes.length > 0 ? '2 cascade tiers' : '1 direct tier'
                      }.`}
                </p>
              </div>
            </div>

            {/* Active Incident Banner if viewing a real incident */}
            {activeSelectedIncident && selectedIncidentId !== -1 && (
              <div
                className={`rounded-xl p-3 flex items-center justify-between gap-2 ${
                  isGlass
                    ? 'glass-panel-alert border-rose-400/35'
                    : 'bg-rose-950/40 border border-rose-700/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-rose-200">
                    <ShieldAlert className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    <span>
                      Incident #{activeSelectedIncident.incident_id} Active
                    </span>
                    {activeSelectedIncident.is_cascading_failure && (
                      <Flame className="h-3 w-3 text-amber-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-rose-200/80 truncate mt-0.5">
                    {activeSelectedIncident.summary}
                  </p>
                </div>
                <button
                  onClick={() => {
                    soundFX.playClick(850);
                    onSelectIncident(activeSelectedIncident);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/40 hover:bg-rose-500/60 border border-rose-300/30 text-[11px] font-mono font-semibold text-white shrink-0 flex items-center gap-1 transition-colors"
                >
                  RCA <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            )}

            {/* Hop-by-Hop Breakdown */}
            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-white/10 pb-1">
                <span>CASCADE TIER BREAKDOWN</span>
                <span>AFFECTED SERVICES</span>
              </div>

              {/* Hop 0 */}
              <div className="flex items-start justify-between gap-2">
                <span className="text-rose-300 font-semibold shrink-0">
                  Hop 0 · Origin
                </span>
                <span className="text-right text-slate-100">
                  {targetService.name}
                </span>
              </div>

              {/* Hop 1 */}
              <div className="flex items-start justify-between gap-2">
                <span className="text-rose-400/90 shrink-0">
                  Hop 1 · Direct ({blast.directNodes.length})
                </span>
                <span className="text-right text-slate-200">
                  {blast.directNodes.length > 0
                    ? blast.directNodes.map((n) => n.name).join(', ')
                    : 'None'}
                </span>
              </div>

              {/* Hop 2 */}
              <div className="flex items-start justify-between gap-2">
                <span className="text-amber-300/90 shrink-0">
                  Hop 2 · Transitive ({blast.transitiveNodes.length})
                </span>
                <span className="text-right text-slate-200">
                  {blast.transitiveNodes.length > 0
                    ? blast.transitiveNodes.map((n) => n.name).join(', ')
                    : 'None'}
                </span>
              </div>

              {/* Unaffected */}
              <div className="flex items-start justify-between gap-2">
                <span className="text-emerald-400/85 shrink-0">
                  Isolated · Safe ({blast.safeNodes.length})
                </span>
                <span className="text-right text-slate-400">
                  {blast.safeNodes.length > 0
                    ? blast.safeNodes.map((n) => n.name).join(', ')
                    : 'None (Full Cluster Impact)'}
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Simulation Action */}
          <div
            className={`pt-3 border-t flex items-center justify-between gap-2 ${
              isGlass ? 'border-white/10' : 'border-slate-800/80'
            }`}
          >
            <span className="text-[11px] font-mono text-slate-400">
              {hasChaosOnTarget
                ? 'Active fault on origin node'
                : 'Simulate predicted blast'}
            </span>
            {hasChaosOnTarget ? (
              <button
                onClick={() => {
                  soundFX.playHealChime();
                  onClearFault(targetServiceId);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  isGlass
                    ? 'text-emerald-200 bg-emerald-500/20 border border-emerald-400/35 hover:bg-emerald-500/30 backdrop-blur-md'
                    : 'text-emerald-300 bg-emerald-950/50 border border-emerald-800/70 hover:bg-emerald-900/60'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Restore {targetService.name}
              </button>
            ) : (
              <button
                onClick={() => {
                  soundFX.playCascadeWarning();
                  onInjectFault(targetServiceId, 'full_outage');
                  setSelectedIncidentId(null);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  isGlass
                    ? 'text-rose-100 bg-rose-500/35 border border-rose-300/35 hover:bg-rose-500/50 backdrop-blur-md shadow-[0_0_16px_rgba(244,63,94,0.25)]'
                    : 'text-rose-200 bg-rose-700/80 border border-rose-600 hover:bg-rose-600'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                Simulate Outage on {targetService.name}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
