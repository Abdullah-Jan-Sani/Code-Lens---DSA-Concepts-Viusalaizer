import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Code2,
  Cpu,
  ExternalLink,
  Github,
  GitFork,
  Network,
  Share2,
  Sparkles,
} from 'lucide-react';
import { PRESETS } from './engine/presets.js';
import { runAndTrace } from './engine/astTracer.js';
import { buildHashUrl, readStateFromUrl } from './utils/shareState.js';
import CodeEditor from './components/CodeEditor.jsx';
import SortingCanvas from './components/SortingCanvas.jsx';
import GraphCanvas from './components/GraphCanvas.jsx';
import BstCanvas from './components/BstCanvas.jsx';
import MemoryCanvas from './components/MemoryCanvas.jsx';
import InspectorPanel from './components/InspectorPanel.jsx';
import PlaybackBar from './components/PlaybackBar.jsx';
import ShareModal from './components/ShareModal.jsx';
import ScenariosDrawer from './components/ScenariosDrawer.jsx';
import useCppCompiler from './hooks/useCppCompiler.js';

const MODE_TABS = [
  { id: 'sorting', label: 'Sorting & Search', icon: BarChart3 },
  { id: 'graph', label: 'Interactive Graph', icon: Network },
  { id: 'bst', label: 'Binary Tree', icon: GitFork },
  { id: 'memory', label: 'Memory Heap', icon: Cpu },
  { id: 'sandbox', label: 'C++ Sandbox', icon: Code2 },
];

export default function App() {
  const initialPreset = PRESETS[0];

  const [screen, setScreen] = useState('home');
  const [mode, setMode] = useState(initialPreset.mode);
  const [algorithm, setAlgorithm] = useState(initialPreset.algorithm);
  const [scenarioTitle, setScenarioTitle] = useState(initialPreset.title);
  const [scenarioDesc, setScenarioDesc] = useState(initialPreset.description);
  const [code, setCode] = useState(initialPreset.code);
  const [isDirty, setIsDirty] = useState(false);
  const [stateJson, setStateJson] = useState(initialPreset.state);
  const [cppStdin, setCppStdin] = useState('');

  const [steps, setSteps] = useState([]);
  const [traceError, setTraceError] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1.5);

  const [dbMode, setDbMode] = useState('connecting...');
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toast, setToast] = useState('');
  const { status: cppCompilerStatus, progress: cppCompilerProgress, isRunning: isCppRunning, run: runCpp } =
    useCppCompiler();

  const playTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }, []);

  const executeTrace = useCallback(
    (targetCode, targetMode, targetState, autoResetIndex = true) => {
      setIsPlaying(false);
      if (targetMode === 'sandbox') {
        setTraceError('');
        setSteps([]);
        setCurrentIndex(0);
        setIsDirty(false);
        return;
      }
      const res = runAndTrace(targetCode, { mode: targetMode, state: targetState });
      if (!res.ok) {
        setTraceError(res.error || 'Execution error');
        if (res.steps && res.steps.length > 0) {
          setSteps(res.steps);
        }
      } else {
        setTraceError('');
        setSteps(res.steps);
        if (autoResetIndex) setCurrentIndex(0);
      }
      setIsDirty(false);
    },
    []
  );

  const runCppProgram = useCallback(async () => {
    setIsPlaying(false);
    setTraceError('');
    setSteps([]);
    setCurrentIndex(0);
    try {
      const result = await runCpp(code, cppStdin);
      if (result.errors?.length || result.exitCode === null) {
        throw new Error(result.errors?.join('\n') || 'C++ compilation failed.');
      }

      const outputLines = result.output
        ? result.output.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
        : ['(no output)'];
      outputLines.push(
        `Exit code: ${result.exitCode} · compile ${Math.round(result.compileMs)} ms · run ${Math.round(result.runMs || 0)} ms`
      );

      setSteps([
        {
          stepIndex: 0,
          line: 1,
          kind: 'run',
          message: `C++ program finished with exit code ${result.exitCode}.`,
          variables: {},
          pointers: {},
          callStack: [],
          array: [],
          secondaryArrays: [],
          readIndices: [],
          writeIndices: [],
          metrics: { comparisons: 0, writes: 0, accesses: 0, depth: 0 },
          graph: null,
          bst: null,
          heap: null,
          logs: outputLines,
        },
      ]);
      setCurrentIndex(0);
    } catch (error) {
      setTraceError(error.message || 'C++ compile or execution failed.');
    } finally {
      setIsDirty(false);
    }
  }, [code, cppStdin, runCpp]);

  // Check API health + load URL scenario or hash state
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setDbMode(d.database === 'postgresql' ? 'PostgreSQL' : 'Local Store (PG-Ready)'))
      .catch(() => setDbMode('Offline (Client Mode)'));

    const { scenarioSlug, hashState } = readStateFromUrl();

    if (scenarioSlug) {
      setScreen('workspace');
      fetch(`/api/scenarios/${encodeURIComponent(scenarioSlug)}`)
        .then((r) => {
          if (!r.ok) throw new Error('Scenario not found');
          return r.json();
        })
        .then(({ scenario }) => {
          setMode(scenario.mode);
          setAlgorithm(scenario.algorithm);
          setScenarioTitle(scenario.title);
          setScenarioDesc(scenario.description || '');
          setCode(scenario.code);
          const nextState = scenario.state_json || {};
          setStateJson(nextState);
          executeTrace(scenario.code, scenario.mode, nextState);
          showToast(`Loaded shared scenario: ${scenario.title}`);
        })
        .catch(() => {
          executeTrace(initialPreset.code, initialPreset.mode, initialPreset.state);
        });
    } else if (hashState && hashState.code && hashState.mode) {
      setScreen('workspace');
      setMode(hashState.mode);
      setAlgorithm(hashState.algorithm || hashState.mode);
      setScenarioTitle(hashState.title || 'Shared URL Scenario');
      setScenarioDesc(hashState.description || '');
      setCode(hashState.code);
      const nextState = hashState.state || {};
      setStateJson(nextState);
      executeTrace(hashState.code, hashState.mode, nextState);
      showToast('Restored scenario from shared URL');
    } else {
      executeTrace(initialPreset.code, initialPreset.mode, initialPreset.state);
    }
  }, [executeTrace, initialPreset, showToast]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying) {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
      return;
    }
    const intervalMs = Math.max(45, Math.round(480 / speed));
    playTimerRef.current = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev >= steps.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [isPlaying, speed, steps.length]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentIndex((i) => Math.min(steps.length - 1, i + 1));
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [steps.length]);

  const modePresets = useMemo(() => PRESETS.filter((p) => p.mode === mode), [mode]);

  const selectPreset = (preset) => {
    setScreen('workspace');
    setMode(preset.mode);
    setAlgorithm(preset.algorithm);
    setScenarioTitle(preset.title);
    setScenarioDesc(preset.description);
    setCode(preset.code);
    setStateJson(preset.state);
    setCppStdin('');
    executeTrace(preset.code, preset.mode, preset.state);
  };

  const handleModeSwitch = (nextMode) => {
    const first = PRESETS.find((p) => p.mode === nextMode);
    if (first) selectPreset(first);
  };

  const handleUpdateArray = (nextArr) => {
    const nextState = { ...stateJson, array: nextArr };
    setStateJson(nextState);
    executeTrace(code, mode, nextState);
  };

  const handleUpdateTarget = (nextTarget) => {
    const nextState = { ...stateJson, target: nextTarget };
    setStateJson(nextState);
    executeTrace(code, mode, nextState);
  };

  const handleUpdateGraph = (nextGraph, retrace) => {
    setStateJson(nextGraph);
    if (retrace) {
      executeTrace(code, mode, nextGraph);
    }
  };

  const handleUpdateBst = (nextBst) => {
    setStateJson(nextBst);
    executeTrace(code, mode, nextBst);
  };

  const handleAppendMemoryOp = (lineStr) => {
    const nextCode = `${code.trimEnd()}\n${lineStr}`;
    setCode(nextCode);
    executeTrace(nextCode, mode, stateJson);
  };

  const handleSelectSavedScenario = (item) => {
    setScreen('workspace');
    setMode(item.mode);
    setAlgorithm(item.algorithm);
    setScenarioTitle(item.title);
    setScenarioDesc(item.description || '');
    setCode(item.code);
    const nextState = item.state_json || {};
    setStateJson(nextState);
    executeTrace(item.code, item.mode, nextState);
    showToast(`Loaded "${item.title}"`);
  };

  const handleSaveToDatabase = async ({ title, description }) => {
    const res = await fetch('/api/scenarios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        description,
        mode,
        algorithm,
        code,
        state_json: stateJson,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save scenario');
    }
    const fullUrl = `${window.location.origin}/${data.shareQuery}`;
    window.history.replaceState(null, '', data.shareQuery);
    showToast('Scenario saved! Short share link generated.');
    return fullUrl;
  };

  const currentStep = steps[currentIndex] || steps[0] || null;
  const isFinalStep = steps.length > 0 && currentIndex === steps.length - 1;

  const hashUrl = useMemo(() => {
    if (!isShareOpen) return '';
    return buildHashUrl({
      mode,
      algorithm,
      title: scenarioTitle,
      description: scenarioDesc,
      code,
      state: stateJson,
    });
  }, [isShareOpen, mode, algorithm, scenarioTitle, scenarioDesc, code, stateJson]);

  if (screen === 'home') {
    const homeCards = [
      {
        id: 'sorting',
        title: 'Sorting & Search',
        description: 'Watch comparisons, swaps, pointers, and search ranges step by step.',
        icon: BarChart3,
        accent: 'cyan',
        label: '10 algorithms',
      },
      {
        id: 'graph',
        title: 'Interactive Graph',
        description: 'Build a graph and trace Dijkstra or breadth-first traversal live.',
        icon: Network,
        accent: 'violet',
        label: 'Drag & trace',
      },
      {
        id: 'bst',
        title: 'Binary Tree',
        description: 'Visualize insertions and searches in a binary search tree.',
        icon: GitFork,
        accent: 'emerald',
        label: 'Live nodes',
      },
      {
        id: 'memory',
        title: 'Memory Heap',
        description: 'Explore allocations, fragmentation, coalescing, and heap pointers.',
        icon: Cpu,
        accent: 'amber',
        label: 'Heap arena',
      },
      {
        id: 'sandbox',
        title: 'C++ Sandbox',
        description: 'Compile and run C++ programs locally with custom standard input.',
        icon: Code2,
        accent: 'rose',
        label: 'Run any code',
      },
    ];

    const accentStyles = {
      cyan: 'text-cyan-300 border-cyan-400/20 group-hover:border-cyan-400/55 group-hover:shadow-cyan-500/10',
      violet: 'text-violet-300 border-violet-400/20 group-hover:border-violet-400/55 group-hover:shadow-violet-500/10',
      emerald: 'text-emerald-300 border-emerald-400/20 group-hover:border-emerald-400/55 group-hover:shadow-emerald-500/10',
      amber: 'text-amber-300 border-amber-400/20 group-hover:border-amber-400/55 group-hover:shadow-amber-500/10',
      rose: 'text-rose-300 border-rose-400/20 group-hover:border-rose-400/55 group-hover:shadow-rose-500/10',
    };

    return (
      <div className="home-screen min-h-screen text-slate-100 overflow-hidden">
        <div className="home-grid fixed inset-0 pointer-events-none" />
        <div className="home-glow fixed inset-0 pointer-events-none" />

        <header className="relative z-20 border-b border-white/[0.06] bg-[#070a12]/75 backdrop-blur-xl">
          <div className="max-w-[1380px] mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between">
            <button type="button" className="flex items-center gap-3 cursor-default" aria-label="CodeLens home">
              <div className="brand-mark w-10 h-10 rounded-[12px] flex items-center justify-center">
                <Sparkles className="w-[18px] h-[18px] text-slate-950" />
              </div>
              <div className="text-left">
                <div className="text-[19px] font-bold tracking-[-0.02em] text-white">CodeLens</div>
                <div className="text-[9px] font-mono text-cyan-300/70 uppercase tracking-[0.24em]">Visual engine</div>
              </div>
            </button>

            <div className="flex items-center gap-2.5">
              <a
                href="https://github.com/Abdullah-Jan-Sani/Code-Lens---DSA-Concepts-Viusalaizer"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/[0.055] hover:bg-white/[0.09] text-xs font-semibold text-slate-200 border border-white/[0.08] hover:border-cyan-400/30 transition"
                aria-label="Open CodeLens GitHub repository in a new tab"
                title="Open GitHub repository"
              >
                <Github className="w-4 h-4 text-cyan-400" />
                <span className="hidden sm:inline">Repository</span>
                <ExternalLink className="hidden lg:block w-3 h-3 text-slate-500 group-hover:text-cyan-300 transition-colors" />
              </a>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(true)}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/[0.055] hover:bg-white/[0.09] text-xs font-medium text-slate-200 border border-white/[0.08] hover:border-cyan-400/30 transition cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-cyan-400" />
                <span className="hidden sm:inline">Saved scenarios</span>
                <span className="sm:hidden">Saved</span>
              </button>
            </div>
          </div>
        </header>

        <main className="relative z-10 max-w-[1380px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-12">
          <section className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] items-center gap-10 lg:gap-14 min-h-[390px]">
            <div className="max-w-[650px]">
              <div className="home-eyebrow inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-semibold tracking-wide text-cyan-200 mb-7">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-60 animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-300" />
                </span>
                Interactive execution environment
              </div>

              <h1 className="text-[44px] sm:text-[68px] lg:text-[78px] leading-[0.94] font-black tracking-[-0.065em] text-white">
                Code should
                <span className="home-gradient-text block mt-2">make sense.</span>
              </h1>

              <p className="mt-7 max-w-[570px] text-[15px] sm:text-[17px] leading-7 text-slate-400">
                Turn algorithms into motion. Inspect every comparison, pointer, recursion frame, graph edge, and memory allocation in one focused workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => selectPreset(PRESETS.find((item) => item.id === 'quicksort') || PRESETS[0])}
                  className="home-primary group flex items-center gap-3 px-5 py-3.5 rounded-xl text-sm font-bold text-[#071018] cursor-pointer"
                >
                  Start visualizing
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(true)}
                  className="flex items-center gap-2.5 px-5 py-3.5 rounded-xl border border-white/[0.09] bg-white/[0.035] hover:bg-white/[0.07] text-sm font-semibold text-slate-300 transition cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  Browse examples
                </button>
              </div>

              <div className="mt-8 flex items-center gap-6 text-xs text-slate-500">
                <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> No setup</span>
                <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-violet-400" /> Live tracing</span>
                <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-cyan-400" /> Shareable</span>
              </div>
            </div>

            <div className="hero-visual relative hidden md:block h-[430px]">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="trace-window absolute left-[3%] right-[2%] top-[5%] bottom-[4%] rounded-[24px] overflow-hidden">
                <div className="h-11 px-4 flex items-center justify-between border-b border-white/[0.07] bg-white/[0.025]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff6577]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#f7b84b]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#58d68d]" />
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">quicksort.cpp</span>
                  <span className="px-2 py-1 rounded-md bg-cyan-400/10 text-[9px] font-mono text-cyan-300 border border-cyan-400/15">LIVE</span>
                </div>

                <div className="grid grid-cols-[1fr_0.82fr] h-[calc(100%-44px)]">
                  <div className="p-5 border-r border-white/[0.07] font-mono text-[12px] leading-7">
                    <div className="text-slate-600">01 <span className="text-violet-300">int</span> <span className="text-cyan-200">partition</span>(vector&lt;int&gt;&amp; arr, int low, int high) {'{'}</div>
                    <div className="text-slate-600">02 <span className="ml-4 text-slate-400">const int pivot = arr[high];</span></div>
                    <div className="text-slate-600">03 <span className="ml-4 text-slate-400">int i = low - 1;</span></div>
                    <div className="trace-code-active text-slate-300">04 <span className="ml-4">for (int j = low; j &lt; high; ++j) {'{'}</span></div>
                    <div className="text-slate-600">05 <span className="ml-8 text-slate-400">if (arr[j] &lt;= pivot) {'{'}</span></div>
                    <div className="text-slate-600">06 <span className="ml-12 text-slate-400">swap(arr[++i], arr[j]);</span></div>
                    <div className="text-slate-600">07 <span className="ml-8 text-slate-400">{'}'}</span></div>
                    <div className="text-slate-600">08 <span className="ml-4 text-slate-400">{'}'}</span></div>
                    <div className="text-slate-600">09 <span className="ml-4 text-slate-400">return i + 1;</span></div>
                    <div className="text-slate-600">10 {'}'}</div>
                  </div>

                  <div className="relative p-4 flex flex-col justify-end bg-[#080c16]/75">
                    <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                      <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-slate-500">Array state</span>
                      <span className="text-[9px] font-mono text-cyan-300">step 24 / 31</span>
                    </div>
                    <div className="h-[230px] flex items-end gap-2 px-1 pb-3 border-b border-white/[0.07]">
                      {[48, 72, 36, 92, 64, 82, 44, 58].map((height, index) => (
                        <div key={index} className="relative flex-1 rounded-t-md overflow-hidden" style={{ height: `${height}%` }}>
                          <div className={`h-full rounded-t-md ${index === 3 ? 'hero-bar-active' : index === 5 ? 'hero-bar-compare' : 'hero-bar'}`} />
                          <span className="absolute inset-x-0 bottom-2 text-center font-mono text-[9px] text-slate-950/70">{[64, 25, 88, 12, 47, 19, 73, 35][index]}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-[9px] font-mono text-slate-500">
                      <span>pivot = 35</span>
                      <span className="text-emerald-300">partition()</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="floating-chip floating-chip-one">
                <span className="text-violet-300">i</span>
                <span className="text-slate-500">pointer</span>
              </div>
              <div className="floating-chip floating-chip-two">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-slate-300">call stack: 3</span>
              </div>
            </div>
          </section>

          <section className="mt-8">
            <div className="flex items-end justify-between mb-4">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-slate-500">Choose a workspace</p>
                <h2 className="mt-1 text-lg font-bold text-slate-100">What do you want to explore?</h2>
              </div>
              <span className="hidden sm:block text-[11px] font-mono text-slate-600">05 modules available</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {homeCards.map((card) => {
                const Icon = card.icon;
                const preset = PRESETS.find((item) => item.mode === card.id) || PRESETS[0];
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => selectPreset(preset)}
                    className={`home-card group relative min-h-[154px] overflow-hidden text-left p-4 rounded-[18px] border bg-[#0d121e]/85 shadow-xl ${accentStyles[card.accent]} cursor-pointer`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="w-9 h-9 rounded-[10px] bg-white/[0.055] border border-white/[0.07] flex items-center justify-center">
                        <Icon className="w-[17px] h-[17px]" />
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-slate-200 group-hover:translate-x-1 transition-all" />
                    </div>
                    <h3 className="mt-5 text-[14px] font-bold text-slate-100">{card.title}</h3>
                    <p className="mt-1.5 text-[11px] leading-5 text-slate-500">{card.description}</p>
                    <span className="absolute right-3 bottom-3 text-[8px] font-mono uppercase tracking-[0.12em] text-slate-600 group-hover:text-slate-400">
                      {card.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </main>

        <ScenariosDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          onSelectScenario={handleSelectSavedScenario}
        />

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 border border-cyan-500/50 text-xs font-medium text-cyan-200 shadow-2xl">
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="workspace-screen min-h-screen flex flex-col text-slate-100">
      {/* Top Header */}
      <header className="workspace-header sticky top-0 z-30">
        <div className="max-w-[1680px] mx-auto px-4 py-2.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            {/* Brand */}
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="group flex items-center gap-3 text-left cursor-pointer"
              title="Go to home"
            >
              <div className="workspace-back group-hover:border-cyan-400/30">
                <ArrowLeft className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold tracking-tight text-white">CodeLens</h1>
                  <span className="workspace-live-badge">LIVE TRACE IDE</span>
                </div>
                <p className="text-[11px] text-slate-400 hidden sm:block">Visual execution workspace</p>
              </div>
            </button>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <div
                title="Scenario storage backend"
                className="workspace-db-status hidden xl:flex items-center gap-2 px-3 py-2 rounded-[10px]"
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-50 animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span>{dbMode}</span>
              </div>

              <button
                type="button"
                onClick={() => setIsDrawerOpen(true)}
                className="workspace-action flex items-center gap-2 px-3 py-2 rounded-[10px]"
              >
                <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden sm:inline">Scenarios</span>
                <span className="sm:hidden">Saved</span>
              </button>

              <button
                type="button"
                onClick={() => setIsShareOpen(true)}
                className="workspace-share flex items-center gap-2 px-3.5 py-2 rounded-[10px] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share
              </button>
            </div>
          </div>

          {/* Mode Tabs */}
          <nav className="workspace-mode-nav flex items-center gap-1 overflow-x-auto">
            {MODE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleModeSwitch(tab.id)}
                  className={`workspace-mode-tab flex items-center gap-1.5 px-3 py-2 rounded-[9px] text-xs font-medium transition cursor-pointer ${
                    active ? 'active text-cyan-200' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Subheader: Preset Pills & Scenario Title */}
      <div className="workspace-subheader">
        <div className="max-w-[1680px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="workspace-preset-list flex flex-wrap items-center gap-1.5">
            <div className="workspace-preset-label mr-1">
              <span>Preset</span>
              <span className="workspace-preset-count">{modePresets.length}</span>
            </div>
            {modePresets.map((p) => {
              const active = algorithm === p.algorithm;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPreset(p)}
                  className={`workspace-preset px-3 py-1.5 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                    active
                      ? 'active text-cyan-200'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {p.title}
                </button>
              );
            })}
          </div>
          <div className="workspace-scenario-context hidden md:flex items-center gap-2 max-w-[420px]">
            <span className="w-1 h-8 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
            <div className="min-w-0">
              <p className="text-[9px] font-mono uppercase tracking-[0.16em] text-slate-600">Current scenario</p>
              <p className="mt-0.5 text-[11px] text-slate-400 truncate">{scenarioTitle}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main 3-Column IDE Workspace */}
      <main className="flex-1 max-w-[1680px] w-full mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-3.5 overflow-hidden">
        {/* Left: Live Code Editor (4 cols) */}
        <section className="workspace-column lg:col-span-4 min-h-[380px] lg:h-[calc(100vh-200px)]">
          <CodeEditor
            code={code}
            onChange={(next) => {
              setCode(next);
              setIsDirty(true);
            }}
            activeLine={currentStep?.line}
            isDirty={isDirty}
            error={traceError}
            onRunTrace={() => (mode === 'sandbox' ? runCppProgram() : executeTrace(code, mode, stateJson))}
            compilerStatus={cppCompilerStatus}
            compilerProgress={cppCompilerProgress}
            isRunning={isCppRunning}
            showStdin={mode === 'sandbox'}
            stdin={cppStdin}
            onStdinChange={setCppStdin}
            onResetPreset={() => {
              const match = PRESETS.find((p) => p.algorithm === algorithm) || PRESETS[0];
              selectPreset(match);
            }}
          />
        </section>

        {/* Center: Interactive Visualizer + Playback Bar (5 cols) */}
        <section className="workspace-column lg:col-span-5 flex flex-col gap-3 min-h-[440px] lg:h-[calc(100vh-200px)]">
          <div className="flex-1 min-h-0">
            {mode === 'sorting' && (
              <SortingCanvas
                step={currentStep}
                isFinalStep={isFinalStep}
                arrayInput={stateJson?.array}
                onUpdateArray={handleUpdateArray}
                targetValue={stateJson?.target}
                onUpdateTarget={handleUpdateTarget}
                algorithm={algorithm}
              />
            )}

            {mode === 'graph' && (
              <GraphCanvas
                graphState={stateJson}
                onUpdateGraph={handleUpdateGraph}
                step={currentStep}
              />
            )}

            {mode === 'bst' && (
              <BstCanvas
                bstState={stateJson}
                onUpdateBst={handleUpdateBst}
                step={currentStep}
              />
            )}

            {mode === 'memory' && (
              <MemoryCanvas step={currentStep} onAppendOp={handleAppendMemoryOp} />
            )}

            {mode === 'sandbox' && (
              <div className="flex flex-col h-full gap-3">
                {currentStep?.array && currentStep.array.length > 0 ? (
                  <SortingCanvas
                    step={currentStep}
                    isFinalStep={isFinalStep}
                    arrayInput={currentStep.array}
                    onUpdateArray={handleUpdateArray}
                    algorithm="sandbox"
                  />
                ) : (
                  <MemoryCanvas step={currentStep} />
                )}
              </div>
            )}
          </div>

          <PlaybackBar
            currentIndex={currentIndex}
            totalSteps={steps.length}
            isPlaying={isPlaying}
            speed={speed}
            stepMessage={currentStep?.message}
            activeLine={currentStep?.line}
            onTogglePlay={() => {
              if (currentIndex >= steps.length - 1) setCurrentIndex(0);
              setIsPlaying((p) => !p);
            }}
            onStepForward={() => {
              setIsPlaying(false);
              setCurrentIndex((i) => Math.min(steps.length - 1, i + 1));
            }}
            onStepBackward={() => {
              setIsPlaying(false);
              setCurrentIndex((i) => Math.max(0, i - 1));
            }}
            onSeek={(idx) => {
              setIsPlaying(false);
              setCurrentIndex(idx);
            }}
            onJumpStart={() => {
              setIsPlaying(false);
              setCurrentIndex(0);
            }}
            onJumpEnd={() => {
              setIsPlaying(false);
              setCurrentIndex(Math.max(0, steps.length - 1));
            }}
            onChangeSpeed={setSpeed}
          />
        </section>

        {/* Right: Stack, Variables, Console & Metrics Inspector (3 cols) */}
        <aside className="workspace-column lg:col-span-3 min-h-[340px] lg:h-[calc(100vh-200px)]">
          <InspectorPanel step={currentStep} />
        </aside>
      </main>

      {/* Modals & Drawers */}
      <ShareModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        hashUrl={hashUrl}
        onSaveToDatabase={handleSaveToDatabase}
        defaultTitle={scenarioTitle}
        defaultDescription={scenarioDesc}
        dbMode={dbMode}
      />

      <ScenariosDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onSelectScenario={handleSelectSavedScenario}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 border border-cyan-500/50 text-xs font-medium text-cyan-200 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
