/* 打包时在真的机器上自己跑一遍：写、改、删、备份、成图，再把结果写出来 */
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), log = [navigator.userAgent], T = window.__TAURI__.core;
  const out = async (n, blob) => T.invoke('smoke_write', new Uint8Array(await blob.arrayBuffer()), { headers: { 'x-name': n } });
  const step = async (n, f) => { try { log.push('ok   ' + n + ' ' + ((await f()) ?? '')); } catch (e) { log.push('FAIL ' + n + ' ' + (e?.message || e)); } }, must = (c, m) => { if (!c) throw new Error(m); };
  addEventListener('error', e => log.push('FAIL error ' + e.message)); addEventListener('unhandledrejection', e => log.push('FAIL promise ' + (e.reason?.message || e.reason)));
  for (let i = 0; i < 150 && !document.documentElement.classList.contains('ready'); i++) await wait(100);
  const files = async () => (await T.invoke('desk')).files, type = (el, s) => { el.focus(); el.value = s; el.dispatchEvent(new Event('input', { bubbles: true })); };
  await step('note', async () => { type(nt, '窗外下雨了\n\n---\n第二行'); $('nsave').click(); await Store.flush(); const f = (await files()).find(f => f.rel.startsWith('纸条/')); must(f && f.text.includes('窗外下雨了\n\n---\n第二行'), 'missing'); must(Store.fromMd(f.rel, f.text, 1).text === '窗外下雨了\n\n---\n第二行', 'round trip'); return f.rel; });
  await step('diary', async () => { openDiary(); type(jt, '今天有了自己的书桌。'); right.set(false); await wait(300); await Store.flush(); const f = (await files()).find(f => f.rel === `日记/${today()}.md`); must(f, 'missing'); });
  await step('letter renamed', async () => { openLetter(); type(lt, '见字如面。Do come in June，记得带茶。'); await wait(1000); type(lto, '阿明'); type(lfr, '阿伟'); await wait(1000); await Store.flush(); const l = (await files()).filter(f => f.rel.startsWith('信/')); must(l.length === 1 && l[0].rel.includes('致阿明'), l.map(f => f.rel).join()); return l[0].rel; });
  await step('changed elsewhere keeps both', async () => { const e = Store.entries.get(lId); await T.invoke('put_one', { old: e.file, dir: '信', want: e.file.slice(2, -3), text: Store.toMd({ ...e, text: '别处改的' }), seen: 0 }); await wait(20); type(lt, '这里改的'); await wait(1000); await Store.flush(); const l = (await files()).filter(f => f.rel.startsWith('信/')); must(l.length === 2 && l.some(f => f.text.includes('别处改的')) && l.some(f => f.text.includes('这里改的')), l.length); });
  await step('trash and put back', async () => { const n = (await files()).length, e = Store.all().find(e => e.kind === 'note'); lsheet.set(false); remove(e); await Store.flush(); must((await files()).length === n - 1, 'not gone'); $('toast').querySelector('button').click(); await Store.flush(); must((await files()).length === n, 'not back'); });
  await step('ke', async () => { keAdd('静坐'); keDo('静坐', true); await Store.flush(); const k = (await T.invoke('desk')).ke; must(k.includes('## 现行\n\n- 静坐') && k.includes(`## ${today()}`), k); });
  await step('no way out', async () => { for (const rel of ['../a.md', '信/../../a.md', '备份/a.md', '信/a.txt', '信/..\\a.md']) { let ok = 0; try { await T.invoke('bin', { rel }); ok = 1; } catch (e) { } must(!ok, rel); } });
  await step('backup', async () => { await Store.backup(); await Store.flush(); });
  await step('take back', async () => { const s = Store.pack(), n = Store.all().length; const r = await Store.take(s); must(r.add === 0 && r.both === 0 && Store.all().length === n, JSON.stringify(r)); });
  await step('pictures', async () => { const e = Store.all().find(e => e.kind === 'letter'); for (const [p, d] of [['zhu', 'h'], ['wu', 'v']]) { const c = await Picture.draw(e, { paper: p, dir: d, seal: true }); await out(`pic-${d}.png`, await Picture.blob(c[0])); } });
  await step('copy picture', async () => { const c = await Picture.draw({ kind: 'note', day: today(), t: 0, text: '一' }, { paper: 'su', dir: 'h', seal: true }); await Store.copyPic(() => Picture.blob(c[0])); });
  await step('fonts', async () => { must(document.fonts.check('20px Zhuque', '当') && document.fonts.check('20px J-WenKai', '当'), 'fonts'); });
  await wait(600); await out('report.txt', new Blob([log.join('\n') + '\n']));
  await wait(6000); T.invoke('bye');
})();
