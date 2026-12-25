'use strict';
/* 竹简、麻绳、绳结。都用 SVG 现画，颜色取当前配色的变量，换配色跟着变。
 * Rustic.jian(el)  把一张抽拉的纸画成编起来的竹片（el 里要有 .spine）
 * Rustic.sheng(el) 给能滚动的地方配一根麻绳：拖绳上的结来滚，原来的滚动条藏起来；键盘、滚轮、手指照常
 * Rustic.cord()    一段横的麻绳；Rustic.knot 一个绳结 */
window.Rustic = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  // 麻绳：两股细线交缠。结：一个扁圆，中间一道
  const twist = '<g fill="none" stroke-linecap="round"><path d="M1.6 -6C1.6 -3 6.4 -3 6.4 0S1.6 3 1.6 6 6.4 9 6.4 12 1.6 15 1.6 18" stroke="var(--rope)" stroke-width="1.5"/><path d="M6.4 -6C6.4 -3 1.6 -3 1.6 0S6.4 3 6.4 6 1.6 9 1.6 12 6.4 15 6.4 18" stroke="var(--rope-lo)" stroke-width="1.5"/></g>';
  const defs = document.createElement('div');
  defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; defs.setAttribute('aria-hidden', 'true');
  defs.innerHTML = `<svg width="0" height="0"><defs>
    <pattern id="ropeV" width="8" height="12" patternUnits="userSpaceOnUse">${twist}</pattern>
    <pattern id="ropeH" width="8" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-90)">${twist}</pattern>
    <symbol id="knot" viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="6.2" ry="7.4" fill="var(--rope-lo)"/><path d="M7.4 9.4c3 .4 6.6 2.6 8.8 5.6" fill="none" stroke="var(--sheet)" stroke-width="1.2" stroke-linecap="round" opacity=".8"/></symbol>
  </defs></svg>`;
  document.body.prepend(defs);
  const knot = '<svg class="knot" viewBox="0 0 24 24" aria-hidden="true"><use href="#knot"/></svg>';
  const cord = () => '<svg class="cord" aria-hidden="true"><rect width="100%" height="8" fill="url(#ropeH)"/></svg>';

  // ---------- 竹简：只留意思 ----------
  // 书脊是几片平涂的竹片，拉开的部分是一整面白纸，不画格子和线；编绳只在书脊上
  function jian(el) {
    const sp = el.querySelector('.spine'), svg = document.createElementNS(NS, 'svg'), right = el.classList.contains('right');
    svg.setAttribute('class', 'jian'); svg.setAttribute('aria-hidden', 'true'); el.prepend(svg);
    let key = '';
    const draw = () => {
      const W = el.offsetWidth, H = el.offsetHeight, S = sp.offsetWidth; if (!W || !H || !S) return;
      const cs = getComputedStyle(el), y1 = parseFloat(cs.getPropertyValue('--y1')) || 40, y2 = H - (parseFloat(cs.getPropertyValue('--y2')) || 30);
      const k = [W, H, S, y1, y2].join(); if (k === key) return; key = k;
      const n = Math.max(1, Math.round(S / 28)), s = S / n, f = v => v.toFixed(1), x0 = right ? 0 : W - S;
      let a = `<rect x="${right ? 2 : -2}" y=".5" width="${W}" height="${H - 1}" fill="var(--jian-in)" stroke="var(--line)"/>`;
      for (let i = 0; i < n; i++) a += `<rect x="${f(x0 + i * s + 1)}" y=".5" width="${f(s - 2)}" height="${H - 1}" rx="2" fill="var(--jian)" stroke="var(--jian-lo)" stroke-width="1"/>`;
      const line = y => `<g transform="translate(${f(x0)} ${f(y - 4)})"><rect width="${f(S)}" height="8" fill="url(#ropeH)"/></g>`;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
      svg.innerHTML = `${a}${line(y1)}${line(y2)}`;
      sp.style.setProperty('--lx', f((right ? Math.ceil((n - 1) / 2) : Math.floor((n - 1) / 2)) * s + s / 2) + 'px'); sp.style.setProperty('--ly', f(y1 + 14) + 'px');
    };
    new ResizeObserver(draw).observe(el); draw();
    matchMedia('(max-width:1130px)').addEventListener('change', () => { key = ''; draw(); });
  }

  // ---------- 麻绳滚动 ----------
  const done = new WeakSet(), all = new Set();
  function sheng(el) {
    if (!el || done.has(el)) return; done.add(el); el.classList.add('has-rope');
    const r = document.createElement('div'); r.className = 'sheng'; r.setAttribute('aria-hidden', 'true');
    r.innerHTML = `<svg class="sl"><rect width="8" height="100%" fill="url(#ropeV)"/></svg><span class="sk">${knot}</span>`;
    el.after(r);
    const sl = r.firstChild, bar = sl.firstChild, sk = r.lastChild, KH = 30;
    let h = 0, room = 0;
    const put = () => {
      const y = room > 0 ? el.scrollTop / room * (h - KH) : 0;
      sk.style.transform = `translateY(${y.toFixed(1)}px)`; bar.setAttribute('transform', `translate(0 ${(y % 12 - 12).toFixed(2)})`); // 结走多少，绳就走多少
    };
    const fit = () => {
      if (!el.isConnected) { r.remove(); all.delete(fit); ro.disconnect(); return; }
      h = el.clientHeight; room = el.scrollHeight - h; r.hidden = room < 3 || h < 60; if (r.hidden) return;
      r.style.top = el.offsetTop + 'px'; r.style.left = el.offsetLeft + el.offsetWidth - 22 + 'px'; r.style.height = h + 'px';
      sl.setAttribute('width', 8); sl.setAttribute('height', h); bar.setAttribute('height', h + 24); put();
    };
    const ro = new ResizeObserver(fit); ro.observe(el); all.add(fit);
    el.addEventListener('scroll', put, { passive: true }); el.addEventListener('input', fit);
    let on = false, y0 = 0, s0 = 0, v = 0, ly = 0, lt = 0, raf = 0;
    r.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); on = true; cancelAnimationFrame(raf); r.setPointerCapture(e.pointerId); r.classList.add('pulling'); y0 = ly = e.clientY; lt = e.timeStamp; v = 0; s0 = el.scrollTop; });
    r.addEventListener('pointermove', e => { if (!on) return; if (e.timeStamp > lt) { v = (e.clientY - ly) / (e.timeStamp - lt); ly = e.clientY; lt = e.timeStamp; } el.scrollTop = s0 + (e.clientY - y0) / Math.max(1, h - KH) * room; });
    const up = e => {
      if (!on) return; on = false; r.classList.remove('pulling');
      // 松手时绳子还会顺着滑一小段
      if (e.timeStamp - lt > 60 || Math.abs(v) < .15 || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
      let t = performance.now(), u = Math.max(-1.6, Math.min(1.6, v)); const go = n => { const d = Math.min(40, n - t); t = n; el.scrollTop += u * d / Math.max(1, h - KH) * room; u *= Math.pow(.992, d); if (Math.abs(u) > .02) raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go);
    };
    r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
    r.addEventListener('wheel', e => { el.scrollTop += e.deltaY; }, { passive: true });
    fit();
  }
  const refresh = () => all.forEach(f => f());
  return { jian, sheng, refresh, knot, cord };
})();
