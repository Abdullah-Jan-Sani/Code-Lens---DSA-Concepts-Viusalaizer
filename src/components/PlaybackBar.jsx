import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Gauge,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react';

export default function PlaybackBar({
  currentIndex,
  totalSteps,
  isPlaying,
  speed,
  stepMessage,
  activeLine,
  onTogglePlay,
  onStepForward,
  onStepBackward,
  onSeek,
  onJumpStart,
  onJumpEnd,
  onChangeSpeed,
}) {
  const maxIdx = Math.max(0, totalSteps - 1);

  return (
    <div className="playback-panel bg-[#0c111d] border border-slate-800/90 rounded-xl px-4 py-3 flex flex-col gap-2.5 shadow-xl">
      {/* Top Row: Controls + Scrubber + Speed */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Transport Buttons */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onJumpStart}
            disabled={currentIndex <= 0}
            title="Jump to start"
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStepBackward}
            disabled={currentIndex <= 0}
            title="Step backward (Left Arrow)"
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={totalSteps <= 1}
            title="Play / Pause (Space)"
            className="playback-main-button flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-xs transition shadow-sm shadow-cyan-500/25 cursor-pointer"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Play
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onStepForward}
            disabled={currentIndex >= maxIdx}
            title="Step forward (Right Arrow)"
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onJumpEnd}
            disabled={currentIndex >= maxIdx}
            title="Jump to end"
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Timeline Scrubber */}
        <div className="flex-1 min-w-[180px] flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={maxIdx}
            value={Math.min(currentIndex, maxIdx)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
          />
          <span className="text-xs font-mono text-slate-300 shrink-0 tabular-nums">
            {totalSteps > 0 ? `${currentIndex + 1} / ${totalSteps}` : '0 / 0'}
          </span>
        </div>

        {/* Speed Slider */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
          <Gauge className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="range"
            min={0.25}
            max={8}
            step={0.25}
            value={speed}
            onChange={(e) => onChangeSpeed(Number(e.target.value))}
            className="w-20 accent-violet-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
          />
          <span className="text-xs font-mono text-violet-300 w-10 text-right tabular-nums">
            {speed}x
          </span>
        </div>
      </div>

      {/* Step Micro-Explanation */}
      <div className="flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-[#090d16] border border-slate-800/70 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[11px] shrink-0">
            L{activeLine || 1}
          </span>
          <span className="font-mono text-slate-300 truncate">
            {stepMessage || 'Press Play or Step Forward to begin tracing.'}
          </span>
        </div>
        <span className="hidden md:inline text-[11px] text-slate-500 shrink-0">
          Space: Play/Pause · ←/→: Step
        </span>
      </div>
    </div>
  );
}
