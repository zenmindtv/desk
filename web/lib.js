'use strict';
/* 日子、农历、节气、中文数字：从 Today 搬来，和界面无关 */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0');
const dk = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const pk = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const hm = t => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const WK = ['日', '一', '二', '三', '四', '五', '六'];
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } },
};
// 日期写成汉字：十二月二十二日；星期格里用短的：廿二
const CN = '〇一二三四五六七八九十';
const cnN = n => n < 11 ? CN[n] : (n < 20 ? '' : CN[n / 10 | 0]) + '十' + (n % 10 ? CN[n % 10] : '');
const cnS = n => n === 30 ? '三十' : n > 30 ? '卅' + CN[n - 30] : n > 20 ? '廿' + CN[n - 20] : cnN(n);
const cnD = d => `${cnN(d.getMonth() + 1)}月${cnN(d.getDate())}日`;
// 农历：浏览器自带的历法。拿不到就不写
function lunar(d) {
  try {
    const o = {}; new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { year: 'numeric', month: 'long', day: 'numeric' }).formatToParts(d).forEach(x => { o[x.type] = x.value; });
    // 苹果给的写法不一样：日可能是「十四」「14日」，月可能是「11」「闰6」
    const num = v => { v = String(v || '').replace(/[日初]/g, ''); return parseInt(v, 10) || Array.from({ length: 30 }, (_, i) => i + 1).find(i => cnN(i) === v || cnS(i) === v) || 0; };
    const n = num(o.day), leap = /^闰/.test(o.month || ''), mv = String(o.month || '').replace(/^闰|月$/g, ''), mn = parseInt(mv, 10); if (!n || !mv) return '';
    const mo = (leap ? '闰' : '') + (mn ? ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '腊'][mn - 1] : mv) + '月', gz = o.yearName || (/^[甲乙丙丁戊己庚辛壬癸]/.test(o.relatedYear || o.year || '') ? (o.relatedYear || o.year).replace(/年$/, '') : '');
    return `${gz ? gz + '年' : ''}${mo}${n < 11 ? '初' + CN[n] : n === 20 ? '二十' : cnS(n)}`;
  } catch (e) { return ''; }
}
const YX = '<svg class="yx" width="54" height="54" viewBox="0 0 54 54" aria-hidden="true"><path d="M33 7C21 3 8 12 7 26s10 22 22 21 20-13 17-25c-1-5-4-9-7-11" stroke-width="3.6"/><path d="M36 9c5 3 8 7 9 12" stroke-width="1.2"/></svg>'; // 未画完的圆相
const cnQ = n => n === 2 ? '两' : cnN(n);
const hNum = n => n > 99 ? ` ${n} ` : cnQ(n);
// ---------- 二十四节气（2001–2099 的通用算法） ----------
const TERMS = [['小寒', 5.4055], ['大寒', 20.12], ['立春', 3.87], ['雨水', 18.73], ['惊蛰', 5.63], ['春分', 20.646], ['清明', 4.81], ['谷雨', 20.1], ['立夏', 5.52], ['小满', 21.04], ['芒种', 5.678], ['夏至', 21.37], ['小暑', 7.108], ['大暑', 22.83], ['立秋', 7.5], ['处暑', 23.13], ['白露', 7.646], ['秋分', 23.042], ['寒露', 8.318], ['霜降', 23.438], ['立冬', 7.438], ['小雪', 22.36], ['大雪', 7.18], ['冬至', 21.94]];
function term(d) {
  const y = d.getFullYear() % 100, m = d.getMonth();
  for (const i of [m * 2, m * 2 + 1]) {
    let day = Math.floor(y * 0.2422 + TERMS[i][1]) - Math.floor((m < 2 ? y - 1 : y) / 4);
    if (y === 26 && i === 3) day--;
    if (day === d.getDate()) return TERMS[i][0];
  }
  return '';
}

