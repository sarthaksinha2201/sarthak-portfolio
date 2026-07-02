/* Simple in-memory TTL cache — used to avoid hammering GitHub API */
const store = new Map();

function set(key, value, ttlMs = 3600_000) {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function get(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { store.delete(key); return null; }
  return entry.value;
}

function del(key) { store.delete(key); }
function flush()  { store.clear(); }

module.exports = { set, get, del, flush };
