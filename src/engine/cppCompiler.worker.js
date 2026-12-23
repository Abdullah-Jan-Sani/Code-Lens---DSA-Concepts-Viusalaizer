import { createCompiler } from '@live-codes/clang-wasm';

let compiler;

self.addEventListener('message', async ({ data }) => {
  if (data.type === 'init') {
    try {
      compiler = await createCompiler('cpp', {
        baseUrl: new URL('/clang/', self.location.origin),
        std: 'gnu++20',
        onProgress: (progress) => self.postMessage({ type: 'progress', progress }),
      });
      self.postMessage({ type: 'ready' });
    } catch (error) {
      self.postMessage({ type: 'init-error', error: error.message || 'Unable to load the C++ compiler.' });
    }
    return;
  }

  if (data.type === 'run' && compiler) {
    try {
      const result = await compiler.run(data.code, data.input, {
        compileArgs: ['-O0'],
      });
      self.postMessage({ type: 'result', id: data.id, result });
    } catch (error) {
      self.postMessage({ type: 'run-error', id: data.id, error: error.message || 'C++ execution failed.' });
    }
  }
});
