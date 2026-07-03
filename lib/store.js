const fs   = require('fs');
const path = require('path');

const DATA   = path.join(__dirname, '..', 'data');
const USE_KV = !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);

let redis;
if (USE_KV) {
  const { Redis } = require('@upstash/redis');
  redis = new Redis({
    url:   process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
}

// ── Local file helpers ────────────────────────────────────────────────────────

function readFile(file) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8')); }
  catch { return null; }
}

function writeFile(file, data) {
  try { fs.writeFileSync(path.join(DATA, file), JSON.stringify(data, null, 2)); }
  catch { /* read-only filesystem — no-op in production */ }
}

function tryParse(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') { try { return JSON.parse(val); } catch { return val; } }
  return val;
}

// ── Messages ──────────────────────────────────────────────────────────────────

const messages = {
  async getAll() {
    if (USE_KV) {
      const raw = await redis.get('portfolio:messages');
      const list = Array.isArray(raw) ? raw : (tryParse(raw) || []);
      return Array.isArray(list) ? list : [];
    }
    return (readFile('messages.json') || { messages: [] }).messages;
  },

  async save(msg) {
    if (USE_KV) {
      const raw  = await redis.get('portfolio:messages');
      const list = Array.isArray(raw) ? raw : (tryParse(raw) || []);
      list.unshift(msg);
      if (list.length > 500) list.length = 500;
      await redis.set('portfolio:messages', JSON.stringify(list));
      return;
    }
    const store = readFile('messages.json') || { messages: [] };
    store.messages.unshift(msg);
    writeFile('messages.json', store);
  },

  async markRead(id) {
    if (USE_KV) {
      const raw  = await redis.get('portfolio:messages');
      const list = Array.isArray(raw) ? raw : (tryParse(raw) || []);
      const m    = list.find(m => m.id === id);
      if (!m) return false;
      m.read = true;
      await redis.set('portfolio:messages', JSON.stringify(list));
      return true;
    }
    const store = readFile('messages.json') || { messages: [] };
    const m = store.messages.find(m => m.id === id);
    if (m) { m.read = true; writeFile('messages.json', store); }
    return !!m;
  },

  async delete(id) {
    if (USE_KV) {
      const raw      = await redis.get('portfolio:messages');
      const list     = Array.isArray(raw) ? raw : (tryParse(raw) || []);
      const filtered = list.filter(m => m.id !== id);
      if (filtered.length === list.length) return false;
      await redis.set('portfolio:messages', JSON.stringify(filtered));
      return true;
    }
    const store  = readFile('messages.json') || { messages: [] };
    const before = store.messages.length;
    store.messages = store.messages.filter(m => m.id !== id);
    if (store.messages.length !== before) { writeFile('messages.json', store); return true; }
    return false;
  },
};

// ── Analytics ─────────────────────────────────────────────────────────────────

const DEFAULTS = {
  pageViews: 0, uniqueVisitors: 0, visitorIPs: [], resumeDownloads: 0,
  projectClicks: {}, sectionViews: {}, contactFormSubmits: 0, events: [],
};

const analytics = {
  async trackVisitor(ip) {
    if (USE_KV) {
      const isNew       = await redis.sadd('portfolio:ips', ip);
      const pageViews   = await redis.hincrby('portfolio:stats', 'pageViews', 1);
      let uniqueVisitors;
      if (isNew > 0) {
        uniqueVisitors = await redis.hincrby('portfolio:stats', 'uniqueVisitors', 1);
      } else {
        uniqueVisitors = Number(await redis.hget('portfolio:stats', 'uniqueVisitors')) || 0;
      }
      return { pageViews, uniqueVisitors };
    }
    const a = readFile('analytics.json') || { ...DEFAULTS, visitorIPs: [] };
    a.pageViews = (a.pageViews || 0) + 1;
    if (!Array.isArray(a.visitorIPs)) a.visitorIPs = [];
    if (!a.visitorIPs.includes(ip)) {
      a.visitorIPs.push(ip);
      a.uniqueVisitors = (a.uniqueVisitors || 0) + 1;
    }
    writeFile('analytics.json', a);
    return { pageViews: a.pageViews, uniqueVisitors: a.uniqueVisitors };
  },

  async getPublic() {
    if (USE_KV) {
      const [stats, projects] = await Promise.all([
        redis.hgetall('portfolio:stats'),
        redis.hgetall('portfolio:projects'),
      ]);
      const s = stats || {};
      return {
        pageViews:       Number(s.pageViews)       || 0,
        uniqueVisitors:  Number(s.uniqueVisitors)  || 0,
        resumeDownloads: Number(s.resumeDownloads) || 0,
        projectClicks:   projects || {},
      };
    }
    const a = readFile('analytics.json') || DEFAULTS;
    return {
      pageViews:       a.pageViews       || 0,
      uniqueVisitors:  a.uniqueVisitors  || 0,
      resumeDownloads: a.resumeDownloads || 0,
      projectClicks:   a.projectClicks   || {},
    };
  },

  async getAll() {
    if (USE_KV) {
      const [stats, projects, sections, eventsRaw] = await Promise.all([
        redis.hgetall('portfolio:stats'),
        redis.hgetall('portfolio:projects'),
        redis.hgetall('portfolio:sections'),
        redis.lrange('portfolio:events', 0, 99),
      ]);
      const s      = stats || {};
      const events = (eventsRaw || []).map(tryParse).filter(Boolean);
      return {
        pageViews:          Number(s.pageViews)          || 0,
        uniqueVisitors:     Number(s.uniqueVisitors)     || 0,
        resumeDownloads:    Number(s.resumeDownloads)    || 0,
        contactFormSubmits: Number(s.contactFormSubmits) || 0,
        projectClicks:      projects  || {},
        sectionViews:       sections  || {},
        events,
      };
    }
    return { ...DEFAULTS, ...(readFile('analytics.json') || {}) };
  },

  async increment(key) {
    if (USE_KV) {
      await redis.hincrby('portfolio:stats', key, 1);
      return;
    }
    const a = readFile('analytics.json') || { ...DEFAULTS };
    a[key] = (a[key] || 0) + 1;
    writeFile('analytics.json', a);
  },

  async trackSection(section) {
    if (USE_KV) {
      await redis.hincrby('portfolio:sections', section, 1);
      return;
    }
    const a = readFile('analytics.json') || { ...DEFAULTS };
    if (!a.sectionViews) a.sectionViews = {};
    a.sectionViews[section] = (a.sectionViews[section] || 0) + 1;
    writeFile('analytics.json', a);
  },

  async trackProject(slug) {
    if (USE_KV) {
      await redis.hincrby('portfolio:projects', slug, 1);
      return;
    }
    const a = readFile('analytics.json') || { ...DEFAULTS };
    if (!a.projectClicks) a.projectClicks = {};
    a.projectClicks[slug] = (a.projectClicks[slug] || 0) + 1;
    writeFile('analytics.json', a);
  },

  async pushEvent(event) {
    if (USE_KV) {
      await redis.lpush('portfolio:events', JSON.stringify({ ...event, ts: new Date().toISOString() }));
      await redis.ltrim('portfolio:events', 0, 499);
      return;
    }
    const a = readFile('analytics.json') || { ...DEFAULTS };
    if (!Array.isArray(a.events)) a.events = [];
    a.events.push({ ...event, ts: new Date().toISOString() });
    if (a.events.length > 500) a.events = a.events.slice(-500);
    writeFile('analytics.json', a);
  },

  async clearEvents() {
    if (USE_KV) {
      await redis.del('portfolio:events');
      return;
    }
    const a = readFile('analytics.json') || { ...DEFAULTS };
    a.events = [];
    writeFile('analytics.json', a);
  },
};

module.exports = { messages, analytics };
