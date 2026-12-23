import React from 'react';
import { Activity, Layers, Terminal, Variable } from 'lucide-react';

function formatVal(v) {
  if (v === null) return 'null';
  if (v === undefined) return 'undefined';
  if (typeof v === 'object') {
    try {
      const str = JSON.stringify(v);
      return str.length > 72 ? str.slice(0, 69) + '...' : str;
    } catch {
      return String(v);
    }
  }
  return String(v);
}

export default function InspectorPanel({ step }) {
  const callStack = step?.callStack || [];
  const variables = step?.variables || {};
  const logs = step?.logs || [];
  const metrics = step?.metrics || { comparisons: 0, writes: 0, accesses: 0, depth: 0 };

  const varEntries = Object.entries(variables).filter(
    ([k]) => !k.startsWith('__') && typeof variables[k] !== 'function'
  );

  return (
    <div className="inspector-shell flex flex-col h-full gap-3 overflow-hidden">
      {/* Metrics Strip */}
      <div className="grid grid-cols-4 gap-2 shrink-0">
        {[
          { label: 'Checks', value: metrics.comparisons, color: 'text-amber-300' },
          { label: 'Writes', value: metrics.writes, color: 'text-rose-300' },
          { label: 'Reads', value: metrics.accesses, color: 'text-cyan-300' },
          { label: 'Depth', value: metrics.depth, color: 'text-violet-300' },
        ].map((m) => (
          <div
            key={m.label}
            className="inspector-metric px-2.5 py-2 bg-[#0c111d] border border-slate-800/90 rounded-lg text-center"
          >
            <div className="text-[10px] uppercase tracking-wider text-slate-500">{m.label}</div>
            <div className={`text-sm font-mono font-semibold ${m.color}`}>{m.value}</div>
          </div>
        ))}
      </div>

      {/* Call Stack */}
      <div className="inspector-card flex flex-col bg-[#0c111d] border border-slate-800/90 rounded-xl overflow-hidden shrink-0 max-h-[190px]">
        <div className="flex items-center justify-between px-3 py-2 bg-[#0f1626] border-b border-slate-800/80">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Layers className="w-3.5 h-3.5 text-violet-400" />
            Call Stack
          </span>
          <span className="text-[10px] font-mono text-slate-400">{callStack.length} frame(s)</span>
        </div>
        <div className="p-2 overflow-y-auto space-y-1.5">
          {callStack.length === 0 ? (
            <div className="text-xs text-slate-500 px-1 py-2 font-mono">(global module scope)</div>
          ) : (
            [...callStack].reverse().map((frame, idx) => (
              <div
                key={`${frame.name}-${idx}`}
                className={`px-2.5 py-1.5 rounded-md border font-mono text-xs ${
                  idx === 0
                    ? 'bg-violet-950/40 border-violet-500/40 text-violet-200'
                    : 'bg-[#090d16] border-slate-800 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{frame.name}()</span>
                  <span className="text-[10px] text-slate-500">line {frame.line}</span>
                </div>
                {frame.args && Object.keys(frame.args).length > 0 && (
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {Object.entries(frame.args)
                      .slice(0, 4)
                      .map(([k, v]) => `${k}=${formatVal(v)}`)
                      .join(', ')}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Variables Inspector */}
      <div className="inspector-card flex flex-col flex-1 min-h-[140px] bg-[#0c111d] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 bg-[#0f1626] border-b border-slate-800/80">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Variable className="w-3.5 h-3.5 text-cyan-400" />
            Scope Variables
          </span>
          <span className="text-[10px] font-mono text-slate-400">{varEntries.length}</span>
        </div>
        <div className="p-2 overflow-y-auto space-y-1 flex-1">
          {varEntries.length === 0 ? (
            <div className="text-xs text-slate-500 px-1 py-2 font-mono">No active variables yet</div>
          ) : (
            varEntries.map(([k, v]) => (
              <div
                key={k}
                className="flex items-start justify-between gap-2 px-2 py-1 rounded bg-[#090d16]/80 border border-slate-800/70 text-xs font-mono"
              >
                <span className="text-cyan-300 shrink-0">{k}</span>
                <span className="text-slate-200 text-right break-all">{formatVal(v)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Console Output */}
      <div className="inspector-card flex flex-col bg-[#0c111d] border border-slate-800/90 rounded-xl overflow-hidden shrink-0 max-h-[125px]">
        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0f1626] border-b border-slate-800/80 text-xs font-semibold text-slate-200">
          <Terminal className="w-3.5 h-3.5 text-emerald-400" />
          Console
        </div>
        <div className="p-2 overflow-y-auto font-mono text-[11px] space-y-1">
          {logs.length === 0 ? (
            <div className="text-slate-500 flex items-center gap-1.5">
              <Activity className="w-3 h-3" /> Program output appears here
            </div>
          ) : (
            logs.map((line, idx) => (
              <div key={idx} className="text-emerald-300 break-all">
                &gt; {line}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
