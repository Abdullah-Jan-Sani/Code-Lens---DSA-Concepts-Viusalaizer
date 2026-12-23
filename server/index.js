import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { nanoid } from 'nanoid';
import { scenarioStore } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3001;
const VALID_MODES = new Set(['sorting', 'graph', 'bst', 'memory', 'sandbox']);

app.use(cors());
app.use(express.json({ limit: '512kb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await scenarioStore.init();
    res.json({
      ok: true,
      service: 'codelens-api',
      database: scenarioStore.backend,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/scenarios', async (req, res) => {
  try {
    const { mode, q } = req.query;
    const scenarios = await scenarioStore.list({ mode, q });
    res.json({ scenarios, database: scenarioStore.backend });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list scenarios', details: err.message });
  }
});

app.get('/api/scenarios/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    if (!slug) {
      return res.status(400).json({ error: 'Scenario slug is required' });
    }
    const scenario = await scenarioStore.getBySlug(slug);
    if (!scenario) {
      return res.status(404).json({ error: 'Scenario not found' });
    }
    res.json({ scenario });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load scenario', details: err.message });
  }
});

app.post('/api/scenarios', async (req, res) => {
  try {
    const { title, description, mode, algorithm, code, state_json } = req.body || {};

    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Scenario title is required' });
    }
    if (!VALID_MODES.has(mode)) {
      return res.status(400).json({ error: `Invalid mode. Expected one of: ${Array.from(VALID_MODES).join(', ')}` });
    }
    if (!code || typeof code !== 'string') {
      return res.status(400).json({ error: 'Code is required' });
    }

    const slug = nanoid(8).toLowerCase();
    const created = await scenarioStore.create({
      slug,
      title: title.trim().slice(0, 160),
      description: typeof description === 'string' ? description.trim().slice(0, 500) : '',
      mode,
      algorithm: typeof algorithm === 'string' && algorithm.trim() ? algorithm.trim().slice(0, 64) : mode,
      code,
      state_json: state_json && typeof state_json === 'object' ? state_json : {},
    });

    res.status(201).json({
      scenario: created,
      shareQuery: `?scenario=${created.slug}`,
      database: scenarioStore.backend,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save scenario', details: err.message });
  }
});

app.delete('/api/scenarios/:slug', async (req, res) => {
  try {
    const deleted = await scenarioStore.deleteBySlug(String(req.params.slug || '').trim());
    if (!deleted) {
      return res.status(404).json({ error: 'Scenario not found or protected' });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete scenario', details: err.message });
  }
});

// Serve built SPA if dist/ exists
const distDir = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

scenarioStore
  .init()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`[CodeLens API] Listening on http://localhost:${PORT} (${scenarioStore.backend})`);
    });
  })
  .catch((err) => {
    console.error('[CodeLens API] Fatal startup error:', err);
    process.exit(1);
  });
