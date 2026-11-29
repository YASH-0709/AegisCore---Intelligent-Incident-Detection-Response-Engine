import React, { useState, useRef, useEffect } from 'react';
import { StatisticalWindow, Incident, IncidentStatus, IncidentSeverity } from '../types/engine';
import { SERVICES_CONFIG, C_SOURCE_CODE } from '../engine/constants';
import { Terminal, Code2, Copy, Check, Send, Sparkles } from 'lucide-react';
import { soundFX } from '../utils/soundEffects';

import { ThemeMode } from './Header';

interface TerminalCLIProps {
  stats: StatisticalWindow[];
  incidents: Incident[];
  onUpdateStatus: (incidentId: number, status: IncidentStatus) => void;
  onReset: () => void;
  theme?: ThemeMode;
}

type CliStep = 'idle' | 'awaiting_incident_id_for_status' | 'awaiting_new_status' | 'awaiting_incident_id_for_inspect';

export const TerminalCLI: React.FC<TerminalCLIProps> = ({
  stats,
  incidents,
  onUpdateStatus,
  onReset,
  theme = 'cyber',
}) => {
  const isGlass = theme === 'glass';
  const [activeSubTab, setActiveSubTab] = useState<'cli' | 'code'>('cli');
  const [inputVal, setInputVal] = useState<string>('');
  const [cliStep, setCliStep] = useState<CliStep>('idle');
  const [tempTargetId, setTempTargetId] = useState<number | null>(null);
  const [inspectOutput, setInspectOutput] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  const handleCopyCode = () => {
    soundFX.playClick(900);
    navigator.clipboard.writeText(C_SOURCE_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCommand = (cmd: string) => {
    const trimmed = cmd.trim();
    if (!trimmed) return;
    soundFX.playClick(700);

    if (cliStep === 'idle') {
      if (trimmed === '1') {
        setCliStep('awaiting_incident_id_for_status');
        setInspectOutput(null);
      } else if (trimmed === '2') {
        setCliStep('awaiting_incident_id_for_inspect');
        setInspectOutput(null);
      } else if (trimmed === '3') {
        // Refresh
        setInspectOutput('>>> DASHBOARD REFRESHED AT ' + new Date().toLocaleTimeString());
      } else if (trimmed === '4') {
        soundFX.playHealChime();
        onReset();
        setInspectOutput('>>> KERNEL STATISTICAL BUFFERS FLUSHED & RESET.');
      } else {
        setInspectOutput(`>>> ERR: UNKNOWN COMMAND "${trimmed}". VALID OPTIONS: 1, 2, 3, 4.`);
      }
    } else if (cliStep === 'awaiting_incident_id_for_status') {
      const id = parseInt(trimmed, 10);
      const exists = incidents.find((i) => i.incident_id === id);
      if (exists) {
        setTempTargetId(id);
        setCliStep('awaiting_new_status');
      } else {
        setInspectOutput(`>>> ERR: INCIDENT ID #${id} NOT FOUND IN POOL.`);
        setCliStep('idle');
      }
    } else if (cliStep === 'awaiting_new_status') {
      const choice = parseInt(trimmed, 10);
      if (tempTargetId !== null) {
        if (choice === 1) {
          onUpdateStatus(tempTargetId, IncidentStatus.INCIDENT_ACKNOWLEDGED);
          setInspectOutput(`>>> SUCCESS: INCIDENT #${tempTargetId} STATE -> ACKNOWLEDGED.`);
        } else if (choice === 2) {
          onUpdateStatus(tempTargetId, IncidentStatus.INCIDENT_INVESTIGATING);
          setInspectOutput(`>>> SUCCESS: INCIDENT #${tempTargetId} STATE -> INVESTIGATING.`);
        } else if (choice === 3) {
          soundFX.playHealChime();
          onUpdateStatus(tempTargetId, IncidentStatus.INCIDENT_RESOLVED);
          setInspectOutput(`>>> SUCCESS: INCIDENT #${tempTargetId} STATE -> RESOLVED.`);
        } else {
          setInspectOutput('>>> ERR: INVALID CHOICE (CHOOSE 1, 2, OR 3).');
        }
      }
      setCliStep('idle');
      setTempTargetId(null);
    } else if (cliStep === 'awaiting_incident_id_for_inspect') {
      const id = parseInt(trimmed, 10);
      const inc = incidents.find((i) => i.incident_id === id);
      if (inc) {
        setInspectOutput(
          `--- INCIDENT #${inc.incident_id} DEEP TELEMETRIC RCA ---\nTarget: ${inc.primary_service} | Severity: ${IncidentSeverity[inc.severity]} | Status: ${inc.status}\nCorrelated Log Count: ${inc.event_count} events | Cascade Propagation: ${inc.is_cascading_failure ? 'YES (CRITICAL)' : 'NO (ISOLATED)'}\n\n[INCIDENT SUMMARY]\n${inc.summary}\n\n[AI ROOT CAUSE HYPOTHESIS]\n${inc.root_cause_hypothesis}`
        );
      } else {
        setInspectOutput(`>>> ERR: INCIDENT #${id} NOT FOUND.`);
      }
      setCliStep('idle');
    }

    setInputVal('');
  };

  const pad = (str: string, len: number) => {
    return str.padEnd(len, ' ').slice(0, len);
  };

  return (
    <div className="space-y-4">
      {/* Sub-Tabs: CLI Emulator vs C Source Code */}
      <div
        className={`flex items-center justify-between border-b pb-3 ${
          isGlass ? 'border-white/15' : 'border-slate-800'
        }`}
      >
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2 font-mono">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <span>Interactive C-CLI Terminal &amp; Kernel Architecture</span>
          </h2>
          <p className="text-xs text-slate-400">
            Real-time ANSI TTY interface mimicking POSIX thread console operator workflow.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              soundFX.playClick(800);
              setActiveSubTab('cli');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg transition-all ${
              activeSubTab === 'cli'
                ? isGlass
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35 font-bold backdrop-blur-md shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                  : 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/80 font-bold shadow-md shadow-emerald-950/40'
                : isGlass
                ? 'glass-well text-slate-300 border-white/15 hover:text-white'
                : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
            }`}
          >
            <Terminal className="h-3.5 w-3.5 text-emerald-400" />
            CLI Terminal TTY
          </button>
          <button
            onClick={() => {
              soundFX.playClick(800);
              setActiveSubTab('code');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg transition-all ${
              activeSubTab === 'code'
                ? isGlass
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35 font-bold backdrop-blur-md shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                  : 'bg-cyan-950/80 text-cyan-300 border border-cyan-700/80 font-bold shadow-md shadow-cyan-950/40'
                : isGlass
                ? 'glass-well text-slate-300 border-white/15 hover:text-white'
                : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
            }`}
          >
            <Code2 className="h-3.5 w-3.5 text-cyan-400" />
            POSIX C Source
          </button>
        </div>
      </div>

      {activeSubTab === 'cli' ? (
        /* Authentic ANSI / Terminal Window with CRT Curve Glass effect */
        <div
          className={`rounded-xl overflow-hidden font-mono text-xs relative ${
            isGlass
              ? 'glass-panel glass-blurred-frame'
              : 'border border-emerald-900/50 bg-[#020d08] shadow-2xl'
          }`}
        >
          {/* Subtle CRT Phosphor Scanline Overlay inside terminal */}
          <div className="absolute inset-0 bg-gradient-to-b from-emerald-500/5 via-transparent to-black/35 pointer-events-none" />

          {/* Terminal Window Header Bar */}
          <div
            className={`relative z-10 flex items-center justify-between px-4 py-2.5 border-b text-slate-400 select-none ${
              isGlass
                ? 'bg-white/[0.04] border-white/12'
                : 'bg-slate-950/90 border-emerald-900/40'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-rose-500/80 inline-block shadow-sm shadow-rose-500/50"></span>
              <span className="h-3 w-3 rounded-full bg-amber-500/80 inline-block shadow-sm shadow-amber-500/50"></span>
              <span className="h-3 w-3 rounded-full bg-emerald-500/80 inline-block shadow-sm shadow-emerald-500/50"></span>
              <span className="ml-2 text-[11px] text-emerald-300 font-bold">
                operator@aegis-core-node01: ~/bin/engine_operator [tty1]
              </span>
            </div>
            <span className="text-[10px] text-emerald-400/80 font-bold">
              POSIX · VT100 · 80x24
            </span>
          </div>

          {/* Terminal Body with glowing phosphor green font */}
          <div className="relative z-10 p-4 text-emerald-400 overflow-x-auto space-y-3 min-h-[470px]">
            <pre className="text-[11.5px] leading-relaxed text-emerald-400 selection:bg-emerald-900/80" style={{ textShadow: '0 0 6px rgba(16, 185, 129, 0.4)' }}>
{`=====================================================================================================
                  REAL-TIME INTELLIGENT INCIDENT DETECTION & RESPONSE ENGINE                        
=====================================================================================================
Active System Baseline Monitoring (EWMA α=0.20):
${SERVICES_CONFIG.map((s) => {
  const sw = stats[s.id];
  return ` [${pad(s.name, 20)}] -> Mean Latency: ${sw ? sw.mean_latency.toFixed(1).padStart(6, ' ') : '   0.0'}ms | EWMA: ${sw ? sw.ewma_latency.toFixed(1).padStart(6, ' ') : '   0.0'}ms | StdDev: ${sw ? sw.stddev_latency.toFixed(1).padStart(5, ' ') : '  0.0'}`;
}).join('\n')}

-----------------------------------------------------------------------------------------------------
INCIDENT DASHBOARD (${incidents.length} Total Incidents Tracked)
-----------------------------------------------------------------------------------------------------
${pad("ID", 6)} | ${pad("Service", 18)} | ${pad("Severity", 10)} | ${pad("Status", 14)} | ${pad("Events", 8)} | ${pad("Cascade?", 8)}
-----------------------------------------------------------------------------------------------------
${
  incidents.length > 0
    ? incidents
        .map((inc) => {
          return `#${pad(inc.incident_id.toString(), 5)} | ${pad(
            inc.primary_service,
            18
          )} | ${pad(IncidentSeverity[inc.severity], 10)} | ${pad(
            inc.status,
            14
          )} | ${pad(inc.event_count.toString(), 8)} | ${pad(
            inc.is_cascading_failure ? 'YES' : 'NO',
            8
          )}`;
        })
        .join('\n')
    : '  (No active incidents in queue - Baseline statistical distribution is nominal)'
}
=====================================================================================================
OPERATOR COMMANDS: [1] Update Status | [2] Inspect Incident | [3] Refresh | [4] Exit / Reset
=====================================================================================================`}
            </pre>

            {/* Inspect / Output banner if present */}
            {inspectOutput && (
              <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-600/60 text-emerald-300 whitespace-pre-wrap shadow-inner" style={{ textShadow: '0 0 5px rgba(52, 211, 153, 0.4)' }}>
                {inspectOutput}
              </div>
            )}

            {/* Interactive Prompt Line with blinking cursor */}
            <div className="pt-3 border-t border-emerald-950 flex items-center gap-2 text-white">
              <span className="text-emerald-300 font-bold shrink-0">
                {cliStep === 'idle' && 'operator@aegis-core:~$ Select Action [1-4] >'}
                {cliStep === 'awaiting_incident_id_for_status' &&
                  'operator@aegis-core:~$ Enter Incident ID >'}
                {cliStep === 'awaiting_new_status' &&
                  'operator@aegis-core:~$ Select Status (1-ACK, 2-INVESTIGATING, 3-RESOLVED) >'}
                {cliStep === 'awaiting_incident_id_for_inspect' &&
                  'operator@aegis-core:~$ Enter Incident ID to inspect >'}
              </span>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCommand(inputVal);
                }}
                className="flex-1 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder={
                    cliStep === 'idle'
                      ? 'Type 1, 2, 3, or 4 and press Enter...'
                      : 'Type number and press Enter...'
                  }
                  autoFocus
                  className="flex-1 bg-transparent border-none text-emerald-200 focus:outline-none font-mono text-xs placeholder-emerald-900"
                />
                <span className="text-emerald-400 font-bold animate-cursor">█</span>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded bg-emerald-900/60 border border-emerald-700 text-xs text-emerald-300 hover:bg-emerald-800 transition-colors flex items-center gap-1"
                >
                  <Send className="h-3 w-3" />
                  <span>Exec</span>
                </button>
              </form>
            </div>

            {/* Quick Action Shortcut Keys */}
            <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] text-emerald-600 border-t border-emerald-950/80">
              <span className="text-emerald-600 font-bold">TTY Shortcuts:</span>
              <button
                onClick={() => handleCommand('1')}
                className="px-2 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-800/60 text-emerald-300 transition-colors"
              >
                [1] Update Status
              </button>
              <button
                onClick={() => handleCommand('2')}
                className="px-2 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-800/60 text-emerald-300 transition-colors"
              >
                [2] Inspect Incident
              </button>
              <button
                onClick={() => handleCommand('3')}
                className="px-2 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-800/60 text-emerald-300 transition-colors"
              >
                [3] Refresh TTY
              </button>
              <button
                onClick={() => handleCommand('4')}
                className="px-2 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-800/60 text-emerald-300 transition-colors"
              >
                [4] Reset Engine
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* C Source Code Viewer */
        <div
          className={`rounded-xl p-4 space-y-3 font-mono text-xs ${
            isGlass
              ? 'glass-panel glass-blurred-frame'
              : 'border border-slate-800 bg-slate-950 shadow-xl'
          }`}
        >
          <div
            className={`relative z-10 flex items-center justify-between border-b pb-3 ${
              isGlass ? 'border-white/15' : 'border-slate-800'
            }`}
          >
            <div>
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Code2 className={`h-4 w-4 ${isGlass ? 'text-sky-300' : 'text-cyan-400'}`} />
                engine_main.c (POSIX Multi-Threaded C Kernel)
              </span>
              <p className="text-[11px] text-slate-400 font-sans mt-0.5">
                Full native implementation featuring circular queue, pthread mutexes, EWMA statistical decay, and dynamic dependency blast-radius correlation.
              </p>
            </div>

            <button
              onClick={handleCopyCode}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-200 text-xs transition-colors border ${
                isGlass
                  ? 'glass-well border-white/15 hover:bg-white/15'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied to Clipboard
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-cyan-400" />
                  Copy C Code
                </>
              )}
            </button>
          </div>

          <div
            className={`relative z-10 max-h-[520px] overflow-y-auto rounded-xl p-4 text-slate-200 border ${
              isGlass
                ? 'glass-well border-white/10'
                : 'bg-slate-900/80 border-slate-800 text-slate-300'
            }`}
          >
            <pre className="text-xs leading-relaxed font-mono">
              <code>{C_SOURCE_CODE}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
