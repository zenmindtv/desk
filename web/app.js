'use strict';
/* 当日：一张自己的书桌。不连任何网址，读写都经过 store.js */
const VERSION = '0.1.0', mac = /Mac/.test(navigator.platform || ''), D = Store, today = () => dk(new Date());
document.documentElement.classList.toggle('mac', D.desktop && mac);
const KIND = [['note', '纸条', '则'], ['diary', '日记', '篇'], ['letter', '写信', '封']], NAME = { note: '纸条', diary: '日记', letter: '信' };
// 手指用的机器：点开旧的先看，不急着弹键盘
const touch = matchMedia('(hover:none) and (pointer:coarse)').matches;
const list = () => D.all(), openDlg = () => ['pic', 'zhuan', 'set'].map($).find(d => d.open);

// ---------- 页角小字 ----------
let toastT;
function toast(t, ms = 2400, undo) {
  const e = $('toast'), h = openDlg() || document.body; if (e.parentNode !== h) h.append(e); e.textContent = t;
  if (undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = '放回来'; b.onclick = () => { e.classList.remove('on'); undo(); }; e.append(b); ms = 8000; }
  e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms);
}
const fail = e => toast('没能存下：' + (e && e.message || e), 7000);
const save = e => D.save(e).catch(x => { fail(x); throw x; });
function remove(e) {
  const back = { ...e }; delete back.file; delete back.seen; delete back.named;
  D.drop(e).catch(fail); render(); toast(D.desktop ? '收进废纸篓了' : '删去了', 0, () => { save({ ...back }).catch(() => { }); render(); });
}

// ---------- 画面 ----------
function byDay() { const m = new Map(); for (const e of list()) { if (!m.has(e.day)) m.set(e.day, []); m.get(e.day).push(e); } return m; }
let lastWeek = '';
function render() {
  const now = new Date(), t = dk(now), days = byDay();
  const wk = `<div class="days">${Rustic.cord()}` + [6, 5, 4, 3, 2, 1, 0].map(n => { const d = addD(now, -n), k = dk(d), has = days.has(k); return `<button type="button" data-d="${k}" class="${has ? 'has' : ''} ${n ? '' : 'on'}" aria-label="${cnD(d)}${n ? '' : '，今日'}${has ? '，写过字' : ''}">${has ? Rustic.knot : '<i></i>'}${n ? cnS(d.getDate()) : '今日'}</button>`; }).join('') +
    `</div><button type="button" class="cal" aria-expanded="${!$('cal').hidden}" aria-controls="cal"><svg viewBox="0 0 22 22" aria-hidden="true"><path d="M3 5h16v14H3zM3 9.500h16M7 2.500V6M15 2.500V6M8.500 9.500V19M13.500 9.500V19M3 14.200h16"/></svg><span>月历</span></button>${NOW}`;
  if (wk !== lastWeek) { $('week').innerHTML = wk; lastWeek = wk; tickNow(); }
  if (!$('cal').hidden) drawCal(days, t);
  $('dateBig').textContent = cnD(now); $('dateSub').textContent = [lunar(now), term(now), '星期' + WK[now.getDay()]].filter(Boolean).join('　');
  drawKe(); drawOld(now, days); drawRoll(days, t); drawHeat(days, t); Rustic.refresh();
}
let nowT = 0;
function tickNow() {
  clearTimeout(nowT); const d = new Date(), b = document.querySelector('#week .now2'), t = hm(d);
  if (b) { const e = b.querySelector('time'), n = window.Incense ? Incense.left() : 0; e.textContent = e.dateTime = t; b.lastChild.textContent = n > 0 ? `尚余${hNum(n).trim()}分` : n ? '香尽了' : ''; b.title = '点一盘香篆'; b.setAttribute('aria-label', `现在 ${t}，${n > 0 ? `香篆还剩${hNum(n).trim()}分钟` : n ? '香篆燃尽了' : '点一盘香篆'}`); if (window.Incense) Incense.chime(d, b); b.style.setProperty('--left', (1 - .6 * d.getMinutes() / 60).toFixed(3)); }
  if (shownDay && shownDay !== today()) newDay();
  nowT = setTimeout(tickNow, 60050 - d % 60000);
}
let shownDay = ''; // 过了子夜，桌上换成新的一天
function newDay() { const was = shownDay; shownDay = today(); D.backup(); render(); if (jDay === was && !right.open) setDiary(shownDay); }

// ---------- 月历 ----------
let calM = null;
function drawCal(days, t0) {
  const y = calM.getFullYear(), m = calM.getMonth(), t = pk(t0), first = (calM.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), gz = (/^(..)年/.exec(lunar(new Date(y, m, 15))) || [])[1];
  let g = '一二三四五六日'.split('').map(w => `<span>${w}</span>`).join('') + '<i></i>'.repeat(first), cnt = 0;
  for (let d = 1; d <= n; d++) {
    const x = new Date(y, m, d), k = dk(x), lu = /年(.+月)(.+)$/.exec(lunar(x)) || [], tm = term(x), has = days.has(k); if (has) cnt++;
    const body = `${d}<small class="${tm ? 'jq' : ''}">${tm || (lu[2] === '初一' ? lu[1] : lu[2] || '')}</small>${has ? Rustic.knot : ''}`;
    g += k > t0 && !has ? `<i>${body}</i>` : `<button type="button" data-d="${k}" class="${k === t0 ? 'now' : ''}" aria-label="${m + 1}月${d}日${tm ? '，' + tm : ''}${has ? '，写过字' : ''}">${body}</button>`;
  }
  g += '<i></i>'.repeat((7 - (first + n) % 7) % 7);
  const same = y === t.getFullYear() && m === t.getMonth(), ar = (d, l, p) => `<button type="button" data-m="${d}" aria-label="${l}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${p}"/></svg></button>`;
  const h = `<div class="ch"><span>${ar(-12, '上一年', 'M10 4L4 10l6 6M16 4l-6 6 6 6')}${ar(-1, '上个月', 'M12.500 4l-6 6 6 6')}</span><b>${cnN(m + 1)}月<small>${y}${gz ? ' ' + gz : ''}</small></b><span>${ar(1, '下个月', 'M7.500 4l6 6-6 6')}${ar(12, '下一年', 'M4 4l6 6-6 6M10 4l6 6-6 6')}</span></div><div class="cg">${g}</div><div class="cf"><span>${cnt ? `这个月有${cnQ(cnt)}天写过` : '这个月尚无一字'}</span>${same ? '' : '<button type="button" data-m="0">回到本月</button>'}</div>`;
  const el = $('cal'); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
}
function setCal(open, focus) {
  const el = $('cal'); if (el.hidden === !open) return; if (open) { const b = new Date(); calM = new Date(b.getFullYear(), b.getMonth(), 1); }
  el.hidden = !open; lastWeek = ''; render(); if (focus) (open ? el.querySelector('.now') || el.querySelector('button') : $('week').querySelector('.cal')).focus({ preventScroll: true });
}
$('week').addEventListener('click', e => { const d = e.target.closest('[data-d]'); if (e.target.closest('.cal')) setCal($('cal').hidden, true); else if (d) showDay(d.dataset.d); });
$('cal').addEventListener('click', e => {
  const d = e.target.closest('[data-d]'), b = e.target.closest('[data-m]'); if (d) { setCal(false); return showDay(d.dataset.d); } if (!b) return;
  const n = +b.dataset.m, now = new Date(); calM = n ? new Date(calM.getFullYear(), calM.getMonth() + n, 1) : new Date(now.getFullYear(), now.getMonth(), 1);
  drawCal(byDay(), dk(now)); const again = $('cal').querySelector(`[data-m="${n}"]`) || $('cal').querySelector('.now'); if (again) again.focus({ preventScroll: true });
});
document.addEventListener('pointerdown', e => { if (!$('cal').hidden && !e.target.closest('#cal,.cal')) setCal(false); });

// ---------- 日课：每天几件，做完点一笔墨 ----------
const todos = () => { const done = D.ke.done[today()] || []; return D.ke.now.map(x => ({ id: x, text: x, done: done.includes(x) })); };
const MO = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><path d="M12.600 4.700c4-.3 6.900 2.600 6.800 6.500 0 4.300-2.900 7.700-7.200 7.700-4.200.1-7.400-2.600-7.400-6.700 0-4.200 3.300-7.200 7.800-7.500z"/></svg>';
function drawKe() {
  const l = todos(); $('todo').innerHTML = l.map(x => `<button type="button" data-t="${esc(x.id)}" aria-pressed="${x.done}">${MO}<b>${esc(x.text)}</b></button>`).join('') || '<span class="none">还没有，敲木鱼添一件</span>';
  $('rem').classList.toggle('on', l.length > 0 && l.every(x => x.done));
  if ($('kePan').hidden) return; const has = D.ke.now;
  $('keL').innerHTML = has.map((x, i) => `<li><input type="text" maxlength="16" value="${esc(x)}" data-i="${i}" aria-label="改名：${esc(x)}">${i ? `<button type="button" class="go" data-up="${i}" aria-label="${esc(x)}往前挪">往前</button>` : ''}<button type="button" class="go" data-rest="${i}" aria-label="${esc(x)}歇下">歇下</button></li>`).join('');
  $('keF').hidden = has.length >= 7; const more = [...new Set([...D.ke.rest, '静坐', '诵读', '临帖', '散步', '早睡'])].filter(x => !has.includes(x)).slice(0, 6);
  $('keS').innerHTML = has.length >= 7 ? '七件够了，多了就不是日课，是差事。' : (more.length ? '可以试试：' + more.map(x => `<button type="button" class="go" data-add="${esc(x)}">${esc(x)}</button>`).join('') : '');
}
const keSave = () => { D.saveKe().catch(fail); render(); };
function keDo(x, on) { const k = today(), a = D.ke.done[k] || (D.ke.done[k] = []), i = a.indexOf(x); if (on && i < 0) a.push(x); if (!on && i >= 0) a.splice(i, 1); keSave(); }
const keClean = s => s.replace(/\s+/g, ' ').replace(/^[-*#\s]+/, '').trim().slice(0, 16);
function keAdd(s) { s = keClean(s); if (!s) return; if (D.ke.now.includes(s)) return toast('已经有这一件了'); if (D.ke.now.length >= 7) return; D.ke.now.push(s); D.ke.rest = D.ke.rest.filter(x => x !== s); keSave(); }
$('todo').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; const x = b.dataset.t, on = b.getAttribute('aria-pressed') !== 'true'; if (on) Sound.yu(); keDo(x, on); const n = $('todo').querySelector(`[data-t="${CSS.escape(x)}"]`); if (n) { n.focus({ preventScroll: true }); if (on) n.classList.add('dian'); } });
function knock(on = $('kePan').hidden) { Sound.yu(); strike($('rem').querySelector('.chui'), -16); $('kePan').hidden = !on; $('rem').setAttribute('aria-expanded', String(on)); drawKe(); if (on && !touch) ($('keF').hidden ? $('rem') : $('keI')).focus(); }
$('rem').onclick = () => knock();
$('keF').onsubmit = e => { e.preventDefault(); keAdd($('keI').value); $('keI').value = ''; $('keI').focus(); };
$('kePan').addEventListener('click', e => {
  const r = e.target.closest('[data-rest]'), a = e.target.closest('[data-add]'), u = e.target.closest('[data-up]'), n = D.ke.now;
  if (a) keAdd(a.dataset.add); else if (r) { const [x] = n.splice(+r.dataset.rest, 1); D.ke.rest = [x, ...D.ke.rest.filter(y => y !== x)]; keSave(); } else if (u) { const i = +u.dataset.up; [n[i - 1], n[i]] = [n[i], n[i - 1]]; keSave(); } else return;
  if (!touch) $('keI').focus();
});
$('keL').addEventListener('change', e => { // 改名：以前记的也跟着改
  const i = +e.target.dataset.i, was = D.ke.now[i], s = keClean(e.target.value); if (!s || s === was) return void (e.target.value = was); if (D.ke.now.includes(s)) { e.target.value = was; return toast('已经有这一件了'); }
  D.ke.now[i] = s; D.ke.rest = D.ke.rest.filter(x => x !== s); for (const k in D.ke.done) D.ke.done[k] = [...new Set(D.ke.done[k].map(x => x === was ? s : x))]; keSave();
});

// ---------- 纸条 ----------
const nt = $('nt'); let nId = ''; // 正在改哪一条；空的是新写
const DRAFT = 'dangri-draft';
function grow() {
  const on = document.activeElement === nt || !!nt.value.trim() || bx.contains(document.activeElement) && document.activeElement !== $('wu'); bx.classList.toggle('open', on);
  $('nsave').disabled = !nt.value.trim(); $('noEdit').hidden = $('ndel').hidden = !nId; $('hint').textContent = `${mac ? '⌘' : 'Ctrl'} + 回车：${nId ? '存下改动' : '记下'}`; upd();
}
function upd() { for (const b of document.querySelectorAll('[data-copy]')) b.disabled = !$(b.dataset.copy).value.trim(); for (const b of document.querySelectorAll('[data-pic]')) b.disabled = !$({ note: 'nt', diary: 'jt', letter: 'lt' }[b.dataset.pic]).value.trim(); }
function setNote(e) { nId = e ? e.id : ''; nt.value = e ? e.text : ls.get(DRAFT, ''); $('nh').textContent = e ? `${e.day === today() ? '今日' : cnD(pk(e.day))} ${hm(e.t)} 的纸条` : '纸条'; grow(); Rustic.refresh(); }
function jot(text) { const t = Date.now(); return save({ id: D.newId(), kind: 'note', day: today(), t, u: t, text }).then(render, () => { }), render(); }
function nSave() {
  const text = nt.value.trim(); if (!text) return; const e = nId && D.entries.get(nId);
  if (e) { if (e.text !== text) { e.text = text; save(e).catch(() => { }); } setNote(null); toast('改好了'); } else { jot(text); ls.del(DRAFT); setNote(null); toast('记下了'); }
  nt.blur(); render();
}
function openNote(id) {
  const e = id && D.entries.get(id); if (nId && nId !== id) { const o = D.entries.get(nId); if (o && nt.value.trim() && nt.value.trim() !== o.text) { o.text = nt.value.trim(); save(o).catch(() => { }); } }
  if (e || nId) setNote(e || null); left.set(false); heat.set(false); bx.scrollIntoView({ block: 'nearest' }); nt.focus({ preventScroll: true });
}
nt.addEventListener('input', () => { if (!nId) ls.set(DRAFT, nt.value); grow(); }); nt.addEventListener('focus', grow); bx.addEventListener('focusout', () => setTimeout(grow, 120));
$('nsave').onclick = nSave; $('noEdit').onclick = () => { setNote(null); nt.blur(); }; $('ndel').onclick = () => { const e = D.entries.get(nId); setNote(null); nt.blur(); if (e) remove(e); };

// ---------- 日记：一天一篇，边写边存 ----------
const jt = $('jt'); let jDay = '', jId = '', jT = 0;
const dayDiary = k => list().filter(e => e.kind === 'diary' && e.day === k).sort((a, b) => a.t - b.t)[0];
function setDiary(k, id) {
  jFlush(); const e = id ? D.entries.get(id) : dayDiary(k); jDay = e ? e.day : k; jId = e ? e.id : ''; jt.value = e ? e.text : ''; const d = pk(jDay), y = new Date().getFullYear();
  $('jh').innerHTML = `${d.getFullYear() !== y ? d.getFullYear() + '年' : ''}${cnD(d)}<small>星期${WK[d.getDay()]}${term(d) ? '　' + term(d) : ''}</small>`; jt.placeholder = jDay === today() ? '今日如何' : '那天如何';
  const ar = (v, l, p, off) => `<button type="button" data-j="${v}" aria-label="${l}"${off ? ' disabled' : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${p}"/></svg></button>`;
  $('jNav').innerHTML = ar(-1, '前一天', 'M12.500 4l-6 6 6 6') + (jDay === today() ? '' : '<button type="button" class="go" data-j="0">今日</button>') + ar(1, '后一天', 'M7.500 4l6 6-6 6', jDay >= today()); jSay(); Rustic.refresh();
}
const words0 = s => { const n = Array.from(s.replace(/\s/g, '')).length; return n ? `${n} 字` : ''; };
function jSay(s = '') { $('jhint').textContent = [words0(jt.value), s].filter(Boolean).join('　'); $('jdel').hidden = !jId; upd(); }
async function jSave() {
  clearTimeout(jT); jT = 0; const text = jt.value; let e = jId && D.entries.get(jId); if (e ? e.text === text : !text.trim()) return;
  if (!e) { const t = Date.now(); e = { id: D.newId(), kind: 'diary', day: jDay, t, u: t, text: '' }; jId = e.id; } e.text = text;
  const id = e.id; try { await save(e); if (jId === id && jt.value === text) jSay('已存'); } catch (x) { } render();
}
const jFlush = () => { if (jT) jSave(); const e = jId && D.entries.get(jId); if (e && !e.text.trim()) { D.drop(e).catch(fail); jId = ''; } };
jt.addEventListener('input', () => { clearTimeout(jT); jT = setTimeout(jSave, 600); jSay(); });
$('jNav').addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (!b) return; const n = +b.dataset.j; setDiary(n ? dk(addD(pk(jDay), n)) : today()); ($('jNav').querySelector(`[data-j="${n}"]:not([disabled])`) || jt).focus({ preventScroll: true }); });
function openDiary(k, id) { setDiary(k || today(), id); right.set(true); if (!touch || !jt.value) jt.focus({ preventScroll: true }); }
$('jdone').onclick = () => right.set(false); $('jdel').onclick = () => { clearTimeout(jT); jT = 0; const e = D.entries.get(jId); jId = ''; jt.value = ''; jSay(); if (e) remove(e); };

// ---------- 写信 ----------
const lt = $('lt'), lto = $('lto'), lfr = $('lfr'), ME = 'dangri-luokuan'; let lId = '', lT = 0, lPaper = ls.get('dangri-jian', 'su');
const PP = () => Picture.PAPERS;
function drawPaper() { if (!PP().some(p => p[0] === lPaper)) lPaper = 'su'; $('lz').dataset.p = lPaper; segs('lp', PP(), lPaper); }
function setLetter(e) {
  lFlush(); lId = e ? e.id : ''; lto.value = e ? e.to || '' : ''; lt.value = e ? e.text : ''; lfr.value = e ? e.from || '' : ls.get(ME, ''); lPaper = e ? e.paper || 'su' : ls.get('dangri-jian', 'su'); drawPaper();
  $('ld').textContent = cnD(e ? pk(e.day) : new Date()); lSay(); Rustic.refresh();
}
function lSay(s = '') { $('lhint').textContent = [words0(lt.value), s].filter(Boolean).join('　'); $('ldel').hidden = !lId; $('lnew').hidden = !lId; $('lh').textContent = lto.value.trim() ? `致${lto.value.trim()}` : '写封信'; upd(); }
async function lSave() {
  clearTimeout(lT); lT = 0; let e = lId && D.entries.get(lId); const v = { text: lt.value, to: lto.value.trim(), from: lfr.value.trim(), paper: lPaper }; if (e ? Object.keys(v).every(k => (e[k] || '') === v[k]) : !v.text.trim()) return;
  if (!e) { const t = Date.now(); e = { id: D.newId(), kind: 'letter', day: today(), t, u: t }; lId = e.id; } Object.assign(e, v); if (v.from) ls.set(ME, v.from);
  const id = e.id; try { await save(e); if (lId === id && lt.value === v.text) lSay('已存'); } catch (x) { } render();
}
const lFlush = () => { if (lT) lSave(); const e = lId && D.entries.get(lId); if (e && !e.text.trim()) { D.drop(e).catch(fail); lId = ''; } };
for (const i of [lt, lto, lfr]) i.addEventListener('input', () => { clearTimeout(lT); lT = setTimeout(lSave, 700); lSay(); });
lto.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); lt.focus(); } });
$('lp').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; lPaper = b.dataset.k; ls.set('dangri-jian', lPaper); drawPaper(); $('lp').querySelector(`[data-k="${lPaper}"]`).focus(); if (lId) lSave(); });
function openLetter(id) { if (id) setLetter(D.entries.get(id)); lsheet.set(true); if (!touch || !lt.value) (lto.value || lt.value ? lt : lto).focus({ preventScroll: true }); }
$('lnew').onclick = () => { setLetter(null); lto.focus(); }; $('ldone').onclick = () => lsheet.set(false); $('ldel').onclick = () => { clearTimeout(lT); lT = 0; const e = D.entries.get(lId); lId = ''; setLetter(null); if (e) remove(e); };

// ---------- 往日和查阅 ----------
let rollF = 'all', rollDay = '', rollN = 60, lastRoll = '';
const words = () => $('rq').value.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6), tag = k => `<i class="yin k-${k}">${NAME[k]}</i>`;
function snip(text, ws) {
  text = String(text || ''); const low = text.toLowerCase(), at = Math.max(0, low.indexOf(ws[0])), from = at > 46 ? at - 30 : 0, cut = text.slice(from, from + 170).replace(/\s*\n\s*/g, '　');
  const re = new RegExp(ws.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|'), 'gi'); let h = '', p = 0;
  for (const m of cut.matchAll(re)) { h += esc(cut.slice(p, m.index)) + '<mark>' + esc(m[0]) + '</mark>'; p = m.index + m[0].length; } return (from ? '…' : '') + h + esc(cut.slice(p)) + (from + 170 < text.length ? '…' : '');
}
const row = (e, body, full) => `<button type="button" class="r${full ? ' full' : ''}" data-e="${esc(e.id)}">${e.kind === 'letter' && e.to ? `<b>致${esc(e.to)}</b>` : ''}<p>${body}</p><span class="meta">${tag(e.kind)}`;
function drawRoll(days, t) {
  if (!$('roll').matches('.open,.drag')) return;
  $('rollF').innerHTML = [['all', '全部'], ...KIND].map(([k, n]) => `<button type="button" class="k-${k}" data-f="${k}" aria-pressed="${rollF === k}">${n}</button>`).join('');
  const ws = words(), y = +t.slice(0, 4), date = k => { const d = pk(k); return `${d.getFullYear() !== y ? d.getFullYear() + '年' : ''}${cnD(d)}`; }, ok = e => rollF === 'all' || e.kind === rollF; let h = '';
  if (ws.length) {
    const a = list().filter(e => ok(e) && ws.every(w => ((e.to || '') + ' ' + e.text + ' ' + (e.from || '')).toLowerCase().includes(w))).sort((a, b) => b.day.localeCompare(a.day) || b.t - a.t);
    h = `<p class="none">${a.length ? `找到${hNum(a.length)}处` : '没有找到。换个词试试'}</p>` + a.slice(0, 200).map(e => row(e, snip(e.text, ws)) + date(e.day) + '</span></button>').join('') + (a.length > 200 ? '<p class="none">只列了前两百处，多写一个词会更准。</p>' : '');
  } else {
    const ks = [...new Set([...days.keys(), ...(rollF === 'all' ? Object.keys(D.ke.done).filter(k => D.ke.done[k].length) : [])])].sort().reverse().filter(k => !rollDay || k === rollDay), ord = { diary: 0, note: 1, letter: 2 }; let n = 0, more = false;
    if (rollDay) h += `<p class="only">只看${date(rollDay)}<button type="button" class="go" data-x="all">看全部</button>${!dayDiary(rollDay) && rollDay <= t ? '<button type="button" class="go" data-x="diary">补一篇日记</button>' : ''}</p>`;
    for (const k of ks) {
      const a = (days.get(k) || []).filter(ok).sort((a, b) => ord[a.kind] - ord[b.kind] || a.t - b.t), q = rollF === 'all' && D.ke.done[k] || []; if (!a.length && !q.length) continue; if (n >= rollN) { more = true; break; } n += a.length || 1;
      h += `<h3>${k === t ? '今日' : k === dk(addD(pk(t), -1)) ? '昨日' : date(k)}<small>星期${WK[pk(k).getDay()]}</small></h3>${q.length ? `<p class="kl">日课　${q.map(esc).join('、')}</p>` : ''}` + a.map(e => row(e, esc(e.text.trim()), !!rollDay) + (e.kind === 'note' ? hm(e.t) : words0(e.text)) + '</span></button>').join('');
    }
    if (more) h += '<button type="button" class="line" data-x="more">再早一些</button>';
    if (!n) h += `<div class="kong">${YX}<p>${rollDay ? '那天尚无一字' : '尚无一字'}</p></div>`;
  }
  if (h !== lastRoll) { $('rollList').innerHTML = h; lastRoll = h; Rustic.refresh(); }
}
const reRoll = () => drawRoll(byDay(), today());
function showDay(k) { rollDay = k; rollF = 'all'; $('rq').value = ''; $('rqx').hidden = true; $('rollList').scrollTop = 0; left.set(true); reRoll(); }
function openFind() { rollDay = ''; left.set(true); reRoll(); $('rq').focus({ preventScroll: true }); $('rq').select(); }
function clearFind() { $('rq').value = ''; $('rqx').hidden = true; reRoll(); }
$('cha').onclick = openFind; $('rqx').onclick = () => { clearFind(); $('rq').focus(); };
$('rq').addEventListener('input', () => { $('rqx').hidden = !$('rq').value; rollDay = ''; $('rollList').scrollTop = 0; reRoll(); });
$('rq').addEventListener('keydown', e => { if (e.key === 'Escape' && $('rq').value && !e.isComposing) { e.stopPropagation(); clearFind(); } });
function openEntry(id) { const e = D.entries.get(id); if (!e) return toast('这一条不在了'); if (e.kind === 'note') openNote(id); else if (e.kind === 'diary') openDiary(e.day, id); else openLetter(id); }
$('rollIn').addEventListener('click', e => {
  const f = e.target.closest('[data-f]'), r = e.target.closest('[data-e]'), x = e.target.closest('[data-x]');
  if (f) { rollF = f.dataset.f; $('rollList').scrollTop = 0; reRoll(); $('rollF').querySelector(`[data-f="${rollF}"]`).focus({ preventScroll: true }); } else if (r) openEntry(r.dataset.e);
  else if (x) { const v = x.dataset.x; if (v === 'all') { rollDay = ''; reRoll(); } else if (v === 'more') { rollN += 100; reRoll(); } else openDiary(rollDay); }
});

// ---------- 墨迹 ----------
let hF = 'all', hOff = 0, hDays = new Map();
const hSay = c => KIND.filter(([k]) => c && c[k]).map(([k, n, u]) => `${NAME[k]}${hNum(c[k])}${u}`).join('，');
function drawHeat(days, t0) {
  if (!$('heat').matches('.open,.drag')) return; hDays = new Map(); for (const [k, l] of days) { const c = {}; for (const e of l) c[e.kind] = (c[e.kind] || 0) + 1; hDays.set(k, c); }
  const sum = c => !c ? 0 : hF === 'all' ? KIND.reduce((n, [k]) => n + (c[k] || 0), 0) : c[hF] || 0, box = $('hG'), n = Math.max(8, Math.min(53, Math.floor((box.clientWidth - 26) / ((parseFloat(getComputedStyle(box).getPropertyValue('--cell')) || 20) + 3)))), t = pk(t0), end = addD(t, 6 - (t.getDay() + 6) % 7 - hOff * n * 7), start = addD(end, 1 - n * 7);
  $('hF').innerHTML = [['all', '全部'], ...KIND].map(([k, name]) => `<button type="button" class="k-${k}" data-f="${k}" aria-pressed="${hF === k}">${name}</button>`).join('');
  let g = '', m = '', lastM = -1, wrote = 0; const tot = { note: 0, diary: 0, letter: 0 };
  for (let w = 0; w < n; w++) {
    const mo = addD(start, w * 7), mm = addD(mo, 6).getMonth(); if (mm !== lastM && (addD(mo, 6).getDate() <= 7 || !w && mo.getDate() < 18)) m += `<span style="grid-column:${w + 1}">${cnN(mm + 1)}月</span>`; lastM = mm;
    for (let d = 0; d < 7; d++) {
      const x = addD(mo, d), k = dk(x), c = hDays.get(k), v = sum(c); if (k > t0 && !v) { g += '<i class="no"></i>'; continue; }
      if (v) { wrote++; for (const [q] of KIND) tot[q] += hF === 'all' || hF === q ? (c[q] || 0) : 0; } const cls = `${v > 9 ? 'big' : ''}${k === t0 ? ' now' : ''}`;
      g += v ? `<a href="#" data-k="${k}" class="${cls}" aria-label="${cnD(x)}，${hSay(hF === 'all' ? c : { [hF]: v })}">${Math.min(v, 99)}</a>` : `<i class="${cls}" data-k="${k}"></i>`;
    }
  }
  const h = `<div class="hm" style="--n:${n}">${m}</div><div class="hw" aria-hidden="true"><span>一</span><span>三</span><span>五</span><span>日</span></div><div class="hd k-${hF}">${g}</div>`; if (box.dataset.h !== h) { box.innerHTML = h; box.dataset.h = h; }
  const y = d => d.getFullYear(), rng = hOff ? `${y(start)}年${cnN(start.getMonth() + 1)}月到${y(end) !== y(start) ? y(end) + '年' : ''}${cnN(end.getMonth() + 1)}月` : `近${cnQ(Math.round(n / 4.35))}个月`, ar = (v, l, p) => `<button type="button" data-o="${v}" aria-label="${l}"${v < 0 && !hOff ? ' disabled' : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${p}"/></svg></button>`;
  const nav = `${ar(1, '再早一些', 'M12.500 4l-6 6 6 6')}<span>${rng}</span>${ar(-1, '近一些', 'M7.500 4l6 6-6 6')}`; if ($('hNav').dataset.h !== nav) { $('hNav').innerHTML = nav; $('hNav').dataset.h = nav; }
  box.dataset.sum = wrote ? `写了${hNum(wrote)}天：${hSay(tot)}` : '这段日子还没有墨迹'; heatSay();
}
function heatSay(k) { const c = k && hDays.get(k); $('hT').innerHTML = `<span>${k ? `${cnD(pk(k))}，${c ? hSay(c) : '没有写'}` : $('hG').dataset.sum || ''}</span><span class="hk" aria-hidden="true">数字是当天几则</span>`; }
const reHeat = () => drawHeat(byDay(), today());
$('heatIn').addEventListener('click', e => {
  const f = e.target.closest('[data-f]'), o = e.target.closest('[data-o]'), a = e.target.closest('#hG a');
  if (f) { hF = f.dataset.f; reHeat(); $('hF').querySelector(`[data-f="${hF}"]`).focus({ preventScroll: true }); } else if (o) { hOff = Math.max(0, hOff + +o.dataset.o); reHeat(); } else if (a) { e.preventDefault(); showDay(a.dataset.k); }
});
for (const v of ['mouseover', 'focusin']) $('hG').addEventListener(v, e => { const a = e.target.closest('[data-k]'); if (a) heatSay(a.dataset.k); });
for (const v of ['mouseleave', 'focusout']) $('hG').addEventListener(v, () => heatSay());
addEventListener('resize', reHeat);

// ---------- 旧日一则 ----------
let oldKey = '', oldSeen = []; const pickOne = a => a[Math.floor(Math.random() * a.length)];
function oldNext(all) {
  const last = all.find(x => x.id === oldKey), kinds = [...new Set(all.map(x => x.kind))], kind = pickOne(kinds.length > 1 && last ? kinds.filter(k => k !== last.kind) : kinds), mine = all.filter(x => x.kind === kind), fresh = mine.filter(x => !oldSeen.includes(x.id)); if (fresh.length) return pickOne(fresh);
  oldSeen = oldSeen.filter(k => !mine.some(x => x.id === k)); return pickOne(mine.length > 1 ? mine.filter(x => x.id !== oldKey) : mine);
}
function drawOld(now) {
  const all = list().filter(e => e.day < dk(now)), box = $('old'); box.hidden = !all.length; if (!all.length) { box.dataset.h = ''; return; }
  const y = now.getFullYear(), mark = new Map(), mon = new Date(now); mon.setMonth(mon.getMonth() - 1); mark.set(dk(mon), '上月今日'); mark.set(dk(addD(now, -7)), '上周今日'); for (let n = 1; n < 12; n++) { const d = new Date(now); d.setFullYear(y - n); mark.set(dk(d), n === 1 ? '去年今日' : cnQ(n) + '年前今日'); }
  let it = all.find(x => x.id === oldKey); if (!it) { const near = all.filter(x => mark.has(x.day)); it = near.length && !oldKey ? pickOne(near) : oldNext(all); } if (oldKey !== it.id) { oldKey = it.id; oldSeen.push(oldKey); }
  const d = pk(it.day), h = `<span class="od"><span>${mark.get(it.day) || '旧日一则'}　${d.getFullYear() !== y ? d.getFullYear() + '年' : ''}${cnD(d)}</span>${tag(it.kind)}</span><a href="#" data-e="${esc(it.id)}"><span>${esc(it.text.replace(/\s+/g, ' ').trim().slice(0, 240))}</span></a>${all.length > 1 ? `<button type="button"><span>换一则</span>${QING}</button>` : ''}`;
  if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
}
$('old').addEventListener('click', e => {
  const a = e.target.closest('[data-e]'); if (a) { e.preventDefault(); return openEntry(a.dataset.e); } if (!e.target.closest('button')) return;
  Sound.qing(); oldKey = oldNext(list().filter(x => x.day < today())).id; oldSeen.push(oldKey); drawOld(new Date()); const n = $('old').querySelector('button'); if (n) { n.focus({ preventScroll: true }); strike(n.querySelector('.chui'), -13); }
});

// ---------- 抽屉。同一边只开一张；窄窗口里只开一张 ----------
const both = () => innerWidth >= 1131;
const left = pull($('roll'), $('spine'), 1, reRoll, () => both() ? [heat] : [heat, right, lsheet]);
const heat = pull($('heat'), $('hspine'), 1, reHeat, () => both() ? [left] : [left, right, lsheet]);
const right = pull($('diary'), $('jspine'), -1, () => { if (!jt.value && jDay !== today()) setDiary(today()); setTimeout(() => right.open && !(touch && jt.value) && jt.focus({ preventScroll: true })); }, () => both() ? [lsheet] : [left, heat, lsheet]);
const lsheet = pull($('lsheet'), $('lspine'), -1, () => { setTimeout(() => { if (lsheet.open && !(touch && lt.value) && !$('lpage').contains(document.activeElement)) (lto.value || lt.value ? lt : lto).focus({ preventScroll: true }); }); }, () => both() ? [right] : [left, heat, right]);
for (const [p, fl, blank] of [[right, jFlush, () => setDiary(today())], [lsheet, lFlush, () => { }]]) { const set = p.set; p.set = (o, f) => { const was = p.open; set(o, f); if (was && !p.open) { fl(); render(); blank(); } }; }
{ const set = left.set; left.set = (o, f) => { set(o, f); if (!o) rollDay = ''; }; }
for (const id of ['roll', 'heat', 'diary', 'lsheet']) Rustic.jian($(id)); for (const id of ['rollList', 'lt', 'nt', 'jt']) Rustic.sheng($(id));
$('tools').insertAdjacentHTML('afterbegin', Rustic.cord());
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) ({ note: () => openNote(''), diary: () => openDiary(), letter: () => openLetter(), keep: () => openSet(), roll: () => left.set(true), heat: () => heat.set(true) })[g.dataset.go](); const s = e.target.closest('[data-shou]'); if (s) (s.dataset.shou === 'roll' ? left : heat).set(false); });

// ---------- 手机键盘 ----------
// 键盘有的盖在页面上（苹果），有的把页面压矮（部分安卓），所以拿看得见的高度和没键盘时的比
if (touch && window.visualViewport) {
  const vv = visualViewport, root = document.documentElement, full = {}; let was = false;
  const fit = () => {
    if (vv.scale > 1.05) return; const w = innerWidth, a = document.activeElement, typing = !!a && a.matches('textarea,input[type=text]') && !openDlg();
    if (!full[w] || !typing && !was) full[w] = Math.max(vv.height, innerHeight); const on = (was || typing) && vv.height < full[w] * .78; // 点「记下」时字框先失焦，这时不能收，不然按钮从手指底下跑掉
    if (on) for (const [k, v] of [['--kh', vv.height], ['--kt', vv.offsetTop], ['--kb', Math.max(0, innerHeight - vv.height)]]) root.style.setProperty(k, Math.round(v) + 'px');
    root.classList.toggle('kb', on); if (on && !was && a === nt) scrollTo(0, scrollY + bx.getBoundingClientRect().top - 8); if (on !== was) { was = on; Rustic.refresh(); }
  };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); addEventListener('focusin', fit); fit();
}

// ---------- 复制 ----------
async function copyText(t, say = '已复制') {
  try { await navigator.clipboard.writeText(t); } catch (e) { const a = document.createElement('textarea'), was = document.activeElement; a.value = t; a.style.cssText = 'position:fixed;opacity:0'; (openDlg() || document.body).append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (was) was.focus({ preventScroll: true }); if (!ok) return toast('没能复制，请手动选中再复制', 4000); } toast(say);
}
const draft = k => k === 'note' ? { ...(D.entries.get(nId) || { day: today(), t: Date.now() }), kind: k, text: nt.value } : k === 'diary' ? { kind: k, day: jDay, t: Date.now(), text: jt.value } : { kind: k, day: (D.entries.get(lId) || {}).day || today(), t: Date.now(), text: lt.value, to: lto.value.trim(), from: lfr.value.trim(), paper: lPaper };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-copy]'), p = e.target.closest('[data-pic]');
  if (b) { const x = b.dataset.copy === 'lt' ? draft('letter') : null; copyText(x ? [x.to && x.to + '：', x.text.trim(), x.from].filter(Boolean).join('\n\n') : $(b.dataset.copy).value.trim()); }
  if (p) openPic(draft(p.dataset.pic));
});

// ---------- 成图 ----------
const pic = $('pic'); let pe = null, po = null, pc = [], pn = 0;
function openPic(e) { pe = e; po = { ...{ paper: 'su', dir: 'h', seal: true }, ...ls.get('dangri-pic', {}) }; if (e.kind === 'letter') po.paper = e.paper; pic.showModal(); drawPic(); $('picSave').focus(); }
async function drawPic() {
  segs('pPaper', PP(), po.paper); segs('pDir', [['h', '横写'], ['v', '竖写']], po.dir); segs('pSeal', [['1', '落印'], ['0', '不落']], po.seal ? '1' : '0'); const n = ++pn, v = $('picV'); if (!v.childElementCount) v.innerHTML = '<p class="none">研墨中……</p>';
  try { const c = await Picture.draw(pe, po); if (n !== pn || !pic.open) return; pc = c; v.replaceChildren(...c); $('picN').textContent = c.length > 1 ? `字多，分成${cnQ(c.length)}张。复制只能复制第一张。` : ''; } catch (e) { toast('没能画出来：' + e.message, 5000); }
}
pic.addEventListener('close', () => { pn++; pc = []; $('picV').replaceChildren(); document.body.append($('toast')); }); $('picX').onclick = () => pic.close();
pic.addEventListener('click', e => { const b = e.target.closest('.seg [data-k]'); if (!b) return; const id = b.parentNode.id, k = b.dataset.k; if (id === 'pPaper') po.paper = k; else if (id === 'pDir') po.dir = k; else po.seal = k === '1'; ls.set('dangri-pic', { dir: po.dir, seal: po.seal, paper: pe.kind === 'letter' ? ls.get('dangri-pic', {}).paper || 'su' : po.paper }); drawPic(); $(id).querySelector(`[data-k="${k}"]`).focus(); });
const picName = e => e.kind === 'letter' ? `${e.day} ${e.to ? '致' + D.clean(e.to) : '信'}` : e.kind === 'diary' ? `${e.day} 日记` : `${e.day} ${D.clean(e.text.trim().split('\n')[0]) || '纸条'}`;
$('picSave').onclick = async () => { if (!pc.length) return; try { const b = await Promise.all(pc.map(Picture.blob)), n = await D.give(b.map((blob, i) => ({ blob, name: `${picName(pe)}${b.length > 1 ? ' ' + (i + 1) : ''}.png` }))); if (n) toast(D.desktop ? '已存' : '已交给浏览器下载'); } catch (e) { fail(e); } };
$('picCopy').onclick = async () => { if (!pc.length) return; try { await D.copyPic(() => Picture.blob(pc[0])); toast('图片已复制'); } catch (e) { toast('没能复制图片，请用「存成图片」', 4000); } };

// ---------- 设置和存稿 ----------
const dlg = $('set'); function segs(id, l, cur) { $(id).innerHTML = l.map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${Array.isArray(cur) ? cur.includes(k) : k === cur}">${n}</button>`).join(''); }
const KEYS = [['n', 'N', '纸条'], ['j', 'J', '日记'], ['l', 'L', '写信'], ['a', 'A', '日课'], ['r', 'R', '往日'], ['h', 'H', '墨迹'], ['c', 'C', '月历'], ['x', 'X', '香篆'], ['/', '/', '查阅'], ['s', 'S', '设置和存稿'], ['?', '?', '看快捷键']];
let fs0 = ls0('dangri-fs'), lh0 = ls0('dangri-lh'), range = 'all', kinds = ['note', 'diary', 'letter']; function ls0(k) { try { return localStorage.getItem(k) || 'm'; } catch (e) { return 'm'; } }
const RANGE = [['all', '全部'], ['year', '今年'], ['month', '本月'], ['week', '近七日']], bookOpt = () => { const t = today(); return { kinds, from: range === 'year' ? t.slice(0, 4) + '-01-01' : range === 'month' ? t.slice(0, 8) + '01' : range === 'week' ? dk(addD(pk(t), -6)) : '' }; };
function drawSet() {
  segs('sFs', FS, fs0); segs('sLh', LHS, lh0); segs('sSkin', SKINS, document.documentElement.dataset.skin); segs('sSnd', [['1', '开'], ['0', '关']], Sound.on ? '1' : '0'); segs('sBs', [['0', '关'], ['1', '白天'], ['2', '整天']], Incense.mode()); segs('sRange', RANGE, range); segs('sKinds', KIND.map(k => [k[0], NAME[k[0]]]), kinds);
  $('sKeys').innerHTML = [...KEYS.map(k => [k[1], k[2]]), [`${mac ? '⌘' : 'Ctrl'} 回车`, '记下、收好'], ['Esc', '收起']].map(([k, n]) => `<div><dt>${k}</dt><dd>${n}</dd></div>`).join('');
  $('sFolder').hidden = !D.desktop; $('sWeb').hidden = D.desktop; $('sPath').textContent = D.folder; $('sVer').textContent = `当日 ${VERSION}　zenmind`;
  const o = bookOpt(), l = list().filter(e => kinds.includes(e.kind) && e.day >= o.from), c = {}; for (const e of l) c[e.kind] = (c[e.kind] || 0) + 1; $('sCount').textContent = l.length ? hSay(c) + '。' : '这一段尚无一字。'; $('sMd').disabled = $('sCp').disabled = !l.length;
}
function openSet(to) { setCal(false); drawSet(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; if (to) $(to).closest('section').scrollIntoView({ block: 'start' }); }
$('setBtn').onclick = () => openSet(); $('setX').onclick = () => dlg.close(); dlg.addEventListener('close', () => document.body.append($('toast')));
for (const d of [dlg, pic]) d.addEventListener('mousedown', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } });
const skinName = () => { $('skinName').textContent = SKINS.find(k => k[0] === document.documentElement.dataset.skin)[1]; }, wear = k => { setSkin(k); try { localStorage.setItem('dangri-skin', k); } catch (e) { } skinName(); };
$('skin').onclick = () => { const i = SKINS.findIndex(k => k[0] === document.documentElement.dataset.skin); wear(SKINS[(i + 1) % SKINS.length][0]); };
dlg.addEventListener('click', e => {
  const b = e.target.closest('.seg [data-k]'); if (!b) return; const id = b.parentNode.id, k = b.dataset.k;
  if (id === 'sSkin') wear(k); else if (id === 'sSnd') { Sound.on = k === '1'; Sound.qing(); } else if (id === 'sBs') { ls.set('dangri-chime', k); if (k !== '0') { Sound.on = true; Sound.zhu(); setTimeout(Sound.qing, 1300); } tickNow(); }
  else if (id === 'sRange') range = k; else if (id === 'sKinds') { const n = kinds.includes(k) ? kinds.filter(x => x !== k) : [...kinds, k]; if (n.length) kinds = n; }
  else { if (id === 'sFs') fs0 = k; else lh0 = k; setType(fs0, lh0); try { localStorage.setItem('dangri-fs', fs0); localStorage.setItem('dangri-lh', lh0); } catch (x) { } Rustic.refresh(); }
  drawSet(); $(id).querySelector(`[data-k="${k}"]`).focus();
});
const settle = async () => { if (jT) await jSave(); if (lT) await lSave(); await D.flush(); };
const giveText = async (name, text, type) => { try { if (await D.give([{ name, blob: new Blob([text], { type }) }])) toast(D.desktop ? '已存' : '已交给浏览器下载'); } catch (e) { fail(e); } };
$('sMd').onclick = async () => { await settle(); giveText(`当日 ${RANGE.find(r => r[0] === range)[1]} ${today()}.md`, D.book(bookOpt()), 'text/markdown'); };
$('sCp').onclick = () => copyText(D.book(bookOpt()), '整份已复制');
$('sPack').onclick = async () => { await settle(); giveText(`当日搬家 ${today()}.json`, D.pack(), 'application/json'); };
$('sTake').onclick = () => $('sFile').click();
$('sFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const r = await D.take(await f.text()); render(); drawSet(); toast([r.add ? `带进来${hNum(r.add)}条` : '没有新的', r.same ? `${r.same} 条本来就有` : '', r.both ? `${r.both} 条两边不同，都留着` : '', r.bad ? `${r.bad} 条读不懂，略过了` : ''].filter(Boolean).join('，'), 6000); } catch (x) { toast(x.message, 6000); } };
$('sOpen').onclick = () => D.call('show_folder').catch(fail);
$('sMove').onclick = async () => { try { await settle(); const n = await D.call('move_folder'); if (!n) return; await D.again(); render(); drawSet(); toast('搬好了'); } catch (e) { toast(String(e.message || e), 7000); } };

// ---------- 键盘 ----------
document.addEventListener('keydown', e => {
  if (e.isComposing) return;
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !openDlg()) { const a = document.activeElement; if (a === nt) { e.preventDefault(); nSave(); } else if ($('jpage').contains(a)) { e.preventDefault(); right.set(false, true); } else if ($('lpage').contains(a)) { e.preventDefault(); lsheet.set(false, true); } return; }
  if (e.key === 'Escape' && !openDlg()) { if (!$('cal').hidden) return setCal(false, true); if (!$('kePan').hidden && $('hab').contains(document.activeElement)) { $('kePan').hidden = true; $('rem').setAttribute('aria-expanded', 'false'); return $('rem').focus(); } const o = [lsheet, right, left, heat].find(p => p.open); if (o) o.set(false, true); else if (nId) $('noEdit').click(); else document.activeElement.blur(); return; }
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat || openDlg() || e.target.closest('input,textarea')) return;
  const k = e.key === '？' ? '?' : e.key === '、' || e.key === '／' ? '/' : e.key.toLowerCase(), f = { n: () => openNote(''), j: () => right.open ? right.set(false, true) : openDiary(), l: () => lsheet.open ? lsheet.set(false, true) : openLetter(), a: () => knock(), r: () => left.set(!left.open, true), h: () => heat.set(!heat.open, true), c: () => setCal($('cal').hidden, true), x: () => Incense.open(), '/': openFind, s: () => openSet(), '?': () => openSet('sKeys') }[k];
  if (f) { e.preventDefault(); f(); }
});

// ---------- 开张 ----------
skinName();
const ready = (async () => {
  let note = ''; try { note = await D.start(t => toast(t, 8000)); } catch (e) { note = '存稿的文件夹打不开：' + (e.message || e); }
  shownDay = today(); setNote(null); setDiary(shownDay); setLetter(null); $('web').hidden = D.desktop; render(); if (note) toast(note, 12000); document.documentElement.classList.add('ready');
})();
// 从别的窗口回来：文件夹里改过的，也跟着变。正在写的那几条不动
async function wake() {
  if (document.hidden) return; if (shownDay && shownDay !== today()) newDay(); tickNow(); if (!D.desktop || jT || lT) return;
  try { if (!await D.again()) return; } catch (e) { return; } render(); if (jT || lT) return;
  if (nId && !D.entries.has(nId)) setNote(null); const j = jId ? D.entries.get(jId) : dayDiary(jDay); if ((j ? j.text : '') !== jt.value && (j || jId)) setDiary(jDay, j && j.id); const l = lId && D.entries.get(lId); if (lId && (!l || l.text !== lt.value || (l.to || '') !== lto.value.trim())) setLetter(l || null);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); else wake(); }); addEventListener('focus', wake); addEventListener('blur', () => { if (jT) jSave(); if (lT) lSave(); }); addEventListener('pagehide', () => { if (jT) jSave(); if (lT) lSave(); });
if (D.desktop) { D.on('closing', async () => { try { await Promise.race([settle(), new Promise(r => setTimeout(r, 2500))]); } finally { D.call('bye'); } }); D.on('menu', id => ({ set: () => openSet(), find: openFind, note: () => openNote(''), diary: () => openDiary(), letter: () => openLetter(), keep: () => openSet() })[id]?.()); }
