import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Search } from 'lucide-react';

const VIEW_W = 700;
const VIEW_H = 380;

function layoutTree(root) {
  if (!root) return { nodes: [], edges: [] };
  const nodes = [];
  const edges = [];

  function traverse(node, depth, minX, maxX, parentPos = null) {
    if (!node) return;
    const x = (minX + maxX) / 2;
    const y = 46 + depth * 68;
    const pos = { val: node.val, x, y };
    nodes.push(pos);
    if (parentPos) {
      edges.push({ from: parentPos, to: pos });
    }
    traverse(node.left, depth + 1, minX, x, pos);
    traverse(node.right, depth + 1, x, maxX, pos);
  }

  traverse(root, 0, 30, VIEW_W - 30);
  return { nodes, edges };
}

export default function BstCanvas({ bstState, onUpdateBst, step }) {
  const [newVal, setNewVal] = useState('');
  const [targetInput, setTargetInput] = useState(String(bstState?.searchTarget ?? 35));

  const bstSnapshot = step?.bst || {};
  const { nodes, edges } = useMemo(() => layoutTree(bstSnapshot.tree), [bstSnapshot.tree]);
  const activeVal = bstSnapshot.activeVal;
  const searchTarget = bstState?.searchTarget ?? 35;

  const handleInsert = () => {
    const parsed = parseInt(newVal, 10);
    if (!Number.isFinite(parsed)) return;
    const current = bstState?.values || [];
    if (!current.includes(parsed)) {
      onUpdateBst({ ...bstState, values: [...current, parsed] });
    }
    setNewVal('');
  };

  const handleTargetApply = () => {
    const parsed = parseInt(targetInput, 10);
    if (!Number.isFinite(parsed)) return;
    onUpdateBst({ ...bstState, searchTarget: parsed });
  };

  const handleRandomTree = () => {
    const set = new Set();
    while (set.size < 9) {
      set.add(Math.floor(Math.random() * 89) + 10);
    }
    const vals = Array.from(set);
    const pick = vals[Math.floor(Math.random() * vals.length)];
    setTargetInput(String(pick));
    onUpdateBst({ values: vals, searchTarget: pick });
  };

  return (
    <div className="visual-module bst-module flex flex-col h-full gap-3">
      {/* Controls */}
      <div className="viz-toolbar flex flex-wrap items-center gap-2 px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg">
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            value={newVal}
            onChange={(e) => setNewVal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleInsert()}
            placeholder="Insert #"
            className="w-24 bg-[#090d16] border border-slate-700/80 focus:border-cyan-400 rounded-md px-2.5 py-1 text-xs font-mono text-slate-200 outline-none"
          />
          <button
            type="button"
            onClick={handleInsert}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Insert
          </button>
        </div>

        <div className="flex items-center gap-1.5 ml-2">
          <span className="text-[11px] text-slate-400">Search:</span>
          <input
            type="number"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleTargetApply()}
            className="w-20 bg-[#090d16] border border-slate-700/80 focus:border-emerald-400 rounded-md px-2 py-1 text-xs font-mono text-emerald-300 outline-none"
          />
          <button
            type="button"
            onClick={handleTargetApply}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            Probe
          </button>
        </div>

        <button
          type="button"
          onClick={handleRandomTree}
          className="ml-auto flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New Tree
        </button>
      </div>

      {/* SVG Canvas */}
      <div className="viz-surface tree-surface relative flex-1 min-h-[260px] bg-[#0b101b] bg-dot-grid border border-slate-800/80 rounded-xl overflow-hidden">
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="w-full h-full">
          {edges.map((ed, idx) => (
            <g key={`${ed.from.val}-${ed.to.val}-${idx}`}>
              <line
                x1={ed.from.x}
                y1={ed.from.y}
                x2={ed.to.x}
                y2={ed.to.y}
                stroke="#334155"
                strokeWidth={3}
                className="tree-edge-shadow"
              />
              <line
                x1={ed.from.x}
                y1={ed.from.y}
                x2={ed.to.x}
                y2={ed.to.y}
                stroke="#64748b"
                strokeOpacity="0.65"
                strokeWidth={1}
              />
            </g>
          ))}

          {nodes.map((node) => {
            const isActive = activeVal === node.val;
            const isTarget = searchTarget === node.val && isActive;

            return (
              <g key={node.val} transform={`translate(${node.x}, ${node.y})`}>
                {isActive && (
                  <circle
                    r={25}
                    fill="none"
                    stroke={isTarget ? '#10b981' : '#f59e0b'}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    className="tree-node-pulse"
                  />
                )}
                <circle
                  r={19}
                  fill={isTarget ? '#064e3b' : isActive ? '#451a03' : '#0f172a'}
                  stroke={isTarget ? '#10b981' : isActive ? '#f59e0b' : '#38bdf8'}
                  strokeWidth={2.2}
                  className={`tree-node-core${isActive ? ' is-active' : ''}`}
                />
                <ellipse cx="-6.5" cy="-8" rx="7" ry="4" fill="white" opacity="0.16" pointerEvents="none" />
                <text
                  y={4}
                  textAnchor="middle"
                  className="font-mono text-[12px] font-bold fill-slate-100"
                >
                  {node.val}
                </text>
              </g>
            );
          })}

          {nodes.length === 0 && (
            <text
              x={VIEW_W / 2}
              y={VIEW_H / 2}
              textAnchor="middle"
              className="fill-slate-500 text-[13px]"
            >
              Step forward to watch BST nodes allocate and link!
            </text>
          )}
        </svg>

        <div className="absolute bottom-2.5 left-3 text-[11px] font-mono text-slate-400 bg-[#0b101b]/85 px-2.5 py-1 rounded border border-slate-800">
          Values: [{(bstState?.values || []).join(', ')}] · Search Target: {searchTarget}
        </div>
      </div>
    </div>
  );
}
