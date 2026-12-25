'use strict';
/* 木鱼、引磬、铜珠的声音，都是现算的，没有音频文件。Sound.yu() 木鱼，Sound.qing() 引磬，Sound.qing3() 引磬三声，Sound.zhu() 铜珠落碟；Sound.on 记在这台设备上 */
window.Sound = (() => {
  let ctx = null, on = true; try { on = localStorage.getItem('dangri-snd') !== '0'; } catch (e) { }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function tone(c, out, t, f, g, d, f0) {
    const o = c.createOscillator(), v = c.createGain(); o.type = 'sine';
    if (f0) { o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f, t + .022); } else o.frequency.value = f;
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .0015); v.gain.setTargetAtTime(0, t + .0015, d / 5);
    o.connect(v).connect(out); o.start(t); o.stop(t + d * 1.7);
  }
  function tick(c, out, t, f, q, g, d) {
    const n = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    const s = c.createBufferSource(), p = c.createBiquadFilter(), v = c.createGain(); s.buffer = b; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; v.gain.value = g; s.connect(p).connect(v).connect(out); s.start(t);
  }
  // 木鱼：空腔里一声「笃」，短，音头略高往下落
  function yu(c, out, t) {
    const k = rnd(.985, 1.015), f = 415 * k;
    tone(c, out, t, f, .5, .26, f * 1.18); tone(c, out, t, f * 1.52, .2, .15); tone(c, out, t, f * 2.63, .11, .07);
    tick(c, out, t, 1150, 1.1, .5, .014);
  }
  // 引磬：小铜碗，清、长。每个音都是差一点点的两个，合起来会慢慢地晃
  function qing(c, out, t) {
    const f = 1396 * rnd(.997, 1.003);
    for (const [r, g, d, b] of [[1, .15, 5.2, 1.3], [2.74, .06, 2.7, 2.1], [5.18, .026, 1.2, 3.4], [8.2, .010, .5, 0]]) { tone(c, out, t, f * r, g, d); if (b) tone(c, out, t, f * r + b, g * .62, d * .94); }
    tick(c, out, t, 6200, .8, .07, .008);
  }
  // 铜珠落碟：细、短、高，落下去还弹几下
  function zhu(c, out, t) {
    const f = 2480 * rnd(.985, 1.015);
    for (const [w, g] of [[0, 1], [.13, .42], [.215, .2], [.27, .1]]) { for (const [r, a, d] of [[1, .085, .85], [1.51, .05, .5], [2.36, .024, .28]]) tone(c, out, t + w, f * r * (1 + w * .02), a * g, d); tick(c, out, t + w, 5200, 1, .12 * g, .006); }
  }
  // 香燃尽：引磬三声，一声比一声轻
  function qing3(c, out, t) { for (const [w, g] of [[0, 1], [2.1, .75], [4.4, .55]]) { const v = c.createGain(); v.gain.value = g; v.connect(out); qing(c, v, t + w); } }
  const make = () => { const C = window.AudioContext || window.webkitAudioContext; if (C && (!ctx || ctx.state === 'closed')) ctx = new C(); return ctx; };
  function play(fn) {
    if (!on) return;
    try {
      if (!make()) return; const at = Date.now();
      const go = () => { if (Date.now() - at < 3000) fn(ctx, ctx.destination, ctx.currentTime + .004); }; // 等了太久才许出声，就不补了
      if (ctx.state === 'running') go(); else ctx.resume().then(go, () => { });
    } catch (e) { }
  }
  return { yu: () => play(yu), qing: () => play(qing), zhu: () => play(zhu), qing3: () => play(qing3), raw: { yu, qing, zhu, qing3 },
    wake() { try { if (on && make() && ctx.state !== 'running') ctx.resume().catch(() => { }); } catch (e) { } }, get ready() { return on && !!ctx && ctx.state === 'running'; }, get on() { return on; }, set on(v) { on = !!v; try { localStorage.setItem('dangri-snd', on ? '1' : '0'); } catch (e) { } } };
})();
