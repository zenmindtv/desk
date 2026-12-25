'use strict';
/* 成图：把一张纸条、一篇日记、一封信画成一张笺。Picture.draw(条, { paper, dir, seal }) → [canvas]
   横排：一长条，太长才分张。竖排：从右往左，一页 1080×1440，写不下就接着下一页 */
const Picture = (() => {
  const PAPERS = [['su', '素笺'], ['zhu', '朱丝栏'], ['wu', '乌丝栏'], ['yue', '月白笺']];
  const W = 1080, H = 1440, INK = '#23201e', MUT = '#615140', ZHU = '#9e3c2b', KAI = '"EB Garamond","J-WenKai","LXGW WenKai","Kaiti SC",KaiTi,Zhuque,serif', SONG = '"EB Garamond",Zhuque,FangSong,STFangsong,serif';
  const ground = p => p === 'yue' ? '#dbe0d8' : '#ebe2d0', rule = p => p === 'zhu' ? 'rgba(158,60,43,.42)' : 'rgba(35,32,30,.3)';

  // 纸：底色、一层横着的细纤维、四边一圈旧色。纤维每次一样，不闪
  let fibre = null;
  function fibres() {
    if (fibre) return fibre; const c = document.createElement('canvas'); c.width = c.height = 540; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.lineCap = 'round';
    for (let i = 0; i < 1500; i++) { const x = r() * 540, y = r() * 540, l = 10 + r() * 60, a = .012 + r() * .04, w = .5 + r() * .9, b = (r() - .5) * 4; g.strokeStyle = r() < .72 ? `rgba(102,72,36,${a})` : `rgba(255,250,236,${a * 2.4})`; g.lineWidth = w; for (const [dx, dy] of [[0, 0], [-540, 0], [0, -540]]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + l / 2, y + dy + b, x + dx + l, y + dy + b / 2); g.stroke(); } }
    return fibre = c;
  }
  function sheet(h, p) {
    const c = document.createElement('canvas'); c.width = W; c.height = h; const g = c.getContext('2d'); g.fillStyle = ground(p); g.fillRect(0, 0, W, h);
    g.fillStyle = g.createPattern(fibres(), 'repeat'); g.fillRect(0, 0, W, h);
    const e = 90, f = (x0, y0, x1, y1, a, b, w, z) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(120,80,38,.1)'); q.addColorStop(1, 'rgba(120,80,38,0)'); g.fillStyle = q; g.fillRect(a, b, w, z); };
    f(0, 0, e, 0, 0, 0, e, h); f(W, 0, W - e, 0, W - e, 0, e, h); f(0, 0, 0, e, 0, 0, W, e); f(0, h, 0, h - e, 0, h - e, W, e);
    g.fillStyle = INK; g.textBaseline = 'alphabetic'; return [c, g];
  }
  function frame(g, x, y, w, h, p) { g.strokeStyle = rule(p); g.lineWidth = 4; g.strokeRect(x, y, w, h); g.lineWidth = 1.4; g.strokeRect(x + 9, y + 9, w - 18, h - 18); }

  // 当日方印：白文，上下两个字，边上略有残缺
  function seal(g, x, y, s) {
    g.save(); g.translate(x, y); g.fillStyle = ZHU; g.beginPath(); const k = s / 60, P = [[2, 1], [30, 0], [58, 2], [60, 24], [59, 47], [59, 95], [57, 106], [31, 108], [3, 107], [0, 80], [1, 52], [0, 18]]; P.forEach(([a, b], i) => i ? g.lineTo(a * k, b * k) : g.moveTo(a * k, b * k)); g.closePath(); g.fill();
    g.fillStyle = '#f1e8d8'; g.font = `${46 * k}px ${SONG}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('当', 30 * k, 31 * k); g.fillText('日', 30 * k, 79 * k); g.restore();
  }

  // ---------- 断行 ----------
  const NOHEAD = /^[，。、；：？！）」』”’》〉】…,.;:?!)\]}%]/, NOTAIL = /[（「『“‘《〈【(\[]$/;
  const tokens = s => s.match(/[A-Za-z0-9\u00C0-\u024F][A-Za-z0-9\u00C0-\u024F'’.,:;\-/@#%&+_=?~]*|\s+|——|……|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*|[\s\S]/gu) || [];
  function wrap(s, max, size, em, indent) {
    const out = []; let row = [], w = indent;
    const end = () => { while (row.length && /^\s+$/.test(row[row.length - 1].t)) row.pop(); out.push(row); row = []; w = 0; };
    for (let t of tokens(s)) {
      if (/^\s+$/.test(t)) { if (!row.length) continue; t = /^\u3000+$/.test(t) ? t : ' '; }
      let n = size(t);
      if (n > max && /^[A-Za-z0-9]/.test(t)) { for (const c of t) { const m = size(c); if (w + m > max) end(); row.push({ t: c, w: m }); w += m; } continue; }
      if (w + n > max && row.length && !(NOHEAD.test(t) && w + n <= max + em * 1.05)) { // 句读可以挂到边上，但不放在行首
        const carry = []; while (row.length > 1 && (NOTAIL.test(row[row.length - 1].t) || (NOHEAD.test(t) && !carry.length))) carry.unshift(row.pop());
        end(); for (const c of carry) { row.push(c); w += c.w; } if (/^\s+$/.test(t)) continue;
      }
      row.push({ t, w: n }); w += n;
    }
    end(); return out;
  }
  /** 一条写成几段：{ s 文字, in 首行空几格, end 靠边 } */
  function paras(e) {
    const p = [], body = e.text.replace(/\r/g, '').replace(/\*\*/g, '').trim().split('\n'), l = e.kind === 'letter';
    if (l && e.to) p.push({ s: e.to + (/[，,：:。！!]$/.test(e.to) ? '' : '：') });
    for (const s of body) p.push({ s: s.trim(), in: l && s.trim() ? 2 : 0 });
    if (l) { p.push({ s: '' }); if (e.from) p.push({ s: e.from, end: 1 }); p.push({ s: cnD(pk(e.day)), end: 1, mut: 1 }); }
    return p;
  }
  const foot = e => { const d = pk(e.day), lu = lunar(d).replace(/^.*?年/, ''); return cnD(d) + (term(d) ? '　' + term(d) : lu ? '　' + lu : ''); };

  // ---------- 横排 ----------
  function flat(e, o) {
    const n = Array.from(e.text.trim()).length, fs = n <= 40 && e.kind === 'note' ? 54 : 41, lh = Math.round(fs * 1.92), M = o.paper === 'zhu' || o.paper === 'wu' ? 134 : 122, cw = W - M * 2, lined = M === 134, probe = document.createElement('canvas').getContext('2d'), font = `${fs}px ${KAI}`; probe.font = font;
    const size = t => probe.measureText(t).width, rows = [];
    const break1 = p => { let r = wrap(p.s, cw, size, fs, (p.in || 0) * fs); const short = q => q.length > 1 && q[q.length - 1].length < 4; if (fs > 50 && short(r)) for (let k = 1; k < 5; k++) { const q = wrap(p.s, cw - k * fs, size, fs, 0); if (q.length > r.length) break; if (!short(q)) { r = q; break; } } return r; }; // 短句不让一两个字落单
    for (const p of paras(e)) break1(p).forEach((r, i) => rows.push({ r, x: i ? 0 : (p.in || 0) * fs, end: p.end, mut: p.mut }));
    const L = e.kind === 'letter', top = lined ? 150 : 158, tail = L ? (o.seal ? 250 : 140) : 270, per = Math.floor((11800 - top - tail) / lh), out = [];
    for (let a = 0; a < rows.length; a += per) {
      const part = rows.slice(a, a + per), last = a + per >= rows.length; let h = top + part.length * lh + (last ? tail : 120); const min = L || n > 40 ? H : W; let y = top;
      if (h < min) { if (!lined && !L) y += Math.round((min - h) * .36); h = min; }
      const [c, g] = sheet(h, o.paper);
      if (lined) { frame(g, 64, 64, W - 128, h - 128, o.paper); g.strokeStyle = rule(o.paper); g.lineWidth = 1.3; const to = h - (last ? (L ? 150 : 230) : 100); for (let q = top + lh - .5; q < to; q += lh) { g.beginPath(); g.moveTo(74, q + .5); g.lineTo(W - 74, q + .5); g.stroke(); } }
      part.forEach((l, i) => {
        g.font = font; g.fillStyle = l.mut ? MUT : INK; const wide = l.r.reduce((s, t) => s + t.w, 0); let x = M + (l.end ? cw - wide : l.x); const b = y + i * lh + Math.round(lh * .5 + fs * .36);
        for (const t of l.r) { g.fillText(t.t, x, b); x += t.w; }
      });
      if (last) {
        const by = h - (lined ? 118 : 104);
        if (!L) { g.fillStyle = MUT; g.font = `29px ${SONG}`; g.textAlign = 'left'; g.fillText(foot(e), M, by - 12); g.textAlign = 'left'; }
        if (o.seal) seal(g, W - M - 50, by - 92, 50);
      }
      out.push(c);
    }
    return out;
  }

  // ---------- 竖排 ----------
  const TURN = /^(——|……|[—…～~（）「」『』《》〈〉【】()\[\]\-])$/, QUOTE = { '“': '﹃', '”': '﹄', '‘': '﹁', '’': '﹂' }, QT = { '﹃': '『', '﹄': '』', '﹁': '「', '﹂': '」' };
  function tall(e, o) {
    const n = Array.from(e.text.trim()).length, fs = n <= 60 && e.kind === 'note' ? 50 : 40, cwid = Math.round(fs * 1.95), top = 128, room = H - top - 150, probe = document.createElement('canvas').getContext('2d'); probe.font = `${fs}px ${KAI}`;
    const latin = t => /^[A-Za-z0-9\u00C0-\u024F]/.test(t) || /^ $/.test(t), size = t => t === ' ' ? fs * .3 : latin(t) ? (t.length <= 2 && /^\d+$/.test(t) ? fs : probe.measureText(t).width + fs * .16) : fs * (t === '——' || t === '……' ? 2 : 1);
    const per = Math.floor((W - 2 * 78) / cwid), x1 = W - (W - per * cwid) / 2, cols = [];
    for (const p of paras(e)) { const f = p.end ? room : room; wrap(p.s.replace(/[“”‘’]/g, c => QUOTE[c]), f, size, fs, (p.in || 0) * fs).forEach((r, i) => cols.push({ r, y: i ? 0 : (p.in || 0) * fs, end: p.end, mut: p.mut })); }
    if (e.kind !== 'letter') { cols.push({ r: [], y: 0 }); cols.push({ r: tokens(foot(e).replace('　', ' ')).map(t => ({ t, w: size(t) })), end: 1, mut: 1 }); }
    const out = [], lined = o.paper === 'zhu' || o.paper === 'wu';
    for (let a = 0; a < cols.length; a += per) {
      let part = cols.slice(a, a + per); const last = a + per >= cols.length, [c, g] = sheet(H, o.paper), lead = last && !a && !lined ? Math.max(0, Math.floor((per - part.length) / 2)) : 0;
      if (lined) { frame(g, 60, 72, W - 120, H - 144, o.paper); g.strokeStyle = rule(o.paper); g.lineWidth = 1.3; for (let i = 0; i <= per; i++) { const x = x1 - i * cwid; if (x < 80 || x > W - 80) continue; g.beginPath(); g.moveTo(x, 82); g.lineTo(x, H - 82); g.stroke(); } }
      part.forEach((l, i) => {
        const cx = x1 - (i + lead + .5) * cwid; let y = top + (l.end ? room - l.r.reduce((s, t) => s + t.w, 0) - (o.seal && last && i === part.length - 1 ? 118 : 0) : l.y); g.font = `${fs}px ${KAI}`; g.fillStyle = l.mut ? MUT : INK;
        for (const { t, w } of l.r) {
          g.textAlign = 'center'; g.textBaseline = 'middle';
          if (t === ' ' || /^\s/.test(t)) { /* 空一点 */ }
          else if (latin(t) && !(t.length <= 2 && /^\d+$/.test(t))) { g.save(); g.translate(cx, y + w / 2); g.rotate(Math.PI / 2); g.fillText(t, 0, 0); g.restore(); }
          else if (QT[t] || TURN.test(t)) { g.save(); g.translate(cx, y + w / 2); g.rotate(Math.PI / 2); g.fillText(QT[t] || t, 0, 0); g.restore(); }
          else if (/^[，。、]$/.test(t)) { g.fillText(t, cx + fs * .6, y + fs * .5 - fs * .58); }
          else if (/^[；：？！]$/.test(t)) { g.fillText(t, cx + fs * .3, y + fs * .5); }
          else g.fillText(t, cx, y + fs * .5);
          y += w;
        }
        if (o.seal && last && i === part.length - 1) seal(g, cx - 24, H - 150 - 88, 48);
      });
      out.push(c);
    }
    return out;
  }
  async function draw(e, o) {
    const s = e.text + (e.to || '') + (e.from || '') + '当日年月初一二三四五六七八九十廿卅冬腊正闰：' + foot(e); await Promise.all([document.fonts.load(`40px J-WenKai`, s), document.fonts.load(`40px Zhuque`, s), document.fonts.load('40px "EB Garamond"', 'a1')]).catch(() => { });
    return o.dir === 'v' ? tall(e, o) : flat(e, o);
  }
  const blob = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('画不出来')), 'image/png'));
  return { PAPERS, draw, blob };
})();
