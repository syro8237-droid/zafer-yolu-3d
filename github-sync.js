/* =====================================================================
 * github-sync.js — GitHub deposundaki dosyaları oyuna aktarır ve güncellemeleri takip eder.
 *
 * NASIL ÇALIŞIR
 *  1) start(): önce IndexedDB önbelleğini yükler (anında + çevrimdışı çalışır), sonra GitHub'ı kontrol eder.
 *  2) Her kontrol önce tek bir ucuz istek atar: GET /commits/{branch} + If-None-Match (ETag).
 *     Değişiklik yoksa GitHub 304 döner (hız limitinden düşmez).
 *  3) Commit değiştiyse dosya ağacı (blob SHA) önbellekle karşılaştırılır; SADECE değişen dosyalar indirilir.
 *  4) İndirilenler "bekleyen güncelleme" olur. autoApply:false ise oyuncu/menü onaylayınca apply() çağrılır
 *     (sürüş ortasında model/ayar değişmesin diye). apply() kayıtlı handler'ları çalıştırır.
 *
 * KULLANIM
 *   import { GitHubSync, createUpdateBadge } from './github-sync.js';
 *   const sync = new GitHubSync({ owner:'KULLANICI', repo:'bus-sim', branch:'main', basePath:'game/' });
 *
 *   // Dosya geldiğinde / güncellendiğinde ne yapılacağını kaydet (yükleme sırasında da çalışır):
 *   sync.register('models/bus.glb', async (f) => {
 *     const gltf = await new Promise((ok, err) => gltfLoader.parse(f.data, '', ok, err));
 *     replaceBus(gltf.scene);            // senin mevcut fonksiyonun
 *   });
 *   sync.register('config/*.json', (f) => Object.assign(gameConfig, f.json()));
 *   sync.register('textures/**', (f) => textureLoader.load(f.url()));
 *
 *   createUpdateBadge(sync);             // "Güncelleme hazır — Uygula" rozeti (isteğe bağlı)
 *   await sync.start();
 *
 * GÜVENLİK
 *  - .js dosyaları varsayılan KAPALI (allowScripts:false). Açarsan depodaki kod oyunda çalışır;
 *    yalnızca kendi deponda kullan.
 *  - Token'ı istemci koduna GÖMME (herkes görür). Özel depo gerekiyorsa kendi proxy'ni kullan
 *    veya depoyu public yap. token alanı yalnızca yerel geliştirme içindir.
 *  - Herkese açık depoda limit: 60 istek/saat/IP; ETag sayesinde 304'ler sayılmaz.
 * ===================================================================== */

const GH = 'https://api.github.com';
const RAW = 'https://raw.githubusercontent.com';

/* ---------- Basit IndexedDB KV (kullanılamazsa bellek içi yedek) ---------- */
class MemKV { m = new Map(); async get(k) { return this.m.get(k); } async set(k, v) { this.m.set(k, v); } async del(k) { this.m.delete(k); } }
class IDBKV {
  constructor(name) { this.name = name; this.p = null; }
  open() {
    return (this.p ??= new Promise((res, rej) => {
      const r = indexedDB.open(this.name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  }
  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const t = db.transaction('kv', mode), rq = fn(t.objectStore('kv'));
      t.oncomplete = () => res(rq?.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  }
  get(k) { return this.tx('readonly', (s) => s.get(k)); }
  set(k, v) { return this.tx('readwrite', (s) => s.put(v, k)); }
  del(k) { return this.tx('readwrite', (s) => s.delete(k)); }
}
const makeKV = (name) => { try { if (typeof indexedDB !== 'undefined') return new IDBKV(name); } catch { /* özel mod */ } return new MemKV(); };

const globToRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$');
const encPath = (p) => p.split('/').map(encodeURIComponent).join('/');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class GitHubSync extends EventTarget {
  constructor(opts) {
    super();
    this.o = {
      branch: 'main', basePath: '', pollMs: 60_000, autoApply: false, allowScripts: false,
      include: /\.(glb|gltf|json|png|jpe?g|webp|ktx2|mp3|ogg|wav|bin|txt)$/i,
      maxFileBytes: 25 * 1024 * 1024, concurrency: 4, token: null, ...opts,
    };
    if (!this.o.owner || !this.o.repo) throw new Error('owner ve repo gerekli');
    if (this.o.basePath && !this.o.basePath.endsWith('/')) this.o.basePath += '/';
    this.db = makeKV(`ghsync:${this.o.owner}/${this.o.repo}@${this.o.branch}:${this.o.basePath}`);
    this.meta = { commit: null, etag: null, tree: {} };   // tree: { rel: {sha,size} }
    this.files = new Map();                                // rel -> {sha, data:ArrayBuffer}
    this.handlers = [];                                    // {re, fn}
    this.pending = null; this.urls = new Map();
    this.timer = null; this.busy = false; this.fails = 0; this.blockedUntil = 0; this.running = false;
  }

  /* ---------- Olaylar: status | update | applied | error ---------- */
  on(type, fn) { const h = (e) => fn(e.detail); this.addEventListener(type, h); return () => this.removeEventListener(type, h); }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  register(pattern, fn) { this.handlers.push({ re: pattern instanceof RegExp ? pattern : globToRe(pattern), fn }); return this; }

  /* ---------- Yaşam döngüsü ---------- */
  async start() {
    this.running = true;
    try {
      const m = await this.db.get('meta');
      if (m) {
        this.meta = m;
        await Promise.all(Object.keys(m.tree).map(async (p) => {
          const rec = await this.db.get('f:' + p);
          if (rec && rec.sha === m.tree[p].sha) this.files.set(p, rec);
        }));
        await this.runHandlers([...this.files.keys()], 'cache');
        this.emit('status', { state: 'cache-loaded', files: this.files.size });
      }
    } catch (e) { this.emit('error', { stage: 'cache', error: e }); }
    document.addEventListener?.('visibilitychange', this.onVis = () => { if (!document.hidden && this.running) this.check(); });
    await this.check();
    this.schedule();
  }
  stop() { this.running = false; clearTimeout(this.timer); document.removeEventListener?.('visibilitychange', this.onVis); }
  schedule() {
    clearTimeout(this.timer);
    if (!this.running) return;
    const delay = Math.max(this.o.pollMs * 2 ** Math.min(this.fails, 4), this.blockedUntil - Date.now(), 1000); // hata → üstel geri çekilme
    this.timer = setTimeout(async () => { if (!document.hidden) await this.check(); this.schedule(); }, delay);
  }

  /* ---------- GitHub API ---------- */
  headers(etag, raw) {
    const h = { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' };
    if (etag) h['If-None-Match'] = etag;
    if (this.o.token) h.Authorization = `Bearer ${this.o.token}`;
    return h;
  }
  async api(url, etag) {
    const r = await fetch(url, { headers: this.headers(etag) });
    const left = r.headers.get('x-ratelimit-remaining'), reset = +r.headers.get('x-ratelimit-reset') * 1000;
    if ((r.status === 403 || r.status === 429) && left === '0') { this.blockedUntil = reset; throw new Error('GitHub hız limiti doldu'); }
    if (r.status === 304) return { status: 304 };
    if (!r.ok) throw new Error(`GitHub HTTP ${r.status}`);
    return { status: r.status, json: await r.json(), etag: r.headers.get('etag') };
  }
  async download(rel, commit) {
    const full = this.o.basePath + rel;
    const url = this.o.token
      ? `${GH}/repos/${this.o.owner}/${this.o.repo}/contents/${encPath(full)}?ref=${commit}`
      : `${RAW}/${this.o.owner}/${this.o.repo}/${commit}/${encPath(full)}`; // commit SHA'ya sabit → CDN önbellek sorunu yok
    const r = await fetch(url, this.o.token ? { headers: this.headers(null, true) } : undefined);
    if (!r.ok) throw new Error(`${rel}: HTTP ${r.status}`);
    return r.arrayBuffer();
  }

  /* ---------- Güncelleme kontrolü ---------- */
  async check() {
    if (this.busy || !navigator.onLine || Date.now() < this.blockedUntil) return;
    this.busy = true; this.emit('status', { state: 'checking' });
    try {
      const { owner, repo, branch, basePath, include, allowScripts, maxFileBytes } = this.o;
      const c = await this.api(`${GH}/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`, this.meta.etag);
      if (c.status === 304 || c.json.sha === this.meta.commit) { this.fails = 0; return this.emit('status', { state: 'up-to-date', commit: this.meta.commit }); }
      const commit = c.json.sha;
      const t = await this.api(`${GH}/repos/${owner}/${repo}/git/trees/${commit}?recursive=1`);
      if (t.json.truncated) this.emit('error', { stage: 'tree', error: new Error('Dosya ağacı kırpıldı (çok büyük depo); basePath daralt.') });

      const remote = {};
      for (const e of t.json.tree) {
        if (e.type !== 'blob' || !e.path.startsWith(basePath)) continue;
        const rel = e.path.slice(basePath.length);
        if (!include.test(rel) && !(allowScripts && /\.m?js$/i.test(rel))) continue;
        if (e.size > maxFileBytes) continue;
        remote[rel] = { sha: e.sha, size: e.size };
      }
      const changed = Object.keys(remote).filter((p) => this.meta.tree[p]?.sha !== remote[p].sha || !this.files.has(p));
      const removed = Object.keys(this.meta.tree).filter((p) => !(p in remote));

      // Sadece değişenleri indir (sınırlı eşzamanlılık)
      const data = new Map(); let i = 0;
      await Promise.all(Array.from({ length: Math.min(this.o.concurrency, changed.length) }, async () => {
        while (i < changed.length) { const p = changed[i++]; data.set(p, await this.download(p, commit)); }
      }));
      this.pending = { commit, etag: c.etag, remote, changed, removed, data };
      this.fails = 0;
      this.emit('update', { commit, message: c.json.commit?.message?.split('\n')[0], changed, removed });
      if (this.o.autoApply) await this.apply();
    } catch (e) { this.fails++; this.emit('error', { stage: 'check', error: e }); }
    finally { this.busy = false; }
  }
  async forceCheck() { this.meta.etag = null; this.meta.commit = this.pending?.commit ?? this.meta.commit; return this.check(); }

  /* ---------- Uygulama ---------- */
  async apply() {
    const p = this.pending; if (!p) return false;
    this.pending = null;
    for (const rel of p.changed) {
      const rec = { sha: p.remote[rel].sha, data: p.data.get(rel) };
      await this.db.set('f:' + rel, rec).catch(() => {});
      this.files.set(rel, rec); this.revoke(rel);
    }
    for (const rel of p.removed) { await this.db.del('f:' + rel).catch(() => {}); this.files.delete(rel); this.revoke(rel); }
    this.meta = { commit: p.commit, etag: p.etag, tree: p.remote };
    await this.db.set('meta', this.meta).catch(() => {});   // meta en son yazılır: yarım kalırsa tekrar indirilir
    await this.runHandlers(p.changed, 'update', p.removed);
    this.emit('applied', { commit: p.commit, changed: p.changed, removed: p.removed });
    return true;
  }

  /* ---------- Dosya erişimi ---------- */
  fileObj(rel) {
    const rec = this.files.get(rel); if (!rec) return null;
    const self = this;
    return {
      path: rel, sha: rec.sha, data: rec.data,
      text: () => new TextDecoder().decode(rec.data),
      json: () => JSON.parse(new TextDecoder().decode(rec.data)),
      url: () => self.url(rel),
      module: () => self.importModule(rel),
    };
  }
  get(rel) { return this.fileObj(rel); }
  url(rel) { // GLTFLoader.load / TextureLoader.load için blob URL
    if (this.urls.has(rel)) return this.urls.get(rel);
    const rec = this.files.get(rel); if (!rec) return null;
    const u = URL.createObjectURL(new Blob([rec.data])); this.urls.set(rel, u); return u;
  }
  revoke(rel) { const u = this.urls.get(rel); if (u) { URL.revokeObjectURL(u); this.urls.delete(rel); } }
  async importModule(rel) {
    if (!this.o.allowScripts) throw new Error('allowScripts:true gerekli');
    const rec = this.files.get(rel); if (!rec) throw new Error(rel + ' yok');
    const u = URL.createObjectURL(new Blob([rec.data], { type: 'text/javascript' }));
    try { return await import(/* @vite-ignore */ u); } finally { URL.revokeObjectURL(u); } // not: modül içi göreli import çözülmez
  }
  async runHandlers(paths, reason, removed = []) {
    for (const h of this.handlers) {
      for (const rel of paths) {
        if (!h.re.test(rel)) continue;
        const f = this.fileObj(rel); if (!f) continue;
        try { await h.fn(f, { reason }); } catch (error) { this.emit('error', { stage: 'handler', path: rel, error }); }
      }
      for (const rel of removed) if (h.re.test(rel)) { try { await h.fn(null, { reason: 'removed', path: rel }); } catch (error) { this.emit('error', { stage: 'handler', path: rel, error }); } }
    }
  }
}

/* ---------- Küçük güncelleme rozeti (isteğe bağlı) ---------- */
export function createUpdateBadge(sync, { parent = document.body } = {}) {
  const el = document.createElement('button');
  el.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9999;display:none;padding:10px 14px;border:0;border-radius:10px;background:#2f6fd6;color:#fff;font:600 13px system-ui;cursor:pointer;box-shadow:0 4px 18px #0006';
  el.setAttribute('aria-live', 'polite');
  parent.appendChild(el);
  sync.on('update', (d) => { if (sync.o.autoApply) return; el.textContent = `⬇ Güncelleme hazır (${d.changed.length + d.removed.length} dosya) — Uygula`; el.style.display = 'block'; });
  sync.on('applied', () => { el.textContent = '✔ Güncellendi'; setTimeout(() => (el.style.display = 'none'), 2500); });
  el.onclick = () => sync.apply();
  return el;
}
