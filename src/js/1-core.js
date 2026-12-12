/* ================= 小手机 · 内核 ================= */
'use strict';

/* ---------- 基础工具 ---------- */
const pad2 = n => String(n).padStart(2, '0');
const uid = (p) => (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const now = () => Date.now();
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const rand = (a, b) => a + Math.random() * (b - a);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uniq = arr => Array.from(new Set(arr));
const clone = o => JSON.parse(JSON.stringify(o));

function fmtClock(ts) { const d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function fmtDate(ts) { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function fmtDay(ts) { const d = new Date(ts), t = new Date(); const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, t)) return '今天 ' + fmtClock(ts);
  const y = new Date(t.getTime() - 86400000); if (same(d, y)) return '昨天 ' + fmtClock(ts);
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + fmtClock(ts); }
function fmtRel(ts) {
  if (!ts) return '';
  const s = Math.floor((now() - ts) / 1000);
  if (s < 60) return '刚刚';
  if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
  if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
  if (s < 86400 * 7) return Math.floor(s / 86400) + ' 天前';
  return fmtDate(ts);
}
function fmtDur(sec) { sec = Math.max(0, Math.round(sec)); return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60); }
function localTimeStr(d) {
  const x = d || new Date();
  const wd = '日一二三四五六'[x.getDay()];
  return x.getFullYear() + '-' + pad2(x.getMonth() + 1) + '-' + pad2(x.getDate()) + ' 周' + wd + ' ' + pad2(x.getHours()) + ':' + pad2(x.getMinutes());
}
function bytes(n) { if (!n) return '0 B'; const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return (n < 10 ? n.toFixed(1) : Math.round(n)) + ' ' + u[i]; }
function debounce(fn, ms) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; }
function daysTogether(start) {
  if (!start) return 0;
  const a = new Date(start + 'T00:00:00'); const b = new Date(); b.setHours(0, 0, 0, 0);
  if (isNaN(a.getTime())) return 0;
  return Math.max(0, Math.floor((b - a) / 86400000) + 1);
}
function todayISO() { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

/* ---------- 图标（1.5px 线性，全部手写，不用 emoji） ---------- */
const ICONS = {
  chat: '<path d="M4.6 7.2a2.6 2.6 0 0 1 2.6-2.6h9.6a2.6 2.6 0 0 1 2.6 2.6v5.4a2.6 2.6 0 0 1-2.6 2.6H10l-3.6 2.6v-2.6h-.6a1.2 1.2 0 0 1-1.2-1.2z"/><path d="M9.2 9.2h5.6M9.2 11.6h3.4"/>',
  chars: '<circle cx="12" cy="8.4" r="3.1"/><path d="M5.6 19.2c.7-3.1 3.3-4.8 6.4-4.8s5.7 1.7 6.4 4.8"/>',
  memory: '<path d="M5 6.2A2.2 2.2 0 0 1 7.2 4h9.6A2.2 2.2 0 0 1 19 6.2v11.6A2.2 2.2 0 0 1 16.8 20H7.2A2.2 2.2 0 0 1 5 17.8z"/><path d="M8.4 8.6h7.2M8.4 12h5.2M8.4 15.4h3.4"/><path d="M2.8 8.2v7.6"/>',
  workbench: '<rect x="3.6" y="7" width="16.8" height="12.4" rx="2.4"/><path d="M8.6 7V5.6A1.6 1.6 0 0 1 10.2 4h3.6a1.6 1.6 0 0 1 1.6 1.6V7"/><path d="M3.6 12.4h16.8M10.4 12.4v1.8h3.2v-1.8"/>',
  life: '<path d="M12 3.6l1.6 4.9 4.9 1.6-4.9 1.6L12 16.6l-1.6-4.9-4.9-1.6 4.9-1.6z"/><path d="M17.6 15.4l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"/>',
  shop: '<path d="M6 8.2h12l-1 10.2a1.8 1.8 0 0 1-1.8 1.6H8.8A1.8 1.8 0 0 1 7 18.4z"/><path d="M9 8.2V7a3 3 0 0 1 6 0v1.2"/>',
  notes: '<path d="M6 4.4h8.4L19 8.8v10.8H6z"/><path d="M14.2 4.4v4.6H19M9 12.6h6M9 15.4h4"/>',
  dress: '<path d="M12 4.6a1.5 1.5 0 1 1 1.5 1.5c-.8 0-1.5.6-1.5 1.4"/><path d="M12 7.5L4.6 12l7.4 2.4L19.4 12z"/><path d="M8 13.2v4.4M16 13.2v4.4"/>',
  settings: '<path d="M4.4 7.6h16M4.4 16.4h16"/><circle cx="9.2" cy="7.6" r="2.1"/><circle cx="14.8" cy="16.4" r="2.1"/>',
  plus: '<path d="M12 5.6v12.8M5.6 12h12.8"/>',
  back: '<path d="M14.6 5.8L8.4 12l6.2 6.2"/>',
  close: '<path d="M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4"/>',
  more: '<circle cx="6" cy="12" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r=".9" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r=".9" fill="currentColor" stroke="none"/>',
  edit: '<path d="M4.8 19.2l.6-4 10-10a1.7 1.7 0 0 1 2.4 0l1 1a1.7 1.7 0 0 1 0 2.4l-10 10z"/><path d="M14.6 6.2l3.2 3.2"/>',
  trash: '<path d="M5.6 7.4h12.8M9.4 7.4V5.6h5.2v1.8M7.4 7.4l.8 11a1.4 1.4 0 0 0 1.4 1.3h4.8a1.4 1.4 0 0 0 1.4-1.3l.8-11"/><path d="M10.2 10.8v5.4M13.8 10.8v5.4"/>',
  pin: '<path d="M9 4.6h6l-.7 5 3 3.2H6.7l3-3.2z"/><path d="M12 12.8v6"/>',
  play: '<path d="M8.4 6.4l9 5.6-9 5.6z"/>',
  pause: '<path d="M9 6.4v11.2M15 6.4v11.2"/>',
  down: '<path d="M12 5v13M6.6 13l5.4 5.4L17.4 13"/>',
  up: '<path d="M12 19V6M6.6 11l5.4-5.4L17.4 11"/>',
  check: '<path d="M5.4 12.6l4.2 4.2 9-9.6"/>',
  search: '<circle cx="11" cy="11" r="5.4"/><path d="M15.2 15.2l4 4"/>',
  signal: '<path d="M3 17h2.6v-4H3zM8.8 17h2.6V9H8.8zM14.6 17h2.6V5h-2.6z"/>',
  wifi: '<path d="M3 9.5a13 13 0 0 1 18 0M6.2 13a8.5 8.5 0 0 1 11.6 0M9.4 16.4a4 4 0 0 1 5.2 0"/><circle cx="12" cy="19" r=".8" fill="currentColor" stroke="none"/>',
  battery: '<rect x="2" y="7" width="17" height="10" rx="2.2"/><path d="M21 10.4v3.2"/><rect x="4" y="9" width="10" height="6" rx="1" fill="currentColor" stroke="none"/>',
  send: '<path d="M20 4.6L10.4 14.2M20 4.6l-6 15.4-3.6-5.8-5.8-3.6z"/>',
  clip: '<path d="M16.8 7.6l-7 7a2.4 2.4 0 0 1-3.4-3.4l7.6-7.6a3.6 3.6 0 0 1 5 5L11.4 16a1.6 1.6 0 0 1-2.3-2.3l6.2-6.1"/>',
  quote: '<path d="M6.6 6.8h4v4.4c0 3-1.6 4.6-4 5.2M15.4 6.8h4v4.4c0 3-1.6 4.6-4 5.2" stroke-linecap="round"/>',
  clock: '<circle cx="12" cy="12" r="7.4"/><path d="M12 7.8V12l3 1.8"/>',
  branch: '<circle cx="7" cy="6.4" r="1.9"/><circle cx="7" cy="17.6" r="1.9"/><circle cx="17" cy="9.6" r="1.9"/><path d="M7 8.3v7.4M17 11.5c0 3-3.6 2.8-6 4.2"/>',
  image: '<rect x="4" y="5.4" width="16" height="13.2" rx="2.2"/><circle cx="9" cy="10" r="1.5"/><path d="M4.6 16.4l4.6-4.2 3.4 3 2.6-2.2 4.2 3.6"/>',
  file: '<path d="M6.4 4.4h7l4.2 4.2v11H6.4z"/><path d="M13.4 4.4v4.2h4.2"/>',
  heart: '<path d="M12 19.4s-6.8-4.2-6.8-8.8a3.7 3.7 0 0 1 6.8-2.2 3.7 3.7 0 0 1 6.8 2.2c0 4.6-6.8 8.8-6.8 8.8z"/>',
  link: '<path d="M10.4 13.6a3.6 3.6 0 0 0 5.1 0l2.6-2.6a3.6 3.6 0 0 0-5.1-5.1l-1.3 1.3"/><path d="M13.6 10.4a3.6 3.6 0 0 0-5.1 0L5.9 13a3.6 3.6 0 0 0 5.1 5.1l1.3-1.3"/>',
  refresh: '<path d="M19 12a7 7 0 1 1-2.2-5.1"/><path d="M19.4 4.4v3.8h-3.8"/>',
  lock: '<rect x="5.6" y="10.4" width="12.8" height="9" rx="2.2"/><path d="M8.8 10.4V8a3.2 3.2 0 0 1 6.4 0v2.4"/>',
  info: '<circle cx="12" cy="12" r="7.6"/><path d="M12 11v5M12 8.2v.2"/>',
  camera: '<path d="M4.4 8.6A1.8 1.8 0 0 1 6.2 6.8h2l1.2-1.8h5.2l1.2 1.8h2a1.8 1.8 0 0 1 1.8 1.8v8a1.8 1.8 0 0 1-1.8 1.8H6.2a1.8 1.8 0 0 1-1.8-1.8z"/><circle cx="12" cy="12.4" r="3.1"/>',
  palette: '<path d="M12 3.8a8.2 8.2 0 0 0 0 16.4c1.3 0 1.8-.9 1.8-1.8 0-1.6 1-2 2.2-2h1.2a3 3 0 0 0 3-3A8.2 8.2 0 0 0 12 3.8z"/><circle cx="8.4" cy="10" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="7.6" r=".9" fill="currentColor" stroke="none"/><circle cx="15.6" cy="9.4" r=".9" fill="currentColor" stroke="none"/>',
  moon: '<path d="M18.4 14.8A7.2 7.2 0 0 1 9.2 5.6a7.6 7.6 0 1 0 9.2 9.2z"/>',
  eye: '<path d="M3.6 12S6.8 6.4 12 6.4 20.4 12 20.4 12 17.2 17.6 12 17.6 3.6 12 3.6 12z"/><circle cx="12" cy="12" r="2.4"/>',
  calendar: '<rect x="4.4" y="6" width="15.2" height="13.4" rx="2"/><path d="M4.4 10.2h15.2M8.6 4v3.4M15.4 4v3.4"/>',
  bow: '<path d="M11.3 11.1L5.9 9c-.8-.3-1.7.3-1.7 1.2v1.6c0 .9.9 1.5 1.7 1.2l5.4-2.1z" fill="currentColor" stroke="none"/><path d="M12.7 11.1L18.1 9c.8-.3 1.7.3 1.7 1.2v1.6c0 .9-.9 1.5-1.7 1.2l-5.4-2.1z" fill="currentColor" stroke="none"/><circle cx="12" cy="11.6" r="1.4" fill="currentColor" stroke="none"/><path d="M11.3 13.2l-1.4 4M12.7 13.2l1.4 4" stroke-width="1.1"/>',
  bunny: '<path d="M8.6 9.4C7.4 6.4 7.8 3.6 9.2 3.4c1.4-.2 2.2 2.4 2.2 5.2"/><path d="M15.4 9.4c1.2-3 .8-5.8-.6-6-1.4-.2-2.2 2.4-2.2 5.2"/><path d="M12 8.6c-3.4 0-5.4 2.4-5.4 5.2 0 3 2.4 5 5.4 5s5.4-2 5.4-5c0-2.8-2-5.2-5.4-5.2z"/><path d="M10.2 13.2v.2M13.8 13.2v.2M11 16h2"/>',
  music: '<path d="M9.4 17.2V6.6l8-1.6v10.4"/><circle cx="7" cy="17.6" r="2.4"/><circle cx="15" cy="15.4" r="2.4"/>',
  layers: '<path d="M12 4.4l7.6 3.8L12 12 4.4 8.2z"/><path d="M4.4 12.2l7.6 3.8 7.6-3.8M4.4 15.8l7.6 3.8 7.6-3.8"/>',
  star: '<path d="M12 4.2l2.2 5.1 5.4.5-4.1 3.6 1.2 5.3-4.7-2.8-4.7 2.8 1.2-5.3L4.4 9.8l5.4-.5z"/>',
  filter: '<path d="M4.6 6.4h14.8M7.4 12h9.2M10 17.6h4"/>',
  speaker: '<path d="M5.4 10v4h3.2l4 3.2V6.8l-4 3.2z"/><path d="M16 9.4a3.6 3.6 0 0 1 0 5.2M18.2 7.2a6.8 6.8 0 0 1 0 9.6"/>',
  arrowR: '<path d="M6 12h11M13 7.4l4.6 4.6L13 16.6"/>',
  chevD: '<path d="M7 9.6l5 5 5-5"/>',
  chevR: '<path d="M9.6 7l5 5-5 5"/>',
  sun: '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.6v2M12 18.4v2M3.6 12h2M18.4 12h2M6.1 6.1l1.4 1.4M16.5 16.5l1.4 1.4M17.9 6.1l-1.4 1.4M7.5 16.5L6.1 17.9"/>',
  tool: '<path d="M14.2 6.2a3.6 3.6 0 0 0 4.7 4.7L11 18.8a2.6 2.6 0 0 1-3.6-3.6z"/><path d="M6 4.4l3.6 3.6-1.8 1.8L4.2 6.2z"/>',
  users: '<circle cx="9.2" cy="9" r="2.8"/><path d="M4 18.4c.6-2.7 2.8-4.2 5.2-4.2s4.6 1.5 5.2 4.2"/><path d="M15.4 7a2.4 2.4 0 0 1 0 4.6M17 14.6c1.6.5 2.6 1.8 3 3.8"/>',
  bell: '<path d="M6.8 17.2h10.4l-1.2-2v-4a4.6 4.6 0 0 0-9.2 0v4z"/><path d="M10.4 17.2a1.6 1.6 0 0 0 3.2 0"/>',
  editBox: '<rect x="4" y="4.6" width="16" height="14.8" rx="2.2"/><path d="M8 9h8M8 12.4h5"/>',
  grid: '<rect x="4.4" y="4.4" width="6" height="6" rx="1.4"/><rect x="13.6" y="4.4" width="6" height="6" rx="1.4"/><rect x="4.4" y="13.6" width="6" height="6" rx="1.4"/><rect x="13.6" y="13.6" width="6" height="6" rx="1.4"/>'
};
const ICON_KEYS = Object.keys(ICONS);

/* ---------- 状态 ---------- */
function blankState() {
  return {
    v: 2,
    createdAt: now(),
    setupDone: false,
    startDate: '',
    user: { name: '', signature: '', avatarId: '', tz: 'Asia/Shanghai' },
    chars: [],
    windows: [],
    nodes: {},
    mem: { confirmed: [], candidates: [], quotes: [], summaries: [], archives: [], emotions: [] },
    channels: { confirmed: true, archive: false, summary: true, recall: true, raw: true, cross: true },
    threshold: 50,
    wb: {
      tasks: [], cards: [], files: [],
      life: { me: { today: '', mood: '', want: '', remember: '', at: 0 }, him: {} }
    },
    feed: [],
    evidence: [],
    desktop: {
      pages: [['chat', 'chars', 'memory', 'workbench']],
      dock: ['life', 'shop', 'notes', 'dress', 'settings'],
      widgets: [
        { id: 'postcard', on: true }, { id: 'polaroid', on: true }, { id: 'music', on: true }
      ],
      custom: []
    },
    theme: 'lace',
    dress: {
      bgId: '', bgGradient: '', bgColor: '', bgBlur: 0, bgDim: 18, bgMode: 'cover',
      font: '', css: '', js: '', chatBgId: '', chatCss: '', bubbleCss: '',
      accent: '', appIcons: {}, iconSize: 56, iconRadius: 18, labels: true
    },
    capsules: [],
    voices: [],
    diaries: [],
    box: {},
    stickers: [],
    favs: [],
    apiTools: [],
    models: [],
    voice: {
      on: false, baseUrl: 'https://api.minimax.io', apiKey: '', groupId: '',
      model: 'speech-02-hd', voiceId: '', speed: 1, vol: 1, pitch: 0, auto: false
    },
    prefs: {
      narratage: false, thinkCollapsed: true, timeAware: false, autoReply: false, proactiveGap: 45,
      delayMin: 3, delayMax: 10, fontSize: 15, bubble: 'lace',
      statusbar: true, showWidgets: true, saveTip: true
    },
    settingsEntries: [],
    promptOrder: ['sys', 'setPre', 'persona', 'setMid', 'user', 'meLife', 'hisLife', 'memory', 'setPost', 'recent'],
    polaroidImg: '',
    postcard: { bgId: '', mode: 'single' },
    music: { title: '', artist: '', duration: 214, played: 0, by: 'him' },
    notesRead: {},
    pomodoro: {
      focusMin: 25, breakMin: 5, mode: 'focus', running: false,
      endsAt: 0, remaining: 1500, goal: '', charId: '',
      aiTalk: true, aiTask: '给我写一句专注结束后看的小纸条',
      aiResult: '', lastWords: '', checkpointed: false,
      sessionToken: '', log: []
    }
  };
}

const S = Vue.reactive({
  ready: false,
  dbOk: true,
  bootError: '',
  route: { name: 'desktop', params: {} },
  stack: [],
  sheet: null,
  toastMsg: '',
  viewer: '',
  pending: {},
  typingAt: {},
  ui: { chatDrawer: false, deskPage: 0, editMode: false, chatScroll: 0 },
  data: blankState(),
  blobs: {},
  storage: { used: 0, quota: 0, groups: [] }
});

/* 数据读写：IndexedDB */
const DB = {
  db: null,
  failed: false,
  async open() {
    if (!('indexedDB' in window)) { this.failed = true; return false; }
    try {
      this.db = await new Promise((res, rej) => {
        const rq = indexedDB.open('xiaoshouji', 1);
        rq.onupgradeneeded = e => {
          const d = e.target.result;
          if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
          if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs');
        };
        rq.onsuccess = () => res(rq.result);
        rq.onerror = () => rej(rq.error || new Error('idb open failed'));
        rq.onblocked = () => rej(new Error('idb blocked'));
      });
      return true;
    } catch (e) {
      this.failed = true;
      S.dbOk = false;
      return false;
    }
  },
  tx(store, mode) { return this.db.transaction(store, mode).objectStore(store); },
  get(k) {
    return new Promise((res, rej) => {
      try { const r = this.tx('kv', 'readonly').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }
      catch (e) { rej(e); }
    });
  },
  put(k, v) {
    return new Promise((res, rej) => {
      try { const r = this.tx('kv', 'readwrite').put(v, k); r.onsuccess = () => res(true); r.onerror = () => rej(r.error); }
      catch (e) { rej(e); }
    });
  },
  putBlob(rec) {
    return new Promise((res, rej) => {
      try { const r = this.tx('blobs', 'readwrite').put(rec, rec.id); r.onsuccess = () => res(rec.id); r.onerror = () => rej(r.error); }
      catch (e) { rej(e); }
    });
  },
  getBlob(id) {
    return new Promise((res, rej) => {
      try { const r = this.tx('blobs', 'readonly').get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }
      catch (e) { rej(e); }
    });
  },
  allBlobs() {
    return new Promise((res, rej) => {
      try {
        const out = []; const r = this.tx('blobs', 'readonly').openCursor();
        r.onsuccess = e => { const c = e.target.result; if (c) { out.push(c.value); c.continue(); } else res(out); };
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
  },
  delBlob(id) {
    return new Promise((res) => {
      try { const r = this.tx('blobs', 'readwrite').delete(id); r.onsuccess = () => res(true); r.onerror = () => res(false); }
      catch (e) { res(false); }
    });
  },
  clear() {
    return new Promise((res) => {
      try { this.tx('kv', 'readwrite').clear(); this.tx('blobs', 'readwrite').clear(); res(true); }
      catch (e) { res(false); }
    });
  }
};

/* 持久化 */
const PERSIST_KEYS = ['v', 'createdAt', 'setupDone', 'startDate', 'user', 'chars', 'windows', 'nodes', 'mem', 'channels', 'threshold', 'wb', 'feed', 'evidence', 'desktop', 'theme', 'dress', 'models', 'prefs', 'settingsEntries', 'promptOrder', 'polaroidImg', 'postcard', 'music', 'notesRead', 'voice', 'stickers', 'capsules', 'voices', 'diaries', 'box', 'favs', 'apiTools', 'pomodoro'];
function persistable() {
  const o = {};
  PERSIST_KEYS.forEach(k => { o[k] = S.data[k]; });
  // 去掉只活在内存里的字段（计时器、流式状态、临时展开）
  const txt = JSON.stringify(o, (key, val) => {
    if (typeof key === 'string' && key.charAt(0) === '_') return undefined;
    if (key === 'streaming' || key === 'typing') return undefined;
    return val;
  });
  try { return JSON.parse(txt); } catch (e) { return clone(o); }
}
let saveTimer = null;
function saveNow(force) {
  if (!DB.db) return Promise.resolve(false);
  clearTimeout(saveTimer); saveTimer = null;
  return DB.put('state', persistable()).catch(e => { console.warn('保存失败', e); return false; });
}
const saveSoon = debounce(() => saveNow(), 450);
function touch() { saveSoon(); }
function toast(msg, ms) {
  S.toastMsg = msg || '';
  clearTimeout(toast._t);
  if (msg) toast._t = setTimeout(() => { S.toastMsg = ''; }, ms || 1800);
}
function nav(name, params) {
  S.stack.push({ name: S.route.name, params: S.route.params });
  S.route = { name, params: params || {} };
  S.ui.chatDrawer = false;
}
function replaceNav(name, params) { S.route = { name, params: params || {} }; }
function goBack() {
  const prev = S.stack.pop();
  if (prev) S.route = prev; else S.route = { name: 'desktop', params: {} };
  S.ui.chatDrawer = false;
}
function goHome() { S.stack = []; S.route = { name: 'desktop', params: {} }; S.ui.chatDrawer = false; }

/* 主题 */
function applyTheme() {
  let t = S.data.theme || 'lace';
  if (!THEMES.some(x => x.id === t)) t = 'lace';
  S.data.theme = t;
  document.body.setAttribute('data-theme', t);
  applyAccent();
}
function accentInk(hex) {
  try {
    const h = String(hex).replace('#', '');
    if (h.length !== 6) return '#231C25';
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return lum > 0.62 ? '#231C25' : '#FFFFFF';
  } catch (e) { return '#231C25'; }
}
function applyAccent() {
  const root = document.documentElement;
  const a = S.data.dress && S.data.dress.accent;
  if (a) {
    root.style.setProperty('--accent', a);
    root.style.setProperty('--accent-ink', accentInk(a));
  } else {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-ink');
  }
}
function fontCss(f) {
  if (f === 'serif') return 'var(--serif)';
  if (f === 'kai') return '"Kaiti SC","STKaiti","KaiTi",serif';
  if (f === 'round') return 'system-ui,"PingFang SC",sans-serif';
  return '';
}

/* 首次初始化 */
async function boot() {
  const ok = await DB.open();
  S.dbOk = ok;
  if (ok) {
    try {
      const saved = await DB.get('state');
      if (saved) {
        const base = blankState();
        const merged = Object.assign(base, saved);
        // 补齐新字段
        merged.wb = Object.assign(base.wb, saved.wb || {});
        merged.prefs = Object.assign(base.prefs, saved.prefs || {});
        merged.voice = Object.assign(base.voice, saved.voice || {});
        merged.capsules = saved.capsules || [];
        merged.voices = saved.voices || [];
        merged.diaries = saved.diaries || [];
        merged.box = saved.box || {};
        merged.stickers = saved.stickers || [];
        merged.favs = saved.favs || [];
        merged.apiTools = saved.apiTools || [];
        merged.pomodoro = Object.assign(base.pomodoro, saved.pomodoro || {});
        merged.desktop = Object.assign(base.desktop, saved.desktop || {});
        merged.mem = Object.assign(base.mem, saved.mem || {});
        merged.user = Object.assign(base.user, saved.user || {});
        merged.dress = Object.assign(base.dress, saved.dress || {});
        merged.dress.appIcons = Object.assign({}, (saved.dress && saved.dress.appIcons) || {});
        merged.desktop.widgets = (merged.desktop.widgets || []).filter(w => w.id !== 'dialog');
        if (!merged.desktop.widgets.length) merged.desktop.widgets = base.desktop.widgets.slice();
        S.data = merged;
      }
      Object.values(S.data.nodes || {}).forEach(n => { delete n.streaming; delete n._timer; });
      (S.data.windows || []).forEach(w => { delete w._timer; delete w._ctrl; w.injections = []; w.closed = !!w.closed; });
      (S.data.desktop.custom || []).forEach(c => { if (c.on === undefined) c.on = true; });
      const bl = await DB.allBlobs().catch(() => []);
      for (const rec of bl) {
        try { S.blobs[rec.id] = { url: URL.createObjectURL(rec.blob), type: rec.type, name: rec.name, size: rec.blob.size, at: rec.at }; }
        catch (e) { }
      }
    } catch (e) { console.warn('读取失败', e); S.bootError = '读取本地数据失败，已用空数据启动'; }
  }
  applyTheme();
  S.ready = true;
  if (!S.data.setupDone) S.route = { name: 'setup', params: {} };
  else if (S.route.name === 'setup') S.route = { name: 'desktop', params: {} };
  window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
  window.addEventListener('pagehide', () => { saveNow(); });
}

/* Blob 上传 */
function pickFile(accept) {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file'; if (accept) inp.accept = accept;
    inp.onchange = () => res(inp.files && inp.files[0] ? inp.files[0] : null);
    inp.click();
  });
}
async function putBlob(file, tag) {
  if (!file) return '';
  if (!DB.db) { toast('本地数据库不可用，图片无法保存'); return ''; }
  try {
    const id = uid('bl');
    const clean = file instanceof Blob ? file : new Blob([]);
    await DB.putBlob({ id, blob: clean, type: clean.type, name: file.name || tag || '', at: now() });
    S.blobs[id] = { url: URL.createObjectURL(clean), type: clean.type, name: file.name || '', size: clean.size, at: now() };
    return id;
  } catch (e) { console.warn(e); toast('图片保存失败'); return ''; }
}
function imgOf(id) { return (id && S.blobs[id] && S.blobs[id].url) || ''; }
function blobList() { return Object.keys(S.blobs).map(id => Object.assign({ id }, S.blobs[id])); }
function refIds() {
  const ids = new Set();
  const add = v => { if (typeof v === 'string' && /^bl_/.test(v)) ids.add(v); };
  add(S.data.user.avatarId); add(S.data.polaroidImg); add(S.data.postcard.bgId); add(S.data.dress.bgId); add(S.data.dress.chatBgId);
  Object.values(S.data.dress.appIcons || {}).forEach(add);
  S.data.chars.forEach(c => { add(c.avatarId); });
  S.data.wb.files.forEach(f => { add(f.blobId); });
  S.data.mem.archives.forEach(a => { add(a.blobId); });
  S.data.desktop.custom.forEach(c => { add(c.blobId); });
  S.data.music.cover && add(S.data.music.cover);
  (S.data.voices || []).forEach(v => add(v.blobId));
  (S.data.stickers || []).forEach(st => add(st.blobId));
  Object.values(S.data.nodes).forEach(n => { (n.attachments || []).forEach(a => add(a.blobId)); (n.variants || []).forEach(v => { (v.attachments || []).forEach(a => add(a.blobId)); }); });
  return ids;
}
async function gcBlobs() {
  const keep = refIds();
  let removed = 0, freed = 0;
  for (const id of Object.keys(S.blobs)) {
    if (!keep.has(id)) {
      freed += S.blobs[id].size || 0;
      try { URL.revokeObjectURL(S.blobs[id].url); } catch (e) { }
      delete S.blobs[id];
      await DB.delBlob(id); removed++;
    }
  }
  return { removed, freed };
}

/* 存储占用 */
async function calcUsage() {
  const d = S.data;
  const groups = [
    { name: '用户与角色', size: JSON.stringify([d.user, d.chars]).length },
    { name: '对话窗口', size: JSON.stringify([d.windows, d.nodes]).length },
    { name: '记忆', size: JSON.stringify(d.mem).length },
    { name: '工作台', size: JSON.stringify(d.wb).length },
    { name: '生活与证据', size: JSON.stringify([d.feed, d.evidence]).length },
    { name: '设置与主题', size: JSON.stringify([d.prefs, d.theme, d.dress, d.models, d.desktop, d.settingsEntries]).length },
    { name: '图片', size: Object.values(S.blobs).reduce((a, b) => a + (b.size || 0), 0) }
  ];
  let quota = 0;
  try { const est = await navigator.storage.estimate(); quota = est.quota || 0; } catch (e) { }
  S.storage.groups = groups;
  S.storage.used = groups.reduce((a, b) => a + b.size, 0);
  S.storage.quota = quota;
}

/* 导出 / 导入 */
function blobToDataURL(blob) {
  return new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(''); fr.readAsDataURL(blob); });
}
async function exportAll() {
  const blobs = {};
  for (const id of Object.keys(S.blobs)) {
    const rec = await DB.getBlob(id).catch(() => null);
    if (rec && rec.blob) blobs[id] = { type: rec.type, name: rec.name, data: await blobToDataURL(rec.blob) };
  }
  const pack = { app: 'xiaoshouji', version: 2, exportedAt: now(), state: persistable(), blobs };
  const str = JSON.stringify(pack);
  const blob = new Blob([str], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '我们之间的爱-备份-' + fmtDate(now()) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  toast('已导出备份 ' + bytes(str.length));
}
async function importAll(file) {
  const text = await file.text();
  let pack;
  try { pack = JSON.parse(text); } catch (e) { toast('文件不是有效的备份'); return false; }
  if (!pack || pack.app !== 'xiaoshouji' || !pack.state) { toast('这不是「我们之间的爱」的备份文件'); return false; }
  if (!DB.db) { toast('本地数据库不可用'); return false; }
  const st = Object.assign(blankState(), pack.state);
  st.wb = Object.assign(blankState().wb, pack.state.wb || {});
  st.prefs = Object.assign(blankState().prefs, pack.state.prefs || {});
  st.mem = Object.assign(blankState().mem, pack.state.mem || {});
  // 清空并写入
  await DB.clear();
  for (const id of Object.keys(pack.blobs || {})) {
    const b = pack.blobs[id];
    try {
      const resp = await fetch(b.data);
      const blob = await resp.blob();
      await DB.putBlob({ id, blob: new Blob([blob], { type: b.type || blob.type }), type: b.type, name: b.name, at: now() });
    } catch (e) { console.warn('图片导入失败', id, e); }
  }
  await DB.put('state', st);
  location.reload();
  return true;
}

/* 在线状态 */
function charStatus(char) {
  if (!char) return { dot: 'sleep', label: '还没人住进来' };
  const h = new Date().getHours();
  const sched = char.schedule || 'always';
  if (sched === 'night') {
    if (h < 7 || h >= 23) return { dot: 'on', label: '在线' };
    return { dot: 'sleep', label: '睡着了' };
  }
  if (sched === 'dayoff') {
    if (h >= 9 && h < 17) return { dot: 'away', label: '刚才在' };
    return { dot: 'on', label: '在线' };
  }
  return { dot: 'on', label: '在线' };
}
function lastActiveChar() {
  const p = mainChar();
  return p || S.data.chars[0] || null;
}
function mainChar() { return S.data.chars.find(c => c.primary) || null; }
function charById(id) { return S.data.chars.find(c => c.id === id) || null; }
function isAsleep(char) { return charStatus(char).dot === 'sleep'; }
function narrOn(char) { return !!(S.data.prefs.narratage || (char && char.room && char.room.narratage)); }

/* 文本解析：think / narratage / 双回车 */
const NARR_OPEN = /<narratage>|<narrtage>/i;
function parseRich(text) {
  const segs = [];
  let rest = String(text || '');
  const re = /<think>([\s\S]*?)<\/think>|<narratage>([\s\S]*?)<\/narratage>|<narrtage>([\s\S]*?)<\/narrtage>/gi;
  let m, last = 0;
  while ((m = re.exec(rest))) {
    if (m.index > last) segs.push({ type: 'text', text: rest.slice(last, m.index) });
    if (m[1] != null) segs.push({ type: 'think', text: m[1].trim() });
    else segs.push({ type: 'narr', text: (m[2] || m[3] || '').trim() });
    last = re.lastIndex;
  }
  if (last < rest.length) segs.push({ type: 'text', text: rest.slice(last) });
  if (!segs.length) segs.push({ type: 'text', text: rest });
  // 相邻的思维链合成一条，别叠成一串小折条
  const merged = [];
  segs.forEach(sg => {
    const last = merged[merged.length - 1];
    if (sg.type === 'think' && last && last.type === 'think') {
      last.text = (last.text ? last.text + '\n' : '') + sg.text;
    } else if (sg.type === 'text' && !sg.text.trim() && !last) {
      // 开头的空段丢掉
    } else {
      merged.push(sg);
    }
  });
  return merged.length ? merged : segs;
}
function splitBubbles(text) { return String(text || '').split(/\n{2,}/).map(s => s.trim()).filter(s => s.length); }
function stripThink(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<narratage>[\s\S]*?<\/narratage>/gi, '').replace(/<narrtage>[\s\S]*?<\/narrtage>/gi, '').trim();
}
function lastPreview(windowId) {
  const w = S.data.windows.find(x => x.id === windowId); if (!w) return '';
  const path = pathOf(w);
  const last = path[path.length - 1];
  if (!last) return '';
  const t = last.variants[last.vi || 0];
  return stripThink(t ? t.text : '').replace(/\s+/g, ' ').slice(0, 80);
}

/* 节点树 */
function windowOf(id) { return S.data.windows.find(w => w.id === id) || null; }
function nodeChildren(windowId, parentId) {
  return Object.values(S.data.nodes)
    .filter(n => n.windowId === windowId && (n.parentId || null) === (parentId || null))
    .sort((a, b) => (a.at || 0) - (b.at || 0));
}
function pathOf(win) {
  if (!win || !win.leafId) return [];
  const out = [];
  let id = win.leafId, guard = 0;
  while (id && guard++ < 500) {
    const n = S.data.nodes[id];
    if (!n) break;
    out.push(n); id = n.parentId;
  }
  return out.reverse();
}
function parentVariantId(node) {
  const v = node.variants[node.vi || 0];
  return v ? v.id : '';
}
function lastNodeOfWindow(win) { const p = pathOf(win); return p[p.length - 1] || null; }
function firstNodeOfWindow(win) { const p = pathOf(win); return p[0] || null; }

/* 聊天窗口 */
function windowsOf(charId) {
  return S.data.windows.filter(w => w.charId === charId).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.activeAt || 0) - (a.activeAt || 0));
}
function createWindow(char, title) {
  const win = {
    id: uid('w'), charId: char.id, title: title || '新窗口', pinned: false,
    createdAt: now(), activeAt: now(), leafId: '', summary: '', summaryAt: 0, lastSleepAt: 0, unread: 0
  };
  S.data.windows.push(win);
  return S.data.windows.find(w => w.id === win.id);
}
function joinedChars() {
  return S.data.chars.filter(c => S.data.windows.some(w => w.charId === c.id));
}
function charLastMsg(charId) {
  let best = null;
  S.data.windows.filter(w => w.charId === charId).forEach(w => {
    const p = pathOf(w); const n = p[p.length - 1];
    if (n && (!best || n.at > best.at)) best = n;
  });
  if (!best) return '';
  const v = best.variants[best.vi || 0];
  return v ? stripThink(v.text) : '';
}
function charLastAt(charId) {
  let t = 0;
  S.data.windows.filter(w => w.charId === charId).forEach(w => {
    const p = pathOf(w); const n = p[p.length - 1]; if (n && n.at > t) t = n.at;
  });
  return t;
}

/* 记忆工具 */
/* ---------- 记忆检索：没有向量，用字面 + 时间 + 分量打分 ---------- */
function memNorm(s) { return String(s || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, ''); }
function memGrams(s) {
  const t = memNorm(s), bi = new Set(), uni = new Set();
  for (let i = 0; i < t.length; i++) { uni.add(t[i]); if (i + 1 < t.length) bi.add(t.slice(i, i + 2)); }
  return { bi, uni, len: t.length };
}
/* 中文没空格，按「整句命中 / 双字覆盖 / 单字覆盖」叠起来，
   于是一句「胃疼」也能捞到「胃不舒服」。 */
function memScore(text, q) {
  const a = memGrams(text), b = memGrams(q);
  if (!a.len || !b.len) return 0;
  const t = memNorm(text), qq = memNorm(q);
  let s = 0;
  if (t.includes(qq)) s += 8;
  let hitBi = 0; b.bi.forEach(k => { if (t.includes(k)) hitBi++; });
  let hitUni = 0; b.uni.forEach(k => { if (t.includes(k)) hitUni++; });
  s += (b.bi.size ? hitBi / b.bi.size : 0) * 6;
  s += (hitUni / b.uni.size) * 3;
  return s;
}
/* 越新的事越容易被想起，但不是决定性的 */
function memFresh(item) {
  const at = (item && item.at) || 0;
  if (!at) return 0;
  const days = Math.max(0, (Date.now() - at) / 86400000);
  return 2 * Math.exp(-days / 180);
}
function memSearch(query, charId) {
  const q = (query || '').trim();
  const rank = (arr, getText) => arr
    .filter(m => !charId || m.charId === charId)
    .map(m => {
      const rel = memScore(getText(m), q);
      return { m, rel, s: rel + (m.important ? 3 : 0) + memFresh(m) };
    })
    .filter(x => !q || x.rel > 0.2)
    .sort((a, b) => b.s - a.s)
    .map(x => x.m);
  return {
    confirmed: rank(S.data.mem.confirmed, m => m.text).slice(0, 8).map(m => ({ text: m.text, source: m.source || '确认记忆' })),
    candidates: rank(S.data.mem.candidates, m => m.text).slice(0, 6).map(m => ({ text: m.text })),
    quotes: rank(S.data.mem.quotes, m => m.text).slice(0, 6).map(m => ({ text: m.text, source: m.source || '历史原话', at: m.at })),
    summaries: rank(S.data.mem.summaries, m => m.text).slice(0, 4).map(m => m.text),
    archives: rank(S.data.mem.archives, a => [a.title, a.summary, a.body].filter(Boolean).join(' '))
      .slice(0, 10).map(a => ({ title: a.title, summary: a.summary }))
  };
}

/* 工作台写入 */
function wbAddTask(o) {
  const t = {
    id: uid('t'), title: o.title || '未命名任务', owner: o.owner || 'him',
    status: o.status || 'todo', due: o.due || '', windowId: o.windowId || '', charId: o.charId || '',
    at: now(), note: o.note || '', by: o.by || 'me'
  };
  S.data.wb.tasks.unshift(t);
  addEvidence('workbench_write', { kind: 'task', title: t.title }, '任务已创建：' + t.title);
  addFeed(t.charId, 'work', '他记下了一件要做的事：' + t.title, { kind: 'task', id: t.id });
  touch(); return t;
}
function wbAddCard(o) {
  const c = {
    id: uid('c'), title: o.title || '未命名卡片', body: o.body || '', kind: o.kind || 'text',
    pinned: false, charId: o.charId || '', windowId: o.windowId || '', at: now(), by: o.by || 'me'
  };
  S.data.wb.cards.unshift(c);
  addEvidence('workbench_write', { kind: 'card', title: c.title }, '卡片已落成：' + c.title);
  addFeed(c.charId, 'work', '他留了一张卡片：' + c.title, { kind: 'card', id: c.id });
  touch(); return c;
}
function addEvidence(name, args, result, ms, nodeId) {
  const ev = { id: uid('ev'), name, args, result, ms: ms || 0, at: now(), injected: false, nodeId: nodeId || '' };
  S.data.evidence.unshift(ev);
  if (S.data.evidence.length > 300) S.data.evidence.length = 300;
  if (nodeId && S.data.nodes[nodeId]) {
    const n = S.data.nodes[nodeId];
    (n.evidence = n.evidence || []).push(ev.id);
  }
  return ev;
}
function addFeed(charId, type, text, ref) {
  S.data.feed.unshift({ id: uid('f'), charId: charId || '', type: type || 'work', text, ref: ref || null, at: now(), acted: false });
  if (S.data.feed.length > 200) S.data.feed.length = 200;
}

/* 模型调用 */
function modelFor(char) {
  if (!char) return null;
  if (char.modelId) { const m = S.data.models.find(x => x.id === char.modelId); if (m) return m; }
  return S.data.models.find(m => m.isDefault) || S.data.models[0] || null;
}
function apiBase(m) { return (m.baseUrl || '').replace(/\/+$/, ''); }
function normBase(m) {
  let b = apiBase(m).replace(/\/chat\/completions$/, '').replace(/\/messages$/, '');
  if (!/\/v1$/.test(b)) b += '/v1';
  return b;
}
function openaiTools(char) {
  const t = [];
  const perm = char.tools || {};
  if (perm.memory !== false) {
    t.push({
      type: 'function',
      function: {
        name: 'memory_search', description: '在记忆库里检索与当前话题相关的确认记忆、历史原话和档案标题。需要更准确的旧信息时调用。',
        parameters: { type: 'object', properties: { query: { type: 'string', description: '检索关键词或一句话' } }, required: ['query'] }
      }
    });
    t.push({
      type: 'function',
      function: {
        name: 'memory_archive_read', description: '按标题读取一条记忆档案的正文。目录里的摘要不够时再用。',
        parameters: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] }
      }
    });
  }
  if (perm.voice !== false && voiceReady()) {
    t.push({
      type: 'function',
      function: {
        name: 'voice_send', description: '发一条语音条。把你此刻想说的话直接念出来，会比文字近一些。一次只发一条，话要短。',
        parameters: { type: 'object', properties: { text: { type: 'string', description: '要念出来的话，二十字以内最好' } }, required: ['text'] }
      }
    });
  }
  (S.data.apiTools || []).filter(x => x.enabled !== false).forEach(tool => {
    t.push({
      type: 'function',
      function: {
        name: 'custom_' + tool.id,
        description: (tool.desc || tool.name || '自定义工具') + '（把要交给它的内容放进 input。）',
        parameters: {
          type: 'object',
          properties: { input: { type: 'string', description: '交给这个工具的内容，一句话或一段 JSON 都行' } },
          required: ['input']
        }
      }
    });
  });
  if (perm.sticker !== false && (S.data.stickers || []).length) {
    t.push({
      type: 'function',
      function: {
        name: 'sticker_send', description: '发一个表情包。像真人发图那样，聊到兴头上时用，一次只发一个。',
        parameters: { type: 'object', properties: { name: { type: 'string', description: '表情包名字' } }, required: ['name'] }
      }
    });
  }
  if (perm.fileRead || perm.fileWrite) {
    t.push({
      type: 'function',
      function: {
        name: 'file_list', description: '列出工作台里的文件（名字、类型、大小）。',
        parameters: { type: 'object', properties: {} }
      }
    });
  }
  if (perm.fileWrite) {
    t.push({
      type: 'function',
      function: {
        name: 'file_write', description: '在工作台里新建或覆盖一个文本文件（代码、笔记、清单都行）。会真的存下来，之后还能读。',
        parameters: {
          type: 'object', properties: {
            name: { type: 'string', description: '文件名，带扩展名，比如 note.md、main.py' },
            content: { type: 'string', description: '文件内容，纯文本' }
          }, required: ['name', 'content']
        }
      }
    });
  }
  if (perm.workbenchRead) t.push({
    type: 'function',
    function: {
      name: 'workbench_read', description: '读工作台最近的待办和卡片标题，了解她手头在忙什么。',
      parameters: { type: 'object', properties: {} }
    }
  });
  if (perm.workbenchWrite) t.push({
    type: 'function',
    function: {
      name: 'workbench_write', description: '把要做的事记成任务，或把产出的成果落成工作台卡片。只在你真的需要替她记住/交付时调用。',
      parameters: {
        type: 'object', properties: {
          kind: { type: 'string', enum: ['task', 'card'] },
          title: { type: 'string' }, body: { type: 'string' }, owner: { type: 'string', enum: ['me', 'him'] }, due: { type: 'string' }
        }, required: ['kind', 'title']
      }
    }
  });
  if (perm.fileRead) t.push({
    type: 'function', function: {
      name: 'file_read', description: '按文件名读取工作台里文本文件的内容。',
      parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] }
    }
  });
  const cfg = modelFor(char);
  if (perm.image && cfg && cfg.image) t.push({
    type: 'function', function: {
      name: 'image_gen', description: '生成一张图片并放进这条回复的附件里。只在真的需要画面时调用。',
      parameters: { type: 'object', properties: { prompt: { type: 'string' } }, required: ['prompt'] }
    }
  });
  if (perm.web) t.push({
    type: 'function', function: {
      name: 'web_fetch', description: '抓取一个网页的纯文本。只在需要查证时调用，可能被跨域拦截。',
      parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] }
    }
  });
  return t;
}
function claudeTools(char) {
  return openaiTools(char).map(t => ({
    name: t.function.name, description: t.function.description, input_schema: t.function.parameters
  }));
}

async function callOpenAI(cfg, messages, tools, onDelta, signal) {
  const url = normBase(cfg) + '/chat/completions';
  const body = {
    model: cfg.model || 'gpt-4o-mini',
    messages, temperature: Number(cfg.temp == null ? 0.9 : cfg.temp),
    max_tokens: Number(cfg.maxTokens || 1024), stream: true
  };
  if (tools && tools.length) { body.tools = tools; body.tool_choice = 'auto'; }
  const resp = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (cfg.apiKey || '') },
    body: JSON.stringify(body), signal
  });
  if (!resp.ok) { const t = await resp.text().catch(() => ''); throw new Error('HTTP ' + resp.status + ' ' + t.slice(0, 300)); }
  const reader = resp.body.getReader(); const dec = new TextDecoder();
  let buf = '', text = '', toolCalls = [], reasoning = '';
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    const parts = buf.split('\n'); buf = parts.pop();
    for (const line of parts) {
      const s = line.trim(); if (!s.startsWith('data:')) continue;
      const data = s.slice(5).trim(); if (data === '[DONE]') continue;
      let obj; try { obj = JSON.parse(data); } catch (e) { continue; }
      const ch = obj.choices && obj.choices[0]; if (!ch) continue;
      const d = ch.delta || {};
      const rsn = d.reasoning_content || d.reasoning || '';
      if (rsn) { reasoning += rsn; onDelta && onDelta(text, '', reasoning); }
      if (d.content) { text += d.content; onDelta && onDelta(text, d.content, reasoning); }
      if (d.tool_calls) {
        d.tool_calls.forEach(tc => {
          const i = (typeof tc.index === 'number') ? tc.index : 0;
          if (!toolCalls[i]) toolCalls[i] = { id: '', name: '', args: '' };
          if (tc.id) toolCalls[i].id = tc.id;
          const fn = tc.function || {};
          if (fn.name) {
            // 有的网关每次发全名，有的只发一次，别拼成 file_writefile_write
            if (!toolCalls[i].name.endsWith(fn.name)) toolCalls[i].name += fn.name;
          }
          if (fn.arguments != null) {
            const frag = typeof fn.arguments === 'string' ? fn.arguments : JSON.stringify(fn.arguments);
            const cur = toolCalls[i].args || '';
            // 增量式是一段段拼；也有网关每次回全量 JSON，那种要覆盖
            if (frag.trim().charAt(0) === '{' && cur.trim().charAt(0) === '{') toolCalls[i].args = frag;
            else toolCalls[i].args = cur + frag;
          }
        });
      }
    }
  }
  return { text, toolCalls: toolCalls.filter(Boolean), reasoning };
}

async function callClaude(cfg, system, messages, tools, onDelta, signal) {
  const url = normBase(cfg) + '/messages';
  const body = {
    model: cfg.model || 'claude-3-5-sonnet-latest', max_tokens: Number(cfg.maxTokens || 1024),
    temperature: Number(cfg.temp == null ? 0.9 : cfg.temp), system, messages, stream: true
  };
  if (tools && tools.length) body.tools = tools;
  const resp = await fetch(url, {
    method: 'POST', headers: {
      'Content-Type': 'application/json', 'x-api-key': cfg.apiKey || '',
      'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify(body), signal
  });
  if (!resp.ok) { const t = await resp.text().catch(() => ''); throw new Error('HTTP ' + resp.status + ' ' + t.slice(0, 300)); }
  const reader = resp.body.getReader(); const dec = new TextDecoder();
  let buf = '', text = '', toolCalls = [];
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    const parts = buf.split('\n'); buf = parts.pop();
    for (const line of parts) {
      const s = line.trim(); if (!s.startsWith('data:')) continue;
      const data = s.slice(5).trim();
      let obj; try { obj = JSON.parse(data); } catch (e) { continue; }
      if (obj.type === 'content_block_start' && obj.content_block && obj.content_block.type === 'tool_use') {
        toolCalls[obj.index] = { id: obj.content_block.id, name: obj.content_block.name, args: '' };
      } else if (obj.type === 'content_block_delta') {
        const d = obj.delta || {};
        if (d.type === 'text_delta' && d.text) { text += d.text; onDelta && onDelta(text, d.text); }
        if (d.type === 'input_json_delta' && toolCalls[obj.index]) toolCalls[obj.index].args += d.partial_json || '';
      } else if (obj.type === 'message_delta' && obj.delta && obj.delta.stop_reason) { /* end */ }
    }
  }
  return { text, toolCalls: toolCalls.filter(Boolean) };
}

async function callModel(cfg, payload, onDelta, signal) {
  if (!cfg) throw new Error('没有可用模型');
  if (cfg.protocol === 'claude') return callClaude(cfg, payload.system, payload.messages, payload.tools, onDelta, signal);
  let msgs = payload.messages || [];
  if (payload.system && (!msgs[0] || msgs[0].role !== 'system')) {
    msgs = [{ role: 'system', content: payload.system }].concat(msgs);
  }
  return callOpenAI(cfg, msgs, payload.tools, onDelta, signal);
}

/* 工具执行 */
async function runTool(name, args, ctx) {
  const t0 = performance.now();
  let result = '';
  try {
    if (name === 'memory_search') {
      const q = (args.query || '').trim();
      const r = memSearch(q, ctx.char && ctx.char.id);
      const raw = [];
      if (q) {
        Object.values(S.data.nodes).forEach(n => {
          const w = S.data.windows.find(x => x.id === n.windowId);
          if (!w || (ctx.char && w.charId !== ctx.char.id)) return;
          const t = stripThink(textOfNode(n));
          if (!t) return;
          const s = memScore(t, q);
          if (s > 0.2) raw.push({ s, at: n.at, text: t.slice(0, 160), window: w.title });
        });
      }
      r.raw = raw.sort((a, b) => b.s - a.s || b.at - a.at).slice(0, 5).map(x => ({ at: x.at, text: x.text, window: x.window }));
      result = JSON.stringify(r, null, 1).slice(0, 2400);
    } else if (name === 'memory_archive_read') {
      const a = S.data.mem.archives.find(x => x.title === args.title || x.id === args.title);
      result = a ? ('档案「' + a.title + '」正文：\n' + (a.body || a.text || '').slice(0, 5000)) : ('没有这篇档案：' + args.title);
    } else if (name.indexOf('custom_') === 0) {
      const tool = (S.data.apiTools || []).find(t => ('custom_' + t.id) === name);
      if (!tool) throw new Error('没有这个自定义工具');
      const ctrl2 = new AbortController();
      const timer = setTimeout(() => ctrl2.abort(), 25000);
      try {
        const resp = await fetch(tool.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tool: tool.name, input: args.input == null ? '' : args.input, args,
            char: ctx.char ? { id: ctx.char.id, name: ctx.char.name } : null,
            window: ctx.win ? { id: ctx.win.id, title: ctx.win.title } : null,
            at: now()
          }),
          signal: ctrl2.signal
        });
        const txt = await resp.text();
        if (!resp.ok) throw new Error('HTTP ' + resp.status + ' ' + txt.slice(0, 160));
        let out = txt;
        try { const j = JSON.parse(txt); out = (j && (j.result != null ? String(j.result) : JSON.stringify(j))); } catch (e) { }
        result = String(out || '').slice(0, 3000);
      } catch (e) {
        result = '工具失败：' + (e.name === 'AbortError' ? '超时' : (e.message || '请求失败')) + '（跨域或地址不对时会这样）';
      } finally { clearTimeout(timer); }
    } else if (name === 'voice_send') {
      const line = String(args.text || '').trim();
      if (!line) throw new Error('要说的话不能空');
      if (!voiceReady()) throw new Error('语音没配置好');
      const blob = await ttsFetch(line);
      const id = await putBlob(blob, 'voice');
      if (!id) throw new Error('语音存不下来');
      const dur = Math.max(2, Math.round(line.length * 0.22));
      if (ctx.node) ctx.node.pendingVoice = { blobId: id, text: line, dur };
      result = '发了一条语音：' + line;
    } else if (name === 'sticker_send') {
      const list = S.data.stickers || [];
      const st = list.find(x => x.name === args.name) || list.find(x => args.name && x.name.indexOf(args.name) >= 0) || list.find(x => args.name && args.name.indexOf(x.name) >= 0);
      if (!st) result = '没有这个表情包：' + args.name;
      else {
        if (ctx.node) ctx.node.pendingSticker = st.id;
        result = '发了一个表情包：' + st.name;
      }
    } else if (name === 'workbench_read') {
      const tasks = S.data.wb.tasks.filter(t => t.status !== 'done').slice(0, 10).map(t => '- ' + t.title + (t.due ? '（截止 ' + t.due + '）' : ''));
      const cards = S.data.wb.cards.slice(0, 6).map(c => '- ' + c.title);
      result = '待办：\n' + (tasks.join('\n') || '（空）') + '\n最近卡片：\n' + (cards.join('\n') || '（空）');
    } else if (name === 'workbench_write') {
      if (args.kind === 'task') {
        const t = wbAddTask({ title: args.title, owner: args.owner || 'him', due: args.due || '', charId: ctx.char && ctx.char.id, windowId: ctx.win && ctx.win.id, by: 'him' });
        result = '已创建任务：' + t.title;
      } else {
        const c = wbAddCard({ title: args.title, body: args.body || '', charId: ctx.char && ctx.char.id, windowId: ctx.win && ctx.win.id, by: 'him' });
        result = '已创建卡片：' + c.title;
      }
    } else if (name === 'file_list') {
      const fs = (S.data.wb.files || []).slice(0, 40).map(f => '- ' + f.name + (f.size ? ('（' + Math.round(f.size / 1024 * 10) / 10 + 'KB）') : ''));
      result = fs.length ? ('工作台文件：\n' + fs.join('\n')) : '工作台里还没有文件。';
    } else if (name === 'file_write') {
      const nm = String(args.name || '').trim();
      if (!nm) throw new Error('缺少参数 name 和 content。重新调用 file_write，把文件名和完整内容一起传进来，不能留空。');
      const text = String(args.content == null ? '' : args.content);
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const id = await putBlob(blob, 'file');
      if (!id) throw new Error('文件存不下来');
      const exist = (S.data.wb.files || []).find(f => f.name === nm && (!ctx.char || f.charId === ctx.char.id));
      if (exist) {
        exist.blobId = id; exist.size = blob.size; exist.at = now();
      } else {
        S.data.wb.files.unshift({ id: uid('f'), name: nm, blobId: id, type: 'text/plain', size: blob.size, source: '他写的', charId: ctx.char && ctx.char.id || '', at: now() });
      }
      if (ctx.node) {
        const v = ctx.node.variants[ctx.node.vi || 0];
        if (v) {
          v.attachments = (v.attachments || []).concat([{ blobId: id, name: nm, type: 'text/plain', size: blob.size }]);
        }
      }
      touch();
      result = '已写入工作台文件：' + nm + '（' + text.length + ' 字），已经放在这条回复里';
    } else if (name === 'file_read') {
      const f = S.data.wb.files.find(x => x.name === args.name || x.id === args.name);
      if (!f) result = '没有找到这个文件：' + args.name;
      else {
        const rec = await DB.getBlob(f.blobId).catch(() => null);
        if (!rec) result = '文件内容已丢失';
        else if (/text|json|md|csv/.test(rec.type || '') || /\.(txt|md|json|csv|js|css|html)$/i.test(f.name)) result = (await rec.blob.text()).slice(0, 4000);
        else result = '这个文件不是纯文本，无法直接读取。';
      }
    } else if (name === 'image_gen') {
      const cfg = modelFor(ctx.char);
      if (!cfg || !cfg.image) throw new Error('当前角色没有开启生图');
      const url = normBase(cfg) + '/images/generations';
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (cfg.apiKey || '') },
        body: JSON.stringify({ model: cfg.imageModel || 'gpt-image-1', prompt: args.prompt, n: 1, size: '1024x1024' })
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const item = (j.data || [])[0] || {};
      let blob = null;
      if (item.b64_json) {
        const bin = atob(item.b64_json); const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        blob = new Blob([arr], { type: 'image/png' });
      } else if (item.url) {
        const resp = await fetch(item.url); blob = await resp.blob();
      }
      if (!blob) throw new Error('接口没有返回图片');
      const id = await putBlob(blob, 'gen');
      if (ctx.node) {
        const v = ctx.node.variants[ctx.node.vi || 0];
        v.attachments = (v.attachments || []).concat([{ blobId: id, type: 'image/png', name: '生成的图' }]);
      }
      result = '图片已生成并放进回复附件。';
    } else if (name === 'web_fetch') {
      const r = await fetch(args.url, { headers: { 'Accept': 'text/html,text/plain' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const html = await r.text();
      result = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 4000);
    } else { result = '未知工具'; }
  } catch (e) { result = '工具失败：' + e.message; }
  const ms = Math.round(performance.now() - t0);
  addEvidence(name, args, result, ms, ctx.node && ctx.node.id);
  return { result, ms };
}

/* ================= 语音（MiniMax T2A） ================= */
S.tts = Vue.reactive({ busy: false, playing: '', err: '' });
const ttsCache = new Map();
let ttsAudio = null;

function voiceCfg() { return S.data.voice || {}; }
function voiceReady() {
  const v = voiceCfg();
  return !!(v.on && v.apiKey && v.voiceId && v.model);
}
function ttsUrl(v) {
  const base = (v.baseUrl || 'https://api.minimax.io').replace(/\/+$/, '').replace(/\/v1$/, '');
  let url = base + '/v1/t2a_v2';
  if (v.groupId && !/[?&]GroupId=/i.test(v.baseUrl || '')) url += '?GroupId=' + encodeURIComponent(v.groupId);
  return url;
}
function hexToBytes(hex) {
  const n = hex.length >> 1, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}
async function ttsFetch(text) {
  const v = voiceCfg();
  const body = {
    model: v.model || 'speech-02-hd',
    text: String(text).slice(0, 3000),
    stream: false,
    output_format: 'hex',
    voice_setting: {
      voice_id: v.voiceId,
      speed: Number(v.speed == null ? 1 : v.speed),
      vol: Number(v.vol == null ? 1 : v.vol),
      pitch: Number(v.pitch || 0)
    },
    audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 }
  };
  const r = await fetch(ttsUrl(v), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (v.apiKey || '') },
    body: JSON.stringify(body)
  });
  const raw = await r.text().catch(() => '');
  let j = null;
  try { j = JSON.parse(raw); } catch (e) { }
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + raw.slice(0, 160));
  if (!j) throw new Error('返回的不是 JSON：' + raw.slice(0, 120));
  const br = j.base_resp || {};
  if (br.status_code && br.status_code !== 0) throw new Error((br.status_msg || '错误码 ' + br.status_code) + '（' + br.status_code + '）');
  const hex = j.data && j.data.audio;
  if (!hex) throw new Error('接口没有返回音频：' + raw.slice(0, 120));
  return new Blob([hexToBytes(hex)], { type: 'audio/mpeg' });
}
async function speak(text, id) {
  text = String(text || '').trim();
  if (!text) return;
  if (!voiceReady()) { toast('先去 设置 → 声音 里配好语音服务'); return; }
  stopSpeak();
  const key = text.slice(0, 300);
  try {
    let blob = ttsCache.get(key);
    if (!blob) {
      S.tts.busy = true; S.tts.err = '';
      blob = await ttsFetch(text);
      if (ttsCache.size > 40) ttsCache.delete(ttsCache.keys().next().value);
      ttsCache.set(key, blob);
    }
    S.tts.busy = false;
    const url = URL.createObjectURL(blob);
    ttsAudio = new Audio(url);
    S.tts.playing = id || 'x';
    const clear = () => { S.tts.playing = ''; URL.revokeObjectURL(url); if (ttsAudio && ttsAudio._u === url) ttsAudio = null; };
    ttsAudio._u = url;
    ttsAudio.onended = clear;
    ttsAudio.onerror = clear;
    await ttsAudio.play();
  } catch (e) {
    S.tts.busy = false; S.tts.playing = '';
    S.tts.err = String(e.message || '网络错误');
    toast('念不出来：' + (e.message || '网络错误'), 4000);
  }
}
function stopSpeak() {
  if (ttsAudio) { try { ttsAudio.pause(); } catch (e) { } ttsAudio = null; }
  S.tts.playing = '';
}

/* 菜单 / 弹层控制 */
function openSheet(type, data) { S.sheet = { type, data: data || {} }; }
function closeSheet() { S.sheet = null; }
function viewImage(id) { if (id) S.viewer = imgOf(id); }
function closeViewer() { S.viewer = ''; }

/* 界面辅助 */
function avatarChar(c) { return imgOf(c && c.avatarId); }
function avatarUser() { return imgOf(S.data.user.avatarId); }
function primaryOrFirst() { return mainChar() || S.data.chars[0] || null; }
function charColor(c) { return 'var(--main)'; }

/* 文本导出 */
function downloadText(name, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}

/* 主题：灰黑 + 玫瑰粉 */
const THEMES = [
  { id: 'lace', name: '灰粉', sw: ['#F4F4F6', '#FFFFFF', '#1B1B1F', '#D94D7C'] },
  { id: 'night', name: '冷白', sw: ['#F7F7F9', '#FFFFFF', '#2A2A2F', '#B98A9C'] },
  { id: 'cream', name: '雾灰', sw: ['#EFEFF2', '#FAFAFB', '#3A3A40', '#C85C82'] }
];

/* 应用名表 */
const APPS = [
  { id: 'chat', name: '私语', icon: 'chat', route: 'chatList' },
  { id: 'chars', name: '他', icon: 'chars', route: 'chars' },
  { id: 'memory', name: '记忆', icon: 'memory', route: 'memory' },
  { id: 'workbench', name: '工作台', icon: 'workbench', route: 'workbench' },
  { id: 'life', name: '生活', icon: 'life', route: 'life' },
  { id: 'pomodoro', name: '同桌番茄钟', icon: 'clock', route: 'pomodoro' },
  { id: 'shop', name: '小铺', icon: 'shop', route: 'shop' },
  { id: 'notes', name: '纸条', icon: 'notes', route: 'notes' },
  { id: 'dress', name: '美化', icon: 'palette', route: 'dress' },
  { id: 'settings', name: '设置', icon: 'settings', route: 'settings' }
];
function appById(id) { return APPS.find(a => a.id === id); }
function appList() { return APPS.map(a => Object.assign({}, a)); }
function openApp(id) { const a = appById(id); if (a) nav(a.route); }

/* 提示词顺序定义 */
const ORDER_LABELS = {
  sys: '系统提示词', setPre: '设定集（前）', persona: '角色人设', setMid: '设定集（中）',
  user: '用户人设', meLife: '我的近况', hisLife: '他的近况', memory: '记忆注入',
  setPost: '设定集（后）', recent: '最近上下文'
};

/* 时间和天气不造假：只给真实时间 */
function realNowLine() { return '现在是 ' + localTimeStr(new Date()) + '（' + (S.data.user.tz || 'Asia/Shanghai') + '）。'; }

/* ================= 生活小东西 ================= */
/* 他此刻在做什么：跟着钟点和最近一次说话变 */
function nowDoing(char) {
  const h = new Date().getHours();
  const win = char ? (windowsOf(char.id).filter(w => !w.closed)[0] || null) : null;
  const last = win ? lastNodeOfWindow(win) : null;
  const gap = last ? (now() - last.at) / 60000 : 99999;
  if (gap < 8) return '一直在看你这边';
  if (h < 5) return '还没睡，在写东西';
  if (h < 8) return '刚醒，声音还有点哑';
  if (h < 11) return '在窗边站了一会儿';
  if (h < 13) return '大概在吃饭';
  if (h < 17) return '在看书';
  if (h < 20) return '在等天黑';
  if (h < 23) return '在等你说今天';
  return '在听雨';
}

/* 语音信箱 */
let voiceAudio = null;
async function saveVoice(text, charId) {
  if (!voiceReady()) { toast('先去 设置 → 声音 里配好语音服务'); return; }
  const t = String(text || '').trim();
  if (!t) return;
  try {
    toast('正在合成…');
    const blob = await ttsFetch(t);
    const id = await putBlob(blob, 'voice');
    if (!id) return;
    S.data.voices.unshift({ id: uid('vo'), charId: charId || '', text: t.slice(0, 240), blobId: id, at: now() });
    touch(); toast('存进语音信箱了');
  } catch (e) { toast('合成失败：' + e.message); }
}
function playVoice(v) {
  const url = imgOf(v && v.blobId);
  if (!url) { toast('这段语音丢了'); return; }
  if (voiceAudio) { try { voiceAudio.pause(); } catch (e) { } voiceAudio = null; }
  voiceAudio = new Audio(url);
  voiceAudio.play().catch(() => toast('播放失败'));
}
function delVoice(v) {
  S.data.voices = S.data.voices.filter(x => x.id !== v.id);
  touch(); toast('删掉了');
}

/* 时间胶囊 */
function capsuleOpenAt(c) { return c && c.openAt ? new Date(c.openAt + 'T00:00:00').getTime() : 0; }
function capsuleDays(c) { return Math.ceil((capsuleOpenAt(c) - now()) / 86400000); }
function capsuleReady(c) { return capsuleOpenAt(c) <= now(); }

/* 回忆回放：随机抽一段旧话 */
function memoryReplay() {
  const pools = S.data.windows.filter(w => !w.closed).map(w => {
    const path = pathOf(w).filter(n => {
      const v = (n.variants || [])[n.vi || 0] || {};
      return (v.text || '').trim();
    });
    return { w, path };
  }).filter(x => x.path.length >= 2);
  if (!pools.length) return null;
  const pick = pools[Math.floor(Math.random() * pools.length)];
  const len = Math.min(8, pick.path.length);
  const start = Math.floor(Math.random() * Math.max(1, pick.path.length - len + 1));
  return { win: pick.w, char: charById(pick.w.charId), nodes: pick.path.slice(start, start + len) };
}

/* ================= 他的日记 ================= */
function nodesOnDate(dateStr, charId) {
  const start = new Date(dateStr + 'T00:00:00').getTime();
  const end = start + 86400000;
  const out = [];
  Object.values(S.data.nodes || {}).forEach(n => {
    if (!(n.at >= start && n.at < end)) return;
    const w = S.data.windows.find(x => x.id === n.windowId);
    if (!w || (charId && w.charId !== charId)) return;
    const v = (n.variants || [])[n.vi || 0] || {};
    const t = stripThink(v.text || '').trim();
    if (!t) return;
    out.push({ role: n.role, text: t, at: n.at });
  });
  return out.sort((a, b) => a.at - b.at);
}
function diaryOf(charId, dateStr) {
  return (S.data.diaries || []).find(x => x.charId === charId && x.date === dateStr) || null;
}
async function writeDiaryNow(char) {
  if (!char) return null;
  const dateStr = dayKey(new Date());
  if (diaryOf(char.id, dateStr)) return diaryOf(char.id, dateStr);
  const cfg = modelFor(char);
  if (!cfg) { toast('先在设置里配一个模型'); return null; }
  const rows = nodesOnDate(dateStr, char.id);
  if (!rows.length) { toast('今天还没说过话，让他明天再写'); return null; }
  S.session.diaryBusy = true;
  touch();
  try {
    const name = S.data.user.name || '她';
    const mems = (S.data.mem.confirmed || []).filter(m => m.charId === char.id).slice(-12).map(m => '- ' + m.text).join('\n');
    const talk = rows.slice(-40).map(r => (r.role === 'user' ? name + '：' : '我：') + r.text.replace(/\s+/g, ' ').slice(0, 200)).join('\n');
    const system = '你是' + char.name + '，正在写今天的日记。'
      + (char.speechHabit ? '说话习惯：' + char.speechHabit + '。' : '')
      + '第一人称，写给自己看的，不是给她的汇报。写具体的细节、当时心里的话，可以有犹豫和没说完的部分。不总结、不评价、不列清单、不加标题和署名。200 到 400 字，用中文。';
    const user = '日期：' + dateStr + '\n她叫' + name + '。\n\n今天说过的话：\n' + talk
      + (mems ? '\n\n她平时在意的事：\n' + mems : '')
      + '\n\n写这一天的日记。';
    const r = await callModel(cfg, { system, messages: [{ role: 'user', content: user }] });
    const text = String(r && r.text || '').trim();
    if (!text) { toast('他没写出来，过会儿再试'); return null; }
    const rec = { id: uid('dy'), charId: char.id, date: dateStr, text, at: now() };
    S.data.diaries.push(rec);
    touch();
    return rec;
  } catch (e) {
    toast('写失败了：' + (e.message || '网络错误'));
    return null;
  } finally {
    S.session.diaryBusy = false;
    touch();
  }
}

/* ================= 让他写：胶囊的信 / 盲盒里的东西 ================= */
function recentTalkText(charId, n) {
  const wins = S.data.windows.filter(w => w.charId === charId && !w.closed);
  const rows = [];
  wins.forEach(w => pathOf(w).forEach(nd => {
    if (nd.role !== 'assistant' && nd.role !== 'user') return;
    const v = (nd.variants || [])[nd.vi || 0] || {};
    const t = (nd.role === 'assistant' ? stripThink(v.text || '') : (v.text || '')).replace(/\s+/g, ' ').trim();
    if (t) rows.push({ at: nd.at, t: t.slice(0, 140), role: nd.role });
  }));
  rows.sort((a, b) => a.at - b.at);
  return rows.slice(-n).map(r => (r.role === 'assistant' ? '我：' : '她：') + r.t).join('\n');
}
function parseJsonLoose(txt) {
  const s = String(txt || '').replace(/```json/gi, '').replace(/```/g, '');
  const i = s.indexOf('{'), j = s.lastIndexOf('}');
  if (i < 0 || j <= i) return null;
  try { return JSON.parse(s.slice(i, j + 1)); } catch (e) { return null; }
}
async function writeCapsuleByHim(char, openAt, hint, title) {
  const cfg = modelFor(char);
  if (!cfg) { toast('先在设置里配一个模型'); return null; }
  const talk = recentTalkText(char.id, 24);
  if (!talk) { toast('你们还没说过话，他没什么可写的'); return null; }
  const name = S.data.user.name || '她';
  const system = '你是' + char.name + '，正在写一封要封起来的信。'
    + (char.speechHabit ? '语言习惯：' + char.speechHabit + '。' : '')
    + '这封信会锁到 ' + openAt + '，那天' + name + '才能打开。用第一人称写给她，'
    + (hint ? '她想让你写的是：' + hint + '。' : '')
    + '写具体的细节和此刻想说、平时却说不出口的话。不要说教，不要总结近况，不加标题、不加署名、不写日期。中文，150 到 350 字。';
  const r = await callModel(cfg, { system, messages: [{ role: 'user', content: '今天是 ' + dayKey(new Date()) + '。\n最近说过的话：\n' + talk + '\n\n写这封信。' }] });
  const body = String(r && r.text || '').trim();
  if (!body) { toast('他没写出来，过会儿再试'); return null; }
  const rec = { id: uid('cp'), title: (title || '').trim() || ('给 ' + openAt + ' 的你'), body, openAt, at: now(), by: 'him' };
  S.data.capsules.unshift(rec);
  touch();
  return rec;
}
async function drawBoxByHim(char) {
  const cfg = modelFor(char);
  if (!cfg) return null;
  const talk = recentTalkText(char.id, 30);
  const system = '你是' + char.name + '。从今天和她说过的话里挑一件很小的事，放进一个小盒子。'
    + '只输出 JSON，不要任何解释和 markdown：{"title":"四到六个字","text":"一到两句，不超过六十个字"}。'
    + '要具体、要小，像你随口说出口的一句，不要抒情总结。';
  try {
    const r = await callModel(cfg, { system, messages: [{ role: 'user', content: '今天的对话：\n' + (talk || '（今天没说什么）') + '\n\n给盒子放一样东西。' }] });
    const j = parseJsonLoose(r && r.text);
    if (j && j.text) return { title: String(j.title || '今天的小事').slice(0, 12), text: String(j.text).slice(0, 200) };
  } catch (e) { }
  return null;
}
