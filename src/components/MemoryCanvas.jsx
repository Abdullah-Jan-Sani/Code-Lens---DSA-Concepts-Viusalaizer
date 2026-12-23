import React, { useEffect, useRef } from 'react';
import { Cpu, Layers } from 'lucide-react';

const BLOCK_PALETTE = [
  '#38bdf8',
  '#a78bfa',
  '#34d399',
  '#fbbf24',
  '#f472b6',
  '#fb923c',
  '#818cf8',
];

function colorForLabel(label) {
  if (!label) return '#1e293b';
  let hash = 0;
  for (let i = 0; i < label.length; i++) {
    hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  }
  return BLOCK_PALETTE[hash % BLOCK_PALETTE.length];
}

export default function MemoryCanvas({ step, onAppendOp }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  const heap = step?.heap || {
    totalSize: 256,
    strategy: 'first-fit',
    allocatedBytes: 0,
    freeBytes: 256,
    largestFree: 256,
    fragmentationPct: 0,
    lastAction: 'Ready to execute heap allocations',
    blocks: [{ id: 'init', start: 0, size: 256, free: true, label: null }],
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const width = Math.max(340, rect.width);
    const height = Math.max(250, rect.height);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const padX = 24;
    const barY = 34;
    const barH = 68;
    const barW = width - padX * 2;
    const total = heap.totalSize || 256;

    // Header label
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText(`CONTIGUOUS HEAP ARENA (0x1000 — 0x${(0x1000 + total - 1).toString(16).toUpperCase()})`, padX, 20);

    // Draw contiguous arena blocks
    for (const blk of heap.blocks) {
      const bx = padX + (blk.start / total) * barW;
      const bw = Math.max(2, (blk.size / total) * barW);

      if (blk.free) {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(bx, barY, bw, barH, 4);
        ctx.fill();
        ctx.stroke();

        // Diagonal hatch for free memory
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx + 1, barY + 1, bw - 2, barH - 2);
        ctx.clip();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
        for (let sx = -barH; sx < bw + barH; sx += 10) {
          ctx.beginPath();
          ctx.moveTo(bx + sx, barY + barH);
          ctx.lineTo(bx + sx + barH, barY);
          ctx.stroke();
        }
        ctx.restore();

        if (bw > 44) {
          ctx.fillStyle = '#64748b';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`FREE ${blk.size}B`, bx + bw / 2, barY + barH / 2 + 4);
        }
      } else {
        const col = colorForLabel(blk.label);
        ctx.fillStyle = `${col}26`;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx + 1, barY, Math.max(2, bw - 2), barH, 5);
        ctx.fill();
        ctx.stroke();

        if (bw > 34) {
          ctx.fillStyle = '#f8fafc';
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(blk.label || 'obj', bx + bw / 2, barY + 28);

          ctx.fillStyle = col;
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillText(`${blk.size}B`, bx + bw / 2, barY + 45);
        }
      }

      // Address tick under boundary
      if (bw > 30) {
        ctx.fillStyle = '#475569';
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`0x${(0x1000 + blk.start).toString(16).toUpperCase()}`, bx + 2, barY + barH + 14);
      }
    }

    // 16x16 Byte-Cell Matrix (each cell represents total/256 bytes)
    const gridTop = barY + barH + 38;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BYTE-LEVEL ALLOCATION MAP (16 x 16 CELLS)', padX, gridTop - 10);

    const cols = 32;
    const rows = 8;
    const cellGap = 3;
    const cellW = Math.max(6, (barW - cellGap * (cols - 1)) / cols);
    const cellH = Math.min(18, Math.max(8, (height - gridTop - 16 - cellGap * (rows - 1)) / rows));
    const bytesPerCell = total / (cols * rows);

    for (let idx = 0; idx < cols * rows; idx++) {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const cx = padX + c * (cellW + cellGap);
      const cy = gridTop + r * (cellH + cellGap);
      const bytePos = idx * bytesPerCell + bytesPerCell * 0.5;
      const owner = heap.blocks.find((b) => bytePos >= b.start && bytePos < b.start + b.size);

      if (!owner || owner.free) {
        ctx.fillStyle = '#111827';
        ctx.strokeStyle = '#1e293b';
      } else {
        const col = colorForLabel(owner.label);
        ctx.fillStyle = `${col}88`;
        ctx.strokeStyle = col;
      }

      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cellW, cellH, 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }, [heap]);

  const allocatedPct = Math.round(((heap.allocatedBytes || 0) / (heap.totalSize || 256)) * 100);

  return (
    <div className="visual-module memory-module flex flex-col h-full gap-3">
      {/* Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="viz-metric px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Allocated</div>
          <div className="text-sm font-mono font-semibold text-cyan-300">
            {heap.allocatedBytes}B <span className="text-xs text-slate-500">({allocatedPct}%)</span>
          </div>
        </div>
        <div className="viz-metric px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Free Space</div>
          <div className="text-sm font-mono font-semibold text-emerald-300">{heap.freeBytes}B</div>
        </div>
        <div className="viz-metric px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Fragmentation</div>
          <div className="text-sm font-mono font-semibold text-amber-300">{heap.fragmentationPct}%</div>
        </div>
        <div className="viz-metric px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Strategy</div>
          <div className="text-sm font-mono font-semibold text-violet-300">{heap.strategy}</div>
        </div>
      </div>

      {/* Action Banner */}
      <div className="viz-toolbar flex items-center justify-between gap-2 px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg text-xs">
        <div className="flex items-center gap-2 text-slate-200 font-mono truncate">
          <Cpu className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="truncate">{heap.lastAction}</span>
        </div>
        {onAppendOp && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onAppendOp(`arena.malloc("ptr_${Math.floor(Math.random() * 90 + 10)}", 24);`)}
              className="px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-[11px] font-mono cursor-pointer"
            >
              + malloc(24)
            </button>
          </div>
        )}
      </div>

      {/* Canvas */}
      <div
        ref={containerRef}
        className="viz-surface memory-surface relative flex-1 min-h-[250px] bg-[#0b101b] bg-dot-grid border border-slate-800/80 rounded-xl overflow-hidden"
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Block Table */}
      <div className="viz-toolbar flex flex-wrap gap-1.5 px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg">
        <span className="flex items-center gap-1 text-[11px] text-slate-400 mr-1">
          <Layers className="w-3 h-3 text-violet-400" /> Blocks:
        </span>
        {heap.blocks.map((b) => (
          <span
            key={b.id}
            className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
              b.free
                ? 'bg-slate-900 text-slate-400 border-slate-700/70'
                : 'bg-cyan-950/50 text-cyan-200 border-cyan-500/40'
            }`}
          >
            {b.free ? `FREE(${b.size}B)` : `${b.label}:${b.size}B`}
          </span>
        ))}
      </div>
    </div>
  );
}
