import React, { useRef, useState } from 'react';
import { Flag, GitCommitHorizontal, Move, Plus, RotateCcw, Target, Trash2 } from 'lucide-react';
import { DEFAULT_GRAPH_STATE } from '../engine/presets.js';

const VIEW_W = 700;
const VIEW_H = 400;

export default function GraphCanvas({ graphState, onUpdateGraph, step }) {
  const svgRef = useRef(null);
  const [tool, setTool] = useState('drag'); // drag | add-node | add-edge | start | target | delete
  const [draggingId, setDraggingId] = useState(null);
  const [edgeSourceId, setEdgeSourceId] = useState(null);
  const [editingEdge, setEditingEdge] = useState(null); // { id, weight }

  const nodes = graphState?.nodes || [];
  const edges = graphState?.edges || [];
  const startNode = graphState?.startNode || 'A';
  const targetNode = graphState?.targetNode || 'F';

  const algo = step?.graph || {
    dist: {},
    prev: {},
    visited: [],
    frontier: [],
    current: null,
    path: [],
  };

  const visitedSet = new Set(algo.visited || []);
  const frontierIds = new Set(
    (algo.frontier || []).map((item) => (typeof item === 'object' && item ? item.id : item))
  );
  const pathPairs = new Set();
  for (let i = 0; i < (algo.path || []).length - 1; i++) {
    const a = algo.path[i];
    const b = algo.path[i + 1];
    pathPairs.add(`${a}-${b}`);
    pathPairs.add(`${b}-${a}`);
  }

  const getSvgCoords = (e) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    return {
      x: Math.max(28, Math.min(VIEW_W - 28, Math.round(x))),
      y: Math.max(28, Math.min(VIEW_H - 28, Math.round(y))),
    };
  };

  const handleSvgPointerMove = (e) => {
    if (!draggingId) return;
    const { x, y } = getSvgCoords(e);
    const nextNodes = nodes.map((n) => (n.id === draggingId ? { ...n, x, y } : n));
    onUpdateGraph({ ...graphState, nodes: nextNodes }, false);
  };

  const handleSvgPointerUp = () => {
    if (draggingId) {
      setDraggingId(null);
    }
  };

  const handleCanvasClick = (e) => {
    if (tool !== 'add-node') return;
    if (e.target !== svgRef.current) return;
    const { x, y } = getSvgCoords(e);

    // Pick next letter label
    const existing = new Set(nodes.map((n) => n.id));
    let nextLabel = '';
    for (let code = 65; code <= 90; code++) {
      const ch = String.fromCharCode(code);
      if (!existing.has(ch)) {
        nextLabel = ch;
        break;
      }
    }
    if (!nextLabel) nextLabel = `N${nodes.length + 1}`;

    const nextNodes = [...nodes, { id: nextLabel, label: nextLabel, x, y }];
    onUpdateGraph({ ...graphState, nodes: nextNodes }, true);
  };

  const handleNodePointerDown = (e, node) => {
    e.stopPropagation();
    if (tool === 'drag') {
      setDraggingId(node.id);
      return;
    }
    if (tool === 'start') {
      onUpdateGraph({ ...graphState, startNode: node.id }, true);
      setTool('drag');
      return;
    }
    if (tool === 'target') {
      onUpdateGraph({ ...graphState, targetNode: node.id }, true);
      setTool('drag');
      return;
    }
    if (tool === 'delete') {
      if (nodes.length <= 2) return;
      const nextNodes = nodes.filter((n) => n.id !== node.id);
      const nextEdges = edges.filter((ed) => ed.from !== node.id && ed.to !== node.id);
      onUpdateGraph(
        {
          ...graphState,
          nodes: nextNodes,
          edges: nextEdges,
          startNode: startNode === node.id ? nextNodes[0].id : startNode,
          targetNode: targetNode === node.id ? nextNodes[nextNodes.length - 1].id : targetNode,
        },
        true
      );
      return;
    }
    if (tool === 'add-edge') {
      if (!edgeSourceId) {
        setEdgeSourceId(node.id);
      } else if (edgeSourceId === node.id) {
        setEdgeSourceId(null);
      } else {
        const exists = edges.some(
          (ed) =>
            (ed.from === edgeSourceId && ed.to === node.id) ||
            (ed.from === node.id && ed.to === edgeSourceId)
        );
        if (!exists) {
          const nextEdge = {
            id: `e_${Date.now()}`,
            from: edgeSourceId,
            to: node.id,
            weight: Math.floor(Math.random() * 7) + 2,
          };
          onUpdateGraph({ ...graphState, edges: [...edges, nextEdge] }, true);
        }
        setEdgeSourceId(null);
      }
    }
  };

  const handleEdgeClick = (e, edge) => {
    e.stopPropagation();
    if (tool === 'delete') {
      onUpdateGraph(
        { ...graphState, edges: edges.filter((item) => item.id !== edge.id) },
        true
      );
      return;
    }
    setEditingEdge({ id: edge.id, weight: String(edge.weight) });
  };

  const commitEdgeWeight = () => {
    if (!editingEdge) return;
    const w = Math.max(1, Math.min(99, parseInt(editingEdge.weight, 10) || 1));
    const nextEdges = edges.map((ed) => (ed.id === editingEdge.id ? { ...ed, weight: w } : ed));
    onUpdateGraph({ ...graphState, edges: nextEdges }, true);
    setEditingEdge(null);
  };

  const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));

  return (
    <div className="visual-module graph-module flex flex-col h-full gap-3">
      {/* Graph Interactive Toolbar */}
      <div className="viz-toolbar flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'drag', label: 'Drag', icon: Move },
            { id: 'add-node', label: '+ Node', icon: Plus },
            { id: 'add-edge', label: '+ Edge', icon: GitCommitHorizontal },
            { id: 'start', label: 'Start', icon: Flag },
            { id: 'target', label: 'Target', icon: Target },
            { id: 'delete', label: 'Delete', icon: Trash2 },
          ].map((btn) => {
            const Icon = btn.icon;
            const active = tool === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  setTool(btn.id);
                  setEdgeSourceId(null);
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                    : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {btn.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {edgeSourceId && (
            <span className="text-[11px] text-cyan-300 font-mono animate-pulse">
              Select target node for {edgeSourceId} → ?
            </span>
          )}
          <button
            type="button"
            onClick={() => onUpdateGraph(DEFAULT_GRAPH_STATE, true)}
            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="viz-surface graph-surface relative flex-1 min-h-[260px] bg-[#0b101b] bg-dot-grid border border-slate-800/80 rounded-xl overflow-hidden select-none">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className={`w-full h-full ${
            tool === 'add-node' ? 'cursor-crosshair' : draggingId ? 'cursor-grabbing' : 'cursor-default'
          }`}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerLeave={handleSvgPointerUp}
          onClick={handleCanvasClick}
        >
          <defs>
            <filter id="glowCyan" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <radialGradient id="nodeSphereSheen" cx="30%" cy="22%" r="80%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.27" />
              <stop offset="55%" stopColor="#ffffff" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0.22" />
            </radialGradient>
          </defs>

          {/* Edges */}
          {edges.map((edge) => {
            const from = nodeMap[edge.from];
            const to = nodeMap[edge.to];
            if (!from || !to) return null;

            const isPath = pathPairs.has(`${edge.from}-${edge.to}`);
            const mx = (from.x + to.x) / 2;
            const my = (from.y + to.y) / 2;

            return (
              <g
                key={edge.id}
                onClick={(e) => handleEdgeClick(e, edge)}
                className="cursor-pointer group"
              >
                {/* Invisible wider hit target */}
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="transparent"
                  strokeWidth={14}
                />
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={isPath ? '#22d3ee' : '#334155'}
                  strokeWidth={isPath ? 3.5 : 2}
                  filter={isPath ? 'url(#glowCyan)' : undefined}
                  className="transition-colors duration-200 group-hover:stroke-amber-400"
                />
                {/* Weight Pill */}
                <rect
                  x={mx - 13}
                  y={my - 10}
                  width={26}
                  height={20}
                  rx={6}
                  fill="#0f172a"
                  stroke={isPath ? '#22d3ee' : '#475569'}
                  strokeWidth={1.25}
                />
                <text
                  x={mx}
                  y={my + 4}
                  textAnchor="middle"
                  className="font-mono text-[11px] font-semibold fill-slate-200 pointer-events-none"
                >
                  {edge.weight}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isStart = node.id === startNode;
            const isTarget = node.id === targetNode;
            const isCurrent = algo.current === node.id;
            const isVisited = visitedSet.has(node.id);
            const isFrontier = frontierIds.has(node.id);
            const isPathNode = (algo.path || []).includes(node.id);
            const isEdgeSelected = edgeSourceId === node.id;

            let fill = '#111827';
            let stroke = '#475569';
            if (isEdgeSelected) {
              fill = '#083344';
              stroke = '#22d3ee';
            } else if (isCurrent) {
              fill = '#451a03';
              stroke = '#f59e0b';
            } else if (isPathNode) {
              fill = '#083344';
              stroke = '#22d3ee';
            } else if (isVisited) {
              fill = '#064e3b';
              stroke = '#10b981';
            } else if (isFrontier) {
              fill = '#2e1065';
              stroke = '#a78bfa';
            }

            const distVal = algo.dist && algo.dist[node.id] !== undefined ? algo.dist[node.id] : null;

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onPointerDown={(e) => handleNodePointerDown(e, node)}
                className={tool === 'drag' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}
              >
                {(isCurrent || isPathNode) && (
                  <circle
                    r={27}
                    fill="none"
                    stroke={isCurrent ? '#f59e0b' : '#22d3ee'}
                    strokeWidth={1.5}
                    strokeOpacity={0.5}
                    strokeDasharray="4 3"
                  />
                )}
                <circle
                  r={21}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={2.5}
                  className={`graph-node-core${isCurrent ? ' is-current' : ''}${isPathNode ? ' is-path' : ''}`}
                />
                <circle r={21} fill="url(#nodeSphereSheen)" pointerEvents="none" />
                <text
                  y={4}
                  textAnchor="middle"
                  className="font-mono text-[13px] font-bold fill-slate-100 pointer-events-none"
                >
                  {node.label}
                </text>

                {/* Start / Target badge */}
                {(isStart || isTarget) && (
                  <g transform="translate(0, -30)">
                    <rect
                      x={-22}
                      y={-9}
                      width={44}
                      height={16}
                      rx={4}
                      fill={isStart ? '#0284c7' : '#e11d48'}
                    />
                    <text
                      y={2}
                      textAnchor="middle"
                      className="font-mono text-[9px] font-bold fill-white pointer-events-none"
                    >
                      {isStart ? 'START' : 'TARGET'}
                    </text>
                  </g>
                )}

                {/* Distance badge */}
                {distVal !== null && (
                  <g transform="translate(0, 30)">
                    <rect
                      x={-18}
                      y={-8}
                      width={36}
                      height={16}
                      rx={4}
                      fill="#0f172a"
                      stroke="#334155"
                      strokeWidth={1}
                    />
                    <text
                      y={3}
                      textAnchor="middle"
                      className="font-mono text-[10px] fill-cyan-300 pointer-events-none"
                    >
                      d={distVal}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Inline Edge Weight Editor Popover */}
        {editingEdge && (
          <div className="absolute top-3 left-3 flex items-center gap-2 bg-[#0f172a] border border-cyan-500/50 rounded-lg px-3 py-2 shadow-xl">
            <span className="text-xs text-slate-300 font-medium">Edge weight:</span>
            <input
              type="number"
              min="1"
              max="99"
              autoFocus
              value={editingEdge.weight}
              onChange={(e) => setEditingEdge({ ...editingEdge, weight: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEdgeWeight();
                if (e.key === 'Escape') setEditingEdge(null);
              }}
              className="w-16 bg-[#090d16] border border-slate-700 rounded px-2 py-1 text-xs font-mono text-cyan-300 outline-none"
            />
            <button
              type="button"
              onClick={commitEdgeWeight}
              className="px-2 py-1 text-xs bg-cyan-500 text-slate-950 font-semibold rounded cursor-pointer"
            >
              Set
            </button>
          </div>
        )}

        {/* Helper Hint */}
        <div className="absolute bottom-2.5 right-3 text-[11px] text-slate-400 bg-[#0b101b]/80 px-2.5 py-1 rounded border border-slate-800/80">
          Drag nodes freely · Click edge weights to edit
        </div>
      </div>

      {/* Live Distance & Frontier Strip */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg text-xs">
        <span className="text-slate-400 font-medium">Distances:</span>
        {nodes.map((n) => (
          <span
            key={n.id}
            className={`px-2 py-0.5 rounded font-mono border ${
              (algo.path || []).includes(n.id)
                ? 'bg-cyan-950/70 border-cyan-500/50 text-cyan-200'
                : 'bg-[#090d16] border-slate-800 text-slate-300'
            }`}
          >
            {n.id}:{algo.dist?.[n.id] ?? '—'}
          </span>
        ))}
        {algo.path && algo.path.length > 1 && (
          <span className="ml-auto font-mono text-emerald-300">
            Path: {algo.path.join(' → ')}
          </span>
        )}
      </div>
    </div>
  );
}
