import React, { useEffect, useRef, useState } from 'react';
import { Shuffle, Sparkles } from 'lucide-react';

const POINTER_COLORS = {
  i: '#22d3ee',
  j: '#f59e0b',
  low: '#818cf8',
  high: '#c084fc',
  mid: '#34d399',
  p: '#f472b6',
  left: '#60a5fa',
  right: '#a78bfa',
  k: '#fb923c',
};

export default function SortingCanvas({
  step,
  isFinalStep,
  arrayInput,
  onUpdateArray,
  targetValue,
  onUpdateTarget,
  algorithm,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const animatedHeightsRef = useRef([]);
  const [textInput, setTextInput] = useState((arrayInput || []).join(', '));

  useEffect(() => {
    setTextInput((arrayInput || []).join(', '));
  }, [arrayInput]);

  const currentArray = step?.array && step.array.length > 0 ? step.array : arrayInput || [];
  const readSet = new Set(step?.readIndices || []);
  const writeSet = new Set(step?.writeIndices || []);
  const pointers = step?.pointers || {};
  const secondaryArrays = step?.secondaryArrays || [];

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = null;

    const renderFrame = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(320, rect.width);
      const height = Math.max(230, rect.height);
      const dpr = window.devicePixelRatio || 1;

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const n = currentArray.length;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (n === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('No numeric array detected in this step.', width / 2, height / 2);
        ctx.restore();
        return;
      }

      const maxVal = Math.max(...currentArray.map((v) => Math.abs(Number(v) || 0)), 1);
      const padX = 28;
      const topPad = 42;
      const bottomPad = 46;
      const plotW = width - padX * 2;
      const plotH = Math.max(60, height - topPad - bottomPad);

      // Subtle horizontal reference grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const gy = topPad + (plotH * g) / 4;
        ctx.beginPath();
        ctx.moveTo(padX, gy);
        ctx.lineTo(width - padX, gy);
        ctx.stroke();
      }

      const gap = Math.max(4, Math.min(14, plotW / (n * 5)));
      const barW = Math.max(8, (plotW - gap * (n - 1)) / n);

      if (animatedHeightsRef.current.length !== n) {
        animatedHeightsRef.current = currentArray.map((v) => Number(v) || 0);
      }

      let needsMoreFrames = false;
      for (let idx = 0; idx < n; idx++) {
        const targetVal = Number(currentArray[idx]) || 0;
        const prevVal = animatedHeightsRef.current[idx] ?? targetVal;
        const diff = targetVal - prevVal;
        const nextVal =
          reduceMotion || Math.abs(diff) < 0.25 ? targetVal : prevVal + diff * 0.28;
        if (nextVal !== targetVal) needsMoreFrames = true;
        animatedHeightsRef.current[idx] = nextVal;

        const norm = Math.max(0.06, Math.abs(nextVal) / maxVal);
        const barH = norm * plotH;
        const x = padX + idx * (barW + gap);
        const y = topPad + (plotH - barH);

        const isWrite = writeSet.has(idx);
        const isRead = readSet.has(idx);

        // Bar gradient fill
        const grad = ctx.createLinearGradient(x, y, x, y + barH);
        if (isWrite) {
          grad.addColorStop(0, '#fb7185');
          grad.addColorStop(1, '#be123c');
        } else if (isRead) {
          grad.addColorStop(0, '#fbbf24');
          grad.addColorStop(1, '#d97706');
        } else if (isFinalStep) {
          grad.addColorStop(0, '#34d399');
          grad.addColorStop(1, '#059669');
        } else {
          grad.addColorStop(0, '#38bdf8');
          grad.addColorStop(1, '#1d4ed8');
        }

        // Glow for active bars
        if (isWrite || isRead) {
          ctx.shadowColor = isWrite ? 'rgba(244, 63, 94, 0.45)' : 'rgba(245, 158, 11, 0.4)';
          ctx.shadowBlur = 14;
        } else {
          ctx.shadowBlur = 0;
        }

        const radius = Math.min(6, barW / 3);
        const depth = Math.min(7, Math.max(2, barW * 0.18));
        const faceW = Math.max(1, barW - depth);
        const sideColor = isWrite ? '#881337' : isRead ? '#92400e' : isFinalStep ? '#047857' : '#172554';
        const topColor = isWrite ? '#fda4af' : isRead ? '#fde68a' : isFinalStep ? '#a7f3d0' : '#bae6fd';
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, faceW, barH, [radius, radius, 2, 2]);
        ctx.fill();

        ctx.fillStyle = sideColor;
        ctx.beginPath();
        ctx.moveTo(x + faceW, y);
        ctx.lineTo(x + barW, y - depth);
        ctx.lineTo(x + barW, y + barH - depth);
        ctx.lineTo(x + faceW, y + barH);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = topColor;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + depth, y - depth);
        ctx.lineTo(x + barW, y - depth);
        ctx.lineTo(x + faceW, y);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;

        // Value label above bar
        ctx.fillStyle = isWrite ? '#fda4af' : isRead ? '#fde68a' : '#e2e8f0';
        ctx.font = `600 ${barW < 24 ? 10 : 12}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(String(currentArray[idx]), x + barW / 2, y - depth - 8);

        // Index label below bar
        ctx.fillStyle = '#64748b';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(`[${idx}]`, x + barW / 2, topPad + plotH + 15);
      }

      // Pointer badges at bottom
      const groupedPointers = {};
      for (const [name, pIdx] of Object.entries(pointers)) {
        if (pIdx >= 0 && pIdx < n) {
          if (!groupedPointers[pIdx]) groupedPointers[pIdx] = [];
          groupedPointers[pIdx].push(name);
        }
      }

      for (const [idxStr, names] of Object.entries(groupedPointers)) {
        const idx = Number(idxStr);
        const cx = padX + idx * (barW + gap) + barW / 2;
        const badgeText = names.join(',');
        ctx.font = '600 10px "JetBrains Mono", monospace';
        const textW = ctx.measureText(badgeText).width + 10;
        const bx = cx - textW / 2;
        const by = topPad + plotH + 22;
        const color = POINTER_COLORS[names[0]] || '#22d3ee';

        ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.roundRect(bx, by, textW, 17, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.fillText(badgeText, cx, by + 12);
      }

      ctx.restore();
      if (needsMoreFrames) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [currentArray, readSet, writeSet, pointers, isFinalStep]);

  const applyCustomArray = () => {
    const parsed = textInput
      .split(/[\s,]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n))
      .slice(0, 28);
    if (parsed.length >= 2) {
      onUpdateArray(parsed);
    }
  };

  const randomizeArray = () => {
    const len = Math.max(7, Math.min(14, (arrayInput || []).length || 10));
    const next = Array.from({ length: len }, () => Math.floor(Math.random() * 88) + 8);
    if (algorithm === 'binary-search') next.sort((a, b) => a - b);
    onUpdateArray(next);
  };

  return (
    <div className="visual-module sorting-module flex flex-col h-full gap-3">
      {/* Interactive Array Input Bar */}
      <div className="viz-toolbar flex flex-wrap items-center gap-2 px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg">
        <label className="text-[11px] font-medium text-slate-400">Array:</label>
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && applyCustomArray()}
          className="flex-1 min-w-[160px] bg-[#090d16] border border-slate-700/80 focus:border-cyan-400 rounded-md px-2.5 py-1 text-xs font-mono text-slate-200 outline-none"
          placeholder="e.g. 64, 25, 88, 12, 47"
        />
        <button
          type="button"
          onClick={applyCustomArray}
          className="px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md transition cursor-pointer"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={randomizeArray}
          className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-md transition cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5" />
          Random
        </button>

        {algorithm === 'binary-search' && (
          <div className="flex items-center gap-1.5 ml-auto">
            <span className="text-[11px] text-slate-400">Target:</span>
            <input
              type="number"
              value={targetValue ?? 53}
              onChange={(e) => onUpdateTarget(Number(e.target.value))}
              className="w-16 bg-[#090d16] border border-slate-700/80 focus:border-cyan-400 rounded-md px-2 py-1 text-xs font-mono text-emerald-300 outline-none"
            />
          </div>
        )}
      </div>

      {/* Main HTML5 Canvas */}
      <div
        ref={containerRef}
        className="viz-surface sorting-surface relative flex-1 min-h-[240px] bg-[#0b101b] bg-dot-grid border border-slate-800/80 rounded-xl overflow-hidden"
      >
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Legend */}
        <div className="absolute top-2.5 right-3 flex items-center gap-3 text-[11px] bg-[#0b101b]/85 backdrop-blur px-2.5 py-1 rounded-md border border-slate-800/80">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-amber-400" /> Compare / Read
          </span>
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-rose-500" /> Write / Swap
          </span>
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /> Sorted
          </span>
        </div>
      </div>

      {/* Secondary / Auxiliary Arrays (e.g. MergeSort L & R) */}
      {secondaryArrays.length > 0 && (
        <div className="viz-toolbar flex flex-wrap gap-2 px-3 py-2 bg-[#0f1626] border border-slate-800/80 rounded-lg">
          <span className="flex items-center gap-1 text-[11px] text-slate-400 mr-1">
            <Sparkles className="w-3 h-3 text-cyan-400" /> Auxiliary Arrays:
          </span>
          {secondaryArrays.map((sub) => (
            <div
              key={sub.name}
              className="flex items-center gap-1.5 px-2 py-0.5 bg-[#090d16] border border-slate-700/70 rounded text-xs font-mono"
            >
              <span className="text-cyan-300">{sub.name}:</span>
              <span className="text-slate-200">[{sub.values.join(', ')}]</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
