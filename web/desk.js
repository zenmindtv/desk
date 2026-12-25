'use strict';
/* 桌上的几样东西：抽屉（竹简）、蜻蜓、引磬、一支香。都从 Today 搬来 */
// 浅色点一支香，深色放一盏热茶，下面是现在的时间。香每个整点换一支新的，随着分钟慢慢变短
const NOW = (() => {
  const grad = (id, y) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y}" y2="${y - 34}"><stop offset="0" stop-opacity=".75"/><stop offset=".55" stop-opacity=".5"/><stop offset="1" stop-opacity="0"/></linearGradient>`;
  const xiang = `<svg class="xiang" viewBox="0 0 40 46" aria-hidden="true"><defs>${grad('yan1', 40)}</defs><path class="zhi" d="M20 40V12"/><g class="zhu2"><path d="M20.5 20.4c2 0 3 .8 3 2.2"/><circle cx="23.5" cy="24.8" r="2.2"/></g><g class="huo"><g stroke="url(#yan1)"><path class="yan a" d="M20 39c-5-6 5-10 1-17s4-9 1-16"/><path class="yan b" d="M20 39c3-7-4-11 0-17s-5-8-2-15"/></g><circle cx="20" cy="40" r="1.7"/></g><path class="zuo" d="M7 40h26c-1 3-4 5-8 5H15c-4 0-7-2-8-5z"/></svg>`;
  const cha = `<svg class="cha" viewBox="0 0 40 46" aria-hidden="true"><defs>${grad('yan2', 23)}</defs><g stroke="url(#yan2)"><path class="yan a" d="M14 23c-4-5 4-8 1-14s3-8 1-14"/><path class="yan b" d="M21 22c4-6-4-9 0-16s-3-8 0-15"/><path class="yan c" d="M27 23c-3-5 4-8 1-14s3-7 1-12"/></g><path class="wan" d="M5 24c1 9 6 14 11 16h8c5-2 10-7 11-16"/><ellipse class="wan" cx="20" cy="24" rx="15" ry="4"/><ellipse class="tang" cx="20" cy="24.8" rx="12" ry="2.7"/><ellipse class="bo" cx="20" cy="24.8" rx="12" ry="2.7"/><path class="tuo" d="M9 43c5 2 17 2 22 0"/></svg>`;
  return `<button type="button" class="now2" aria-haspopup="dialog">${xiang}${cha}<time></time><small></small></button>`;
})();
const QING = '<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(16 16 20)"><path class="bing" d="M14 23h4l1 14c0 2-6 2-6 0z"/><path class="dian" d="M10 21c1 3 11 3 12 0"/><path class="wan" d="M6 8C4 16 9 21 16 21s12-5 10-13"/><ellipse class="wan" cx="16" cy="8" rx="10" ry="3"/></g><g class="chui"><path d="M38 31L31 14"/><path class="tou" d="M31 14l-2-5"/></g></svg>';
const strike = (el, deg) => { if (el && el.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) el.animate([{ transform: 'none' }, { transform: `rotate(${-deg}deg)`, offset: .3 }, { transform: `rotate(${deg * .45}deg)`, offset: .62 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); };
const bx = $('box');
const ting = document.querySelector('.ting'), HOMEA = -38; let tingFly = null;
function flyTing() {
  if (tingFly || document.hidden || bx.classList.contains('open') || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const w = Math.min(460, bx.clientWidth - 110), hh = Math.min(190, bx.clientHeight - 130), R = Math.random, P = [[0, 0], [-w * .14, -hh * .5]];
  for (const f of [.42, .72, .96, .66, .34]) P.push([-w * (f + (R() - .5) * .12), -hh * (.12 + R() * .84)]);
  P.push([-w * .1, -hh * .62], [0, 0]);
  // 经过各点的一条圆滑曲线；头朝着飞的方向，飞到一处会悬一下
  const pt = (i, t) => { const g = k => P[Math.max(0, Math.min(P.length - 1, k))], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); return [f(0), f(1)]; };
  const kf = [], N = 12; let ang = HOMEA, clock = 0;
  for (let i = 0; i < P.length - 1; i++) for (let k = i ? 1 : 0; k <= N; k++) {
    const u = k / N, t = u * u * (3 - 2 * u), a = pt(i, t), b = pt(i, Math.min(1, t + .02)), last = i === P.length - 2;
    let to = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI + 90; if (last && k > N * .55) to = HOMEA; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < .05) to = ang;
    let d = (to - ang) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; ang += d * .42; clock += k ? 1 : 0;
    kf.push({ transform: `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px) rotate(${ang.toFixed(1)}deg)`, at: clock });
  }
  const end = kf[kf.length - 1]; end.transform = `translate(0,0) rotate(${HOMEA + Math.round((ang - HOMEA) / 360) * 360}deg)`;
  ting.classList.add('fly'); tingFly = ting.animate(kf.map(k => ({ transform: k.transform, offset: k.at / clock })), { duration: 7200 + R() * 1600, easing: 'linear' });
  tingFly.onfinish = tingFly.oncancel = () => { tingFly = null; ting.classList.remove('fly'); };
}
(function next(ms) { setTimeout(() => { flyTing(); next(17000 + Math.random() * 12000); }, ms); })(2500);
$('wu').addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') flyTing(); });
$('wu').addEventListener('click', () => $('nt').focus());

/** 抽拉的纸：按住书脊能拖，点一下也能开合。side：1 从左边出来，-1 从右边 */
function pull(el, sp, side, onOpen, other) {
  const inn = el.querySelector('.in');
  const me = {
    open: false,
    set(open, focus) {
      const was = me.open; me.open = open;
      el.classList.remove('drag'); el.style.removeProperty('--p'); el.classList.toggle('open', open);
      sp.setAttribute('aria-expanded', String(open)); inn.inert = !open;
      if (open) { if (!was) onOpen(); other().forEach(o => o.open && o.set(false)); }
      else if (was && focus) sp.focus({ preventScroll: true });
    },
  };
  let x0 = 0, w = 1, p0 = 0, p = 0, moved = false, on = false, vx = 0, lx = 0, lt = 0, eat = false;
  sp.addEventListener('pointerdown', e => { if (e.button) return; on = true; sp.setPointerCapture(e.pointerId); moved = false; x0 = lx = e.clientX; lt = e.timeStamp; vx = 0; p0 = me.open ? 1 : 0; w = Math.max(80, el.offsetWidth - (parseFloat(getComputedStyle(sp).width) || 0)); });
  sp.addEventListener('pointermove', e => {
    if (!on) return; const dx = (e.clientX - x0) * side;
    if (!moved) { if (Math.abs(dx) < 6) return; moved = true; el.classList.add('drag'); if (!me.open) onOpen(); }
    if (e.timeStamp > lt) { vx = (e.clientX - lx) * side / (e.timeStamp - lt); lx = e.clientX; lt = e.timeStamp; }
    p = Math.min(1, Math.max(0, p0 + dx / w)); el.style.setProperty('--p', p.toFixed(4));
  });
  const up = e => {
    if (!on) return; on = false; if (!moved) return;
    void el.offsetWidth; eat = true; setTimeout(() => { eat = false; }, 60);
    const open = e.type === 'pointercancel' ? p0 === 1 : Math.abs(vx) > .35 ? vx > 0 : p > (p0 ? .75 : .25);
    me.set(open, !open);
  };
  sp.addEventListener('pointerup', up); sp.addEventListener('pointercancel', up);
  sp.addEventListener('click', () => { if (!eat) me.set(!me.open, true); });
  return me;
}
