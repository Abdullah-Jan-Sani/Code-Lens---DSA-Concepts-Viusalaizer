import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { SEED_SCENARIOS } from './seedData.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const JSON_FILE = path.join(DATA_DIR, 'scenarios.json');
const SCHEMA_FILE = path.join(__dirname, 'schema.sql');

class ScenarioStore {
  constructor() {
    this.pool = null;
    this.backend = 'local-json';
    this.initPromise = null;
  }

  async init() {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._initInternal();
    return this.initPromise;
  }

  async _initInternal() {
    const databaseUrl = process.env.DATABASE_URL;
    if (databaseUrl) {
      try {
        const pool = new Pool({
          connectionString: databaseUrl,
          connectionTimeoutMillis: 2000,
        });
        await pool.query('SELECT 1');
        const schemaSql = await fs.readFile(SCHEMA_FILE, 'utf8');
        await pool.query(schemaSql);
        this.pool = pool;
        this.backend = 'postgresql';
        await this._seedPostgres();
        console.log('[CodeLens API] Connected to PostgreSQL');
        return;
      } catch (err) {
        console.warn(
          `[CodeLens API] PostgreSQL unavailable (${err.message}). Using persistent local JSON store.`
        );
      }
    } else {
      console.log('[CodeLens API] DATABASE_URL not set. Using persistent local JSON store.');
    }

    await this._initLocalJson();
  }

  async _seedPostgres() {
    const { rows } = await this.pool.query('SELECT COUNT(*)::int AS count FROM scenarios');
    if (rows[0].count > 0) return;

    for (const s of SEED_SCENARIOS) {
      await this.pool.query(
        `INSERT INTO scenarios (slug, title, description, mode, algorithm, code, state_json, is_featured)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
         ON CONFLICT (slug) DO NOTHING`,
        [
          s.slug,
          s.title,
          s.description,
          s.mode,
          s.algorithm,
          s.code,
          JSON.stringify(s.state_json),
          Boolean(s.is_featured),
        ]
      );
    }
  }

  async _initLocalJson() {
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      await fs.access(JSON_FILE);
    } catch {
      const now = new Date().toISOString();
      const seeded = SEED_SCENARIOS.map((s, idx) => ({
        id: idx + 1,
        ...s,
        views: 0,
        created_at: now,
        updated_at: now,
      }));
      await fs.writeFile(JSON_FILE, JSON.stringify(seeded, null, 2), 'utf8');
    }
    this.backend = 'local-json';
  }

  async _readJsonAll() {
    const raw = await fs.readFile(JSON_FILE, 'utf8');
    return JSON.parse(raw);
  }

  async _writeJsonAll(items) {
    await fs.writeFile(JSON_FILE, JSON.stringify(items, null, 2), 'utf8');
  }

  async list({ mode, q } = {}) {
    await this.init();
    if (this.backend === 'postgresql') {
      const clauses = [];
      const params = [];
      if (mode && mode !== 'all') {
        params.push(mode);
        clauses.push(`mode = $${params.length}`);
      }
      if (q && q.trim()) {
        params.push(`%${q.trim()}%`);
        clauses.push(`(title ILIKE $${params.length} OR description ILIKE $${params.length} OR algorithm ILIKE $${params.length})`);
      }
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const { rows } = await this.pool.query(
        `SELECT id, slug, title, description, mode, algorithm, code, state_json, views, is_featured, created_at, updated_at
         FROM scenarios
         ${where}
         ORDER BY is_featured DESC, created_at DESC
         LIMIT 100`,
        params
      );
      return rows;
    }

    let items = await this._readJsonAll();
    if (mode && mode !== 'all') {
      items = items.filter((item) => item.mode === mode);
    }
    if (q && q.trim()) {
      const needle = q.trim().toLowerCase();
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(needle) ||
          (item.description || '').toLowerCase().includes(needle) ||
          (item.algorithm || '').toLowerCase().includes(needle)
      );
    }
    return items.sort((a, b) => {
      if (Boolean(a.is_featured) !== Boolean(b.is_featured)) {
        return a.is_featured ? -1 : 1;
      }
      return new Date(b.created_at) - new Date(a.created_at);
    });
  }

  async getBySlug(slug) {
    await this.init();
    if (this.backend === 'postgresql') {
      const { rows } = await this.pool.query(
        `UPDATE scenarios
         SET views = views + 1
         WHERE slug = $1
         RETURNING id, slug, title, description, mode, algorithm, code, state_json, views, is_featured, created_at, updated_at`,
        [slug]
      );
      return rows[0] || null;
    }

    const items = await this._readJsonAll();
    const found = items.find((item) => item.slug === slug);
    if (!found) return null;
    found.views = (found.views || 0) + 1;
    await this._writeJsonAll(items);
    return found;
  }

  async create({ slug, title, description, mode, algorithm, code, state_json }) {
    await this.init();
    if (this.backend === 'postgresql') {
      const { rows } = await this.pool.query(
        `INSERT INTO scenarios (slug, title, description, mode, algorithm, code, state_json, is_featured)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, FALSE)
         RETURNING id, slug, title, description, mode, algorithm, code, state_json, views, is_featured, created_at, updated_at`,
        [slug, title, description || '', mode, algorithm, code, JSON.stringify(state_json || {})]
      );
      return rows[0];
    }

    const items = await this._readJsonAll();
    const now = new Date().toISOString();
    const nextId = items.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1;
    const created = {
      id: nextId,
      slug,
      title,
      description: description || '',
      mode,
      algorithm,
      code,
      state_json: state_json || {},
      views: 0,
      is_featured: false,
      created_at: now,
      updated_at: now,
    };
    items.unshift(created);
    await this._writeJsonAll(items);
    return created;
  }

  async deleteBySlug(slug) {
    await this.init();
    if (this.backend === 'postgresql') {
      const { rowCount } = await this.pool.query(
        'DELETE FROM scenarios WHERE slug = $1 AND is_featured = FALSE',
        [slug]
      );
      return rowCount > 0;
    }

    const items = await this._readJsonAll();
    const target = items.find((i) => i.slug === slug);
    if (!target || target.is_featured) return false;
    const filtered = items.filter((i) => i.slug !== slug);
    await this._writeJsonAll(filtered);
    return true;
  }
}

export const scenarioStore = new ScenarioStore();
