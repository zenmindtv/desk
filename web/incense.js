'use strict';
/* 香：一，顶上那支香报时（半点铜珠落碟，整点引磬）；二，香篆，点一盘专心做一件事。
   香篆按钟点算，不是一秒一秒数：收起、刷新、关掉再开，都接得上。记在这台设备的 dangri-zhuan：{at 点着的时刻, min 分钟, what 做什么, todo 待办编号, end 提早熄的时刻} */
window.Incense = (() => {
  const LONG = [[15, '一刻'], [30, '半个钟头'], [60, '一个钟头']], long = m => (LONG.find(x => x[0] === m) || [0, `${hNum(m).trim()}分钟`])[1];
  const hm = t => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; }, p2 = n => String(n).padStart(2, '0');

  /* ---------- 报时 ---------- */
  const mode = () => ls.get('dangri-chime', '0'), born = Date.now(), SLOT = 18e5;
  /** 每分钟来看一次：刚过半点或整点就响。打开之前就过了的不补；开着好几个窗口，只响一个；正点着香篆，就不打扰 */
  function chime(d, box) {
    const m = d.getMinutes(), on = mode();
    box.classList.toggle('ling', on !== '0'); box.classList.toggle('half', m >= 30);
    if (m % 30 || on === '0' || (on === '1' && (d.getHours() < 7 || d.getHours() + m / 60 > 22)) || (st && !over())) return;
    const slot = String(Math.floor(d / SLOT)); if (born > Math.floor(d / SLOT) * SLOT || !Sound.ready) return;
    if (String(ls.get('dangri-rang', '')) === slot) return; ls.set('dangri-rang', slot);
    if (m) Sound.zhu(); else Sound.qing(); box.classList.remove('ring'); void box.offsetWidth; box.classList.add('ring');
  }

  /* ---------- 香篆的纹 ---------- */
  // 一笔到底：四格，七圈，在每一格里来回走，从最外圈进去，再从最里圈出来，像宋人的百刻香印
  const D = (() => {
    const R = [...Array(7)].map((_, k) => 188 - k * 21), pt = (r, a) => `${(200 + r * Math.cos(a)).toFixed(2)} ${(200 + r * Math.sin(a)).toFixed(2)}`; let d = '';
    for (let q = 0; q < 4; q++) {
      const a0 = -Math.PI / 2 + q * Math.PI / 2, a1 = a0 + Math.PI / 2; (q % 2 ? [...R].reverse() : R).forEach((r, i) => {
        const e = 10.5 / r, from = i % 2 ? a1 - e : a0 + e, to = i % 2 ? a0 + e : a1 - e;
        d += i ? `L${pt(r, from)}` : q ? `A${r} ${r} 0 0 1 ${pt(r, from)}` : `M${pt(r, from)}`; d += `A${r} ${r} 0 0 ${i % 2 ? 0 : 1} ${pt(r, to)}`;
      });
    }
    return d;
  })();
  const dl = $('zhuan'), face = $('zhFace'), ask = $('zhAsk');
  $('zhPan').innerHTML = `<svg viewBox="0 0 400 400" aria-hidden="true"><defs><linearGradient id="yan3" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="-34"><stop offset="0" stop-opacity=".8"/><stop offset=".5" stop-opacity=".45"/><stop offset="1" stop-opacity="0"/></linearGradient></defs>
    <circle class="pan" cx="200" cy="200" r="198.5"/><circle class="pan2" cx="200" cy="200" r="194"/><path class="hui" d="${D}"/><path class="fen" d="${D}"/><path class="re" d="${D}"/>
    <g class="dian2"><g class="yans" stroke="url(#yan3)"><path class="yan a" d="M0-1c-5-6 5-10 1-17s4-9 1-16"/><path class="yan b" d="M0-1c3-7-4-11 0-17s-5-8-2-15"/></g><circle r="5.5"/></g></svg><p id="zhMid"></p>`;
  const [hui, fen, re] = ['.hui', '.fen', '.re'].map(s => dl.querySelector(s)), spark = dl.querySelector('.dian2'), LEN = fen.getTotalLength();
  fen.style.strokeDasharray = `${LEN} ${LEN}`; re.style.strokeDasharray = `16 ${LEN * 2}`;
  function burn(p) { // p：烧掉了几分之几
    fen.style.strokeDashoffset = -p * LEN; hui.style.visibility = p > 0 ? 'visible' : 'hidden'; const lit = p > 0 && p < 1; spark.style.display = re.style.display = lit ? '' : 'none';
    if (lit) { const a = fen.getPointAtLength(p * LEN); spark.setAttribute('transform', `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)})`); re.style.strokeDashoffset = -p * LEN; }
  }

  /* ---------- 点、烧、尽 ---------- */
  let st = null, min = 30, todo = '', endT = 0, secT = 0, wl = null, was = '';
  const load = () => { const s = ls.get('dangri-zhuan', null); st = s && s.at && s.min && Date.now() - s.at < 12 * 36e5 ? s : null; }, keep = () => st ? ls.set('dangri-zhuan', st) : ls.del('dangri-zhuan');
  const stop = () => st.end || st.at + st.min * 6e4, over = () => Date.now() >= stop(), used = () => Math.max(1, Math.round((stop() - st.at) / 6e4));
  /** 还剩几分钟；没点着是 0，已经烧尽等着收是 -1 */
  const left = () => !st ? 0 : over() ? -1 : Math.ceil((stop() - Date.now()) / 6e4);
  function light() {
    st = { at: Date.now(), min, what: $('zhWhat').value.replace(/\s+/g, ' ').trim().slice(0, 100), todo }; const t = todo && todos().find(x => x.id === todo); if (!t || t.text !== st.what) st.todo = '';
    keep(); Sound.wake(); Sound.qing(); arm(); draw(); awake(); $('zhOff').focus();
  }
  function arm() { clearTimeout(endT); if (st && !over()) endT = setTimeout(done, Math.min(stop() - Date.now() + 30, 2e9)); tickNow(); }
  function done() {
    if (!st) return; if (!over()) return arm(); draw(); tickNow(); sleep();
    if (st.rang || Date.now() - stop() > 12e4) return; if (String(ls.get('dangri-zrang', '')) === String(st.at)) return; ls.set('dangri-zrang', String(st.at)); // 几个窗口只响一个
    Sound.qing3();
  }
  function off() { const n = (Date.now() - st.at) / 6e4; if (n < 3) { st = null; keep(); arm(); return draw(true); } st.end = Date.now(); keep(); arm(); draw(); } // 不到三分钟，当没点过
  function clear() { st = null; todo = ''; keep(); clearTimeout(endT); }

  /* ---------- 画 ---------- */
  function draw(focus) {
    if (!dl.open) return; const on = st && !over(), end = st && over(), key = on ? 'on' : end ? 'end' : 'ask';
    dl.className = key; burn(!st ? 0 : end && !st.end ? 1 : Math.max(.0005, Math.min(1, ((end ? st.end : Date.now()) - st.at) / (st.min * 6e4))));
    if (end) spark.style.display = re.style.display = 'none';
    const mid = on ? (n => n > 1 ? `<b>${cnN(n)}</b><small>分</small>` : '将尽')(left()) : end ? '尽' : min === 15 ? '一刻' : min === 30 ? '半炷' : '一炷'; if ($('zhMid').dataset.h !== mid) $('zhMid').innerHTML = $('zhMid').dataset.h = mid;
    if (key !== was) {
      was = key; ask.hidden = key !== 'ask'; face.hidden = key === 'ask';
      if (key === 'on') face.innerHTML = `<p class="wh2">${esc(st.what) || '静一静'}</p><p class="sm">${hm(st.at)} 点着，${hm(stop())} 燃尽。收起来也照样烧。</p><div class="zb"><button type="button" class="line" id="zhOff">熄了</button></div>`;
      if (key === 'end') { const t = st.todo && todos().find(x => x.id === st.todo && !x.done); face.innerHTML = `<p class="wh2">${st.end ? '香熄了' : '香燃尽了'}</p><p class="sm">${st.what ? esc(st.what) + '，' : ''}${long(used())}</p><div class="zb"><button type="button" class="act" data-z="note">记成纸条</button>${t ? '<button type="button" class="line" data-z="todo">日课记上一笔</button>' : ''}<button type="button" class="line" data-z="new">再点一盘</button></div>`; }
    }
    if (key === 'ask') {
      $('zhLong').innerHTML = LONG.map(([m, n]) => `<button type="button" data-k="${m}" aria-pressed="${m === min}">${n}</button>`).join('');
      const l = todos().filter(x => !x.done).slice(0, 4); $('zhTodo').innerHTML = l.map(x => `<button type="button" data-id="${esc(x.id)}" aria-pressed="${x.id === todo}">${esc(x.text)}</button>`).join('');
      if (focus) $('zhGo').focus();
    }
  }
  // 香篆开着的时候不让电脑自己锁屏，不然烧尽了响不了
  async function awake() { try { if (dl.open && st && !over() && navigator.wakeLock && !document.hidden && (!wl || wl.released)) wl = await navigator.wakeLock.request('screen'); } catch (e) { } }
  const sleep = () => { if (wl) wl.release().catch(() => { }); wl = null; };
  function open() {
    if (dl.open) return; setCal(false); load(); was = ''; dl.showModal(); dl.append($('toast')); draw(); awake(); clearInterval(secT); secT = setInterval(draw, 1000);
    ($('zhOff') && !face.hidden ? $('zhOff') : st ? face.querySelector('button') : $('zhGo')).focus({ preventScroll: true });
  }
  dl.addEventListener('close', () => { clearInterval(secT); sleep(); tickNow(); document.body.append($('toast')); const b = document.querySelector('#week .now2'); if (b) b.focus({ preventScroll: true }); });
  $('zhX').onclick = () => dl.close();
  ask.onsubmit = e => { e.preventDefault(); light(); };
  dl.addEventListener('click', e => {
    const k = e.target.closest('#zhLong [data-k]'), t = e.target.closest('#zhTodo [data-id]'), z = e.target.closest('[data-z]');
    if (k) { min = +k.dataset.k; draw(); $('zhLong').querySelector(`[data-k="${min}"]`).focus(); }
    else if (t) { const same = todo === t.dataset.id; todo = same ? '' : t.dataset.id; $('zhWhat').value = same ? '' : t.textContent; draw(); const b = $('zhTodo').querySelector(`[data-id="${CSS.escape(t.dataset.id)}"]`); if (b) b.focus(); }
    else if (e.target.closest('#zhOff')) off();
    else if (z) {
      const v = z.dataset.z;
      if (v === 'note') { jot(`${st.what || '点了一盘香'}，${long(used())}。${hm(st.at)} 到 ${hm(stop())}`); z.disabled = true; z.textContent = '记下了'; }
      if (v === 'todo') { keDo(st.todo, true); z.disabled = true; z.textContent = '记上一笔'; }
      if (v === 'new') { clear(); $('zhWhat').value = ''; tickNow(); draw(true); }
    }
  });
  $('week').addEventListener('click', e => { if (e.target.closest('.now2')) open(); });
  addEventListener('storage', e => { if (e.key && /dangri-zhuan$/.test(e.key)) { load(); was = ''; arm(); draw(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { done(); draw(); awake(); } });
  // 浏览器要人先点过一下，才许出声
  document.addEventListener('pointerdown', () => { if (mode() !== '0' || st) Sound.wake(); }, { passive: true });
  load(); arm();
  return { open, chime, left, clear() { clear(); if (dl.open) dl.close(); }, mode };
})();
tickNow();
