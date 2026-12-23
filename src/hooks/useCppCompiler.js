import { useCallback, useEffect, useRef, useState } from 'react';

const INIT_TIMEOUT_MS = 120_000;
const RUN_TIMEOUT_MS = 15_000;

export default function useCppCompiler() {
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  const workerRef = useRef(null);
  const initPromiseRef = useRef(null);
  const initResolveRef = useRef(null);
  const initRejectRef = useRef(null);
  const runRef = useRef(null);
  const sequenceRef = useRef(0);
  const initTimerRef = useRef(null);

  const stopWorker = useCallback(() => {
    if (initTimerRef.current) clearTimeout(initTimerRef.current);
    workerRef.current?.terminate();
    workerRef.current = null;
    initPromiseRef.current = null;
    initResolveRef.current = null;
    initRejectRef.current = null;
  }, []);

  const initialize = useCallback(() => {
    if (initPromiseRef.current) return initPromiseRef.current;

    setStatus('loading');
    setProgress(0);
    let worker;
    try {
      worker = new Worker(new URL('../engine/cppCompiler.worker.js', import.meta.url), {
        type: 'module',
      });
    } catch (error) {
      setStatus('error');
      throw error;
    }
    workerRef.current = worker;

    const promise = new Promise((resolve, reject) => {
      initResolveRef.current = resolve;
      initRejectRef.current = reject;

      initTimerRef.current = setTimeout(() => {
        if (workerRef.current !== worker) return;
        stopWorker();
        setStatus('error');
        reject(new Error('Loading the C++ compiler timed out. Check your connection and try again.'));
      }, INIT_TIMEOUT_MS);

      worker.onmessage = ({ data }) => {
        if (workerRef.current !== worker) return;

        if (data.type === 'progress') {
          setProgress(data.progress);
        } else if (data.type === 'ready') {
          clearTimeout(initTimerRef.current);
          initTimerRef.current = null;
          setProgress(1);
          setStatus('ready');
          initResolveRef.current?.();
          initResolveRef.current = null;
          initRejectRef.current = null;
        } else if (data.type === 'init-error') {
          clearTimeout(initTimerRef.current);
          initTimerRef.current = null;
          setStatus('error');
          initRejectRef.current?.(new Error(data.error));
          initResolveRef.current = null;
          initRejectRef.current = null;
          worker.terminate();
          workerRef.current = null;
          initPromiseRef.current = null;
        } else if (data.type === 'result' && runRef.current?.id === data.id) {
          clearTimeout(runRef.current.timer);
          runRef.current.resolve(data.result);
          runRef.current = null;
          setIsRunning(false);
        } else if (data.type === 'run-error' && runRef.current?.id === data.id) {
          clearTimeout(runRef.current.timer);
          runRef.current.reject(new Error(data.error));
          runRef.current = null;
          setIsRunning(false);
        }
      };

      worker.onerror = (event) => {
        if (workerRef.current !== worker) return;
        const error = new Error(event.message || 'The C++ compiler worker stopped unexpectedly.');
        initRejectRef.current?.(error);
        initResolveRef.current = null;
        initRejectRef.current = null;
        if (runRef.current) {
          clearTimeout(runRef.current.timer);
          runRef.current.reject(error);
          runRef.current = null;
          setIsRunning(false);
        }
        stopWorker();
        setStatus('error');
      };

      worker.postMessage({ type: 'init' });
    });

    initPromiseRef.current = promise;
    return promise;
  }, [stopWorker]);

  const run = useCallback(
    async (code, input = '') => {
      if (runRef.current) throw new Error('A C++ program is already running.');
      await initialize();
      const worker = workerRef.current;
      if (!worker) throw new Error('The C++ compiler worker is unavailable. Try running again.');

      const id = ++sequenceRef.current;
      setIsRunning(true);

      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          if (runRef.current?.id !== id) return;
          runRef.current = null;
          stopWorker();
          setIsRunning(false);
          setStatus('idle');
          reject(new Error(`C++ execution exceeded ${RUN_TIMEOUT_MS / 1000} seconds. The program was stopped.`));
        }, RUN_TIMEOUT_MS);

        runRef.current = { id, resolve, reject, timer };
        worker.postMessage({ type: 'run', id, code, input });
      });
    },
    [initialize, stopWorker]
  );

  useEffect(
    () => () => {
      if (runRef.current) {
        clearTimeout(runRef.current.timer);
        runRef.current.reject(new Error('The C++ compiler was closed.'));
      }
      stopWorker();
    },
    [stopWorker]
  );

  return { status, progress, isRunning, run };
}
