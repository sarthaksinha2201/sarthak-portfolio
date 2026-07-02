const fs   = require('fs');
const path = require('path');

const DATA = path.join(__dirname, '..', 'data');

function read(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8'));
  } catch {
    return null;
  }
}

function write(file, data) {
  try {
    fs.writeFileSync(path.join(DATA, file), JSON.stringify(data, null, 2));
  } catch {
    /* Vercel / read-only filesystem — data lives in-memory for this invocation only */
  }
}

/* Convenience wrappers */
const messages = {
  getAll()       { return (read('messages.json') || { messages: [] }).messages; },
  save(msg)      {
    const store = read('messages.json') || { messages: [] };
    store.messages.unshift(msg);
    write('messages.json', store);
  },
  markRead(id)   {
    const store = read('messages.json') || { messages: [] };
    const m = store.messages.find(m => m.id === id);
    if (m) { m.read = true; write('messages.json', store); }
    return !!m;
  },
  delete(id)     {
    const store = read('messages.json') || { messages: [] };
    const before = store.messages.length;
    store.messages = store.messages.filter(m => m.id !== id);
    if (store.messages.length !== before) { write('messages.json', store); return true; }
    return false;
  },
};

const ANALYTICS_DEFAULTS = {
  pageViews: 0, uniqueVisitors: 0, visitorIPs: [], resumeDownloads: 0,
  projectClicks: { 'job-daddy': 0, nova: 0, 'up-electoral': 0, 'wash-forum': 0 },
  sectionViews: { about:0, education:0, experience:0, projects:0, skills:0, interests:0, volunteer:0, contact:0 },
  contactFormViews: 0, contactFormSubmits: 0, events: [],
};

const analytics = {
  get()  { return read('analytics.json') || { ...ANALYTICS_DEFAULTS }; },
  save(data) { write('analytics.json', data); },
  increment(key) {
    const a = this.get();
    if (key in a) { a[key]++; this.save(a); }
  },
  trackVisitor(ip) {
    const a = this.get();
    a.pageViews++;
    if (!a.visitorIPs.includes(ip)) {
      a.visitorIPs.push(ip);
      a.uniqueVisitors++;
    }
    this.save(a);
    return { pageViews: a.pageViews, uniqueVisitors: a.uniqueVisitors };
  },
  trackSection(section) {
    const a = this.get();
    if (section in a.sectionViews) { a.sectionViews[section]++; this.save(a); }
  },
  trackProject(slug) {
    const a = this.get();
    if (!(slug in a.projectClicks)) a.projectClicks[slug] = 0;
    a.projectClicks[slug]++;
    this.save(a);
  },
  pushEvent(event) {
    const a = this.get();
    a.events.push({ ...event, ts: new Date().toISOString() });
    /* Keep last 500 events only */
    if (a.events.length > 500) a.events = a.events.slice(-500);
    this.save(a);
  },
};

module.exports = { messages, analytics };
