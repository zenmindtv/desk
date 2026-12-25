// 画面出来之前先套上配色，避免闪一下。颜色写在 app.css 里：html[data-skin=...]，出处在 home 仓库 dev/skins/，一浅一深轮换
window.SKINS = [['juan', '竹纸', '#e8dfce', 0], ['dai', '黛山', '#1d2631', 1], ['ying', '影青', '#d9ddd3', 0], ['song', '松壑', '#1f2821', 1], ['qiu', '秋山', '#dccfb0', 0], ['tan', '紫檀', '#2a1e20', 1]];
window.setSkin = function (id) {
  id = ({ mo: 'song', qi: 'tan' })[id] || id;   // 以前选了建盏、楚漆的，换到接替它的松壑、紫檀
  var k = window.SKINS.filter(function (x) { return x[0] === id; })[0] || window.SKINS[0];
  document.documentElement.dataset.skin = k[0];
  document.querySelector('meta[name=theme-color]').content = k[2];
  return k;
};
// 内容的字号和行距：设置里选的，也在画面出来之前套上。界面的字不跟着变
window.FS = [['s', '小', .9], ['m', '中', 1], ['l', '大', 1.16], ['x', '特大', 1.36]]; window.LHS = [['t', '紧', 1.6], ['m', '中', 1.85], ['l', '松', 2.15]];
window.setType = function (f, l) {
  var pick = function (a, k) { return a.filter(function (x) { return x[0] === k; })[0] || a.filter(function (x) { return x[0] === 'm'; })[0]; }, a = pick(window.FS, f), b = pick(window.LHS, l), st = document.documentElement.style;
  st.setProperty('--fs', a[2]); st.setProperty('--lh', b[2]); return [a[0], b[0]];
};
(function () { var s, f, l; try { s = localStorage.getItem('dangri-skin'); f = localStorage.getItem('dangri-fs'); l = localStorage.getItem('dangri-lh'); } catch (e) { } window.setSkin(s); window.setType(f, l); })();
