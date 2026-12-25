'use strict';
/* 存字的地方。桌面版：「文稿/当日」里一条一个 .md 文件；浏览器试用版：这个浏览器自己的存储。
   一条：{ id, kind: note 纸条 | diary 日记 | letter 信, day: 2026-12-25, t 写于, u 改于, text, to 致, from 落款, paper 笺 }
   日课：{ now: [名], rest: [歇下的名], done: { 日子: [名] } } */
const Store = (() => {
  const T = window.__TAURI__, desktop = !!T, call = (c, a, o) => T.core.invoke(c, a, o);
  const DIR = { note: '纸条', diary: '日记', letter: '信' }, KIND = { 纸条: 'note', 日记: 'diary', 信: 'letter' }, LIVE = 'dangri.live', E = 'dangri.e.', KE = 'dangri.ke';
  const entries = new Map(); let ke = { now: [], rest: [], done: {} }, folder = '', tell = () => { }, ver = 0;
  const newId = () => Date.now().toString(36) + [...crypto.getRandomValues(new Uint8Array(5))].map(b => (b % 36).toString(36)).join('');
  const line1 = s => String(s || '').replace(/\s+/g, ' ').trim();

  // ---------- 一条 ↔ 一个 Markdown 文件 ----------
  function stamp(t) { const d = new Date(t), z = -d.getTimezoneOffset(), a = Math.abs(z); return `${dk(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}${z < 0 ? '-' : '+'}${p2(a / 60 | 0)}:${p2(a % 60)}`; }
  function toMd(e) {
    const h = [['编号', e.id], ['日子', e.day], ['写于', stamp(e.t)], ['改于', stamp(e.u)]];
    if (e.kind === 'letter') h.push(['致', line1(e.to)], ['落款', line1(e.from)], ['笺', e.paper || 'su']);
    return `---\n${h.filter(x => x[1]).map(x => x.join(': ')).join('\n')}\n---\n\n${e.text}\n`;
  }
  /** 手写的、别的软件改过的文件也要认得：没有开头那几行，就看文件名和文件的时间 */
  function fromMd(rel, raw, seen) {
    const s = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), m = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(s), h = {}, name = rel.split('/').pop().replace(/\.md$/i, '');
    if (m) for (const l of m[1].split('\n')) { const i = l.search(/[:：]/); if (i > 0) h[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
    const ours = m && (h.编号 || h.写于), text = (ours ? s.slice(m[0].length).replace(/^\n/, '') : s).replace(/\n$/, '');
    const nd = (/(\d{4}-\d\d-\d\d)/.exec(name) || [])[1], ok = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && dk(pk(d)) === d ? d : '';
    const t = Date.parse(h.写于) || (ok(nd) ? +pk(nd) + 432e5 : 0) || seen, kind = KIND[rel.split('/')[0]];
    return { id: h.编号 || '', kind, day: ok(h.日子) || ok(nd) || dk(new Date(t)), t, u: Date.parse(h.改于) || t, text, file: rel, seen, ...(kind === 'letter' ? { to: h.致 || '', from: h.落款 || '', paper: h.笺 || 'su' } : {}) };
  }
  const clean = s => Array.from(line1(s).replace(/[\/\\:*?"<>|#^\[\]\x00-\x1f]/g, '')).slice(0, 14).join('').replace(/^[. ]+|[. ]+$/g, '');
  function nameFor(e) {
    if (e.kind === 'diary') return e.day; if (e.kind === 'letter') return `${e.day} ${e.to && clean(e.to) ? '致' + clean(e.to) : '未题'}`;
    const d = new Date(e.t); return `${e.day} ${p2(d.getHours())}${p2(d.getMinutes())} ${clean(e.text.trim().split('\n')[0]) || '纸条'}`;
  }
  const stem = f => f.split('/').pop().replace(/\.md$/i, ''), plain = s => s.replace(/ \(\d+\)$/, '');

  // ---------- 日课.md ----------
  const uniq = a => [...new Set(a.map(line1).filter(Boolean))];
  const keMd = () => `# 日课\n\n## 现行\n\n${ke.now.map(x => '- ' + x).join('\n')}\n\n## 歇下\n\n${ke.rest.map(x => '- ' + x).join('\n')}\n${Object.keys(ke.done).filter(k => ke.done[k].length).sort().map(k => `\n## ${k}\n\n${ke.done[k].map(x => '- ' + x).join('\n')}\n`).join('')}`;
  function keRead(s) {
    const o = { now: [], rest: [], done: {} }; let at = null;
    for (const l of String(s || '').replace(/\r/g, '').split('\n')) {
      const h = /^##\s+(.+?)\s*$/.exec(l), i = /^\s*[-*]\s+(.+?)\s*$/.exec(l);
      if (h) at = h[1] === '现行' ? o.now : h[1] === '歇下' ? o.rest : /^\d{4}-\d\d-\d\d$/.test(h[1]) ? (o.done[h[1]] = o.done[h[1]] || []) : null; else if (i && at && !at.includes(i[1])) at.push(i[1]);
    }
    return o;
  }

  // ---------- 写：一件一件按次序来 ----------
  let line = Promise.resolve(), busy = 0;
  const queue = fn => { busy++; const p = line.then(fn); line = p.catch(() => { }).then(() => { busy--; }); return p; };
  function put(e) {
    if (!desktop) return new Promise((ok, no) => { try { const { file, seen, ...x } = e; localStorage.setItem(E + e.id, JSON.stringify(x)); ok(); } catch (x) { no(new Error('这个浏览器存不下了，请先导出')); } });
    const live = e.u; ls.set(LIVE, { ...e });
    return queue(async () => {
      const own = !e.file || (e.kind === 'letter' && plain(stem(e.file)) === e.named), want = own && (!e.file || e.kind === 'letter') ? nameFor(e) : null;
      const r = await call('put_one', { old: e.file || null, dir: DIR[e.kind], want: want || (e.file ? stem(e.file) : nameFor(e)), text: toMd(e), seen: e.seen || 0 });
      e.file = r.rel; e.seen = r.seen; e.named = plain(stem(r.rel)) === want ? want : e.named;
      const l = ls.get(LIVE, null); if (l && l.id === e.id && l.u <= live) ls.del(LIVE);
      if (r.kept) { tell(`别处也改过这一条，两份都留着：${r.kept}`); await read(); }
    });
  }
  function save(e) { ver++; e.u = Math.max(Date.now(), (e.u || 0) + 1); entries.set(e.id, e); later(); return put(e); }
  function drop(e) {
    ver++; entries.delete(e.id); later(); const l = ls.get(LIVE, null); if (l && l.id === e.id) ls.del(LIVE);
    if (!desktop) { ls.del(E + e.id); return Promise.resolve(); }
    return queue(async () => { if (e.file) await call('bin', { rel: e.file }); delete e.file; delete e.seen; delete e.named; });
  }
  function saveKe() { ver++; later(); if (!desktop) return ls.set(KE, ke) ? Promise.resolve() : Promise.reject(new Error('存不下了')); const t = keMd(); return queue(() => call('put_root', { name: '日课.md', text: t })); }

  // ---------- 读 ----------
  async function read() {
    const m = new Map(), v0 = ver; let k = null, note = '';
    if (desktop) {
      const d = await call('desk'); if (ver !== v0) return ''; // 读的时候又写了新的：这次不算 folder = d.folder; note = d.note || ''; k = keRead(d.ke);
      const known = new Map([...entries.values()].filter(e => e.file).map(e => [e.file, e.id]));
      const list = d.files.map(f => fromMd(f.rel, f.text, f.seen)).sort((a, b) => (known.has(b.file) - known.has(a.file)) || a.file.localeCompare(b.file));
      for (const e of list) {
        let id = e.id || 'f' + [...e.file].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7).toString(36), n = 2; const base = id; while (m.has(id)) id = `${base}-${n++}`; // 在文件夹里复制出来的一份，算新的一条
        e.id = id; if (e.kind === 'letter' && plain(stem(e.file)) === nameFor(e)) e.named = nameFor(e);
        m.set(id, e);
      }
    } else {
      try { for (let i = 0; i < localStorage.length; i++) { const q = localStorage.key(i); if (q.startsWith(E)) { const e = ls.get(q, null); if (e && e.id) m.set(e.id, e); } } } catch (e) { }
      k = ls.get(KE, null);
    }
    entries.clear(); for (const [a, b] of m) entries.set(a, b); if (k && k.now) ke = k;
    return note;
  }
  async function start(say) {
    tell = say; const note = await read();
    if (desktop) {
      await backup();
      const l = ls.get(LIVE, null); // 上回没来得及写进文件的那一条
      if (l && l.id && l.kind) { const o = entries.get(l.id); if (!o || o.u < l.u) { const e = { ...l, file: o && o.file, seen: o && o.seen, named: o && o.named }; entries.set(e.id, e); await put(e); } else ls.del(LIVE); }
    } else if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    return note;
  }
  /** 从别的窗口回来：文件夹里要是动过，就重新读。返回有没有变 */
  const sign = () => [...entries.values()].map(e => e.id + e.day + e.text + (e.to || '') + (e.from || '')).join('|') + JSON.stringify(ke);
  async function again() { if (busy || !desktop) return false; const a = sign(); await queue(read); return sign() !== a; }

  // ---------- 全集和备份 ----------
  const all = () => [...entries.values()].filter(e => e.text.trim());
  function book(o = {}) {
    const kinds = o.kinds || ['note', 'diary', 'letter'], list = all().filter(e => kinds.includes(e.kind) && (!o.from || e.day >= o.from)), days = new Map(), ord = { diary: 0, note: 1, letter: 2 };
    for (const e of list) { if (!days.has(e.day)) days.set(e.day, []); days.get(e.day).push(e); }
    if (o.ke !== false) for (const k of Object.keys(ke.done)) if (ke.done[k].length && (!o.from || k >= o.from) && !days.has(k)) days.set(k, []);
    const ks = [...days.keys()].sort(), n = k => list.filter(e => e.kind === k).length;
    let s = `# 当日全集\n\n> 按日子排，从早到晚。${ks.length ? `自 ${ks[0]} 至 ${ks[ks.length - 1]}，` : ''}纸条 ${n('note')} 则，日记 ${n('diary')} 篇，信 ${n('letter')} 封。\n`;
    for (const k of ks) {
      const d = pk(k), q = ke.done[k] || []; s += `\n## ${k} 星期${WK[d.getDay()]}${lunar(d) ? '　' + lunar(d) : ''}${term(d) ? '　' + term(d) : ''}\n`;
      if (q.length && o.ke !== false) s += `\n日课：${q.join('、')}\n`;
      for (const e of days.get(k).sort((a, b) => ord[a.kind] - ord[b.kind] || a.t - b.t)) s += `\n### ${e.kind === 'note' ? '纸条 ' + hm(e.t) : e.kind === 'diary' ? '日记' : '信' + (e.to ? '，致' + e.to : '')}\n\n${e.text.trim()}\n${e.kind === 'letter' && e.from ? `\n${e.from}\n` : ''}`;
    }
    return s;
  }
  const pack = () => JSON.stringify({ app: '当日', version: 1, at: stamp(Date.now()), entries: [...entries.values()].map(({ file, seen, named, ...e }) => e), ke }, null, 1);
  const backup = () => desktop && entries.size ? queue(() => call('backup', { day: dk(new Date()), text: pack() })).catch(e => tell('今天的备份没有写成：' + (e.message || e))) : Promise.resolve();
  let lt = 0; const writeBook = () => { clearTimeout(lt); lt = 0; return queue(() => call('put_root', { name: '当日全集.md', text: book() })).catch(() => { }); };
  function later() { if (!desktop) return; clearTimeout(lt); lt = setTimeout(writeBook, 4000); }

  /** 带进来：只补缺的，不盖现在的。同一条两边都改过，两份都留 */
  async function take(text) {
    let d; try { d = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) { d = null; }
    if (!d || d.app !== '当日' || !Array.isArray(d.entries)) throw new Error('这不是当日的搬家文件');
    const good = d.entries.filter(e => e && typeof e.id === 'string' && DIR[e.kind] && typeof e.text === 'string' && /^\d{4}-\d\d-\d\d$/.test(e.day) && dk(pk(e.day)) === e.day && +e.t); let add = 0, same = 0, both = 0;
    for (const x of good) {
      const e = { id: x.id.replace(/[^\w-]/g, '').slice(0, 40) || newId(), kind: x.kind, day: x.day, t: +x.t, u: +x.u || +x.t, text: x.text }; if (x.kind === 'letter') Object.assign(e, { to: line1(x.to), from: line1(x.from), paper: line1(x.paper) || 'su' });
      const eq = o => o.text === e.text && (o.to || '') === (e.to || '') && (o.from || '') === (e.from || ''), o = entries.get(e.id);
      if ((o && eq(o)) || [...entries.values()].some(q => q.kind === e.kind && q.t === e.t && eq(q))) { same++; continue; }
      if (o) { e.id = newId(); both++; } else add++;
      entries.set(e.id, e); await put(e);
    }
    if (d.ke && Array.isArray(d.ke.now)) {
      ke.now = uniq([...ke.now, ...d.ke.now.filter(x => !ke.rest.includes(x))]).slice(0, 7); ke.rest = uniq([...ke.rest, ...(d.ke.rest || []), ...d.ke.now]).filter(x => !ke.now.includes(x));
      for (const [k, v] of Object.entries(d.ke.done || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(v)) ke.done[k] = uniq([...(ke.done[k] || []), ...v]); await saveKe();
    }
    later(); return { add, same, both, bad: d.entries.length - good.length };
  }

  // ---------- 交出去 ----------
  const bytes = async b => new Uint8Array(await b.arrayBuffer());
  /** files: [{ name, blob }]。返回第一个文件的名字；反悔了返回 null */
  async function give(files) {
    if (desktop) {
      const n = await call('choose_place', { names: files.map(f => f.name) }); if (!n) return null;
      for (let i = 0; i < files.length; i++) await call('write_place', await bytes(files[i].blob), { headers: { 'x-place': String(i) } });
      return n;
    }
    for (const f of files) { const a = document.createElement('a'), u = URL.createObjectURL(f.blob); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); await new Promise(r => setTimeout(r, 250)); }
    return files[0].name;
  }
  async function copyPic(make) { // make：Promise<Blob>。Safari 要在点下去的当口就交出 ClipboardItem
    if (desktop) return call('copy_picture', await bytes(await make()));
    return navigator.clipboard.write([new ClipboardItem({ 'image/png': make() })]);
  }
  addEventListener('storage', e => { if (!desktop && e.key && e.key.startsWith('dangri.')) read().then(() => window.render && render()); });
  return { desktop, call, entries, all, get ke() { return ke; }, get folder() { return folder; }, newId, save, drop, saveKe, start, again, book, pack, backup, take, give, copyPic, clean, nameFor, toMd, fromMd,
    on: (n, f) => T && T.event.listen(n, e => f(e.payload)), async flush() { if (lt) writeBook(); await line; } };
})();
