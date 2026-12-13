/* ==========================================================
   华夏编年 · 交互
   路由：#/  首页（长河 + 朝代）
         #/d/<朝代id>[?y=年份]  朝代详情（可高亮某年在位的君主）
         #/events[?c=类别]       大事年表
         #/search[?y=年份 | ?q=关键词]  查询
   ========================================================== */
import { CATS, ERAS, DYNASTIES } from './data.js';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- 年份工具 ---------- */
const MIN_Y = -1600, MAX_Y = 1912, SURE_Y = -841;   // 共和元年以前为约数
const astro = (y) => (y < 0 ? y + 1 : y);           // 历史纪年 → 天文纪年（含 0 年），便于计算
const span = (a, b) => astro(b) - astro(a);
const yy = (y) => (y < 0 ? `前${-y}` : `${y}`);
const approx = (y) => (y != null && y < SURE_Y ? '约' : '');
const fmtY = (y) => (y == null ? '？' : approx(y) + yy(y));
const fmtYear = (y) => `${approx(y)}${y < 0 ? '公元前 ' + -y : '公元 ' + y} 年`;
function range(s, e) {
  if (s == null && e == null) return '年代不详';
  if (e == null) return `${fmtY(s)} 起`;
  if (s == null) return `？—${fmtY(e)}`;
  if (s === e) return fmtY(s);
  return `${fmtY(s)}—${approx(s) ? yy(e) : fmtY(e)}`;
}
const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
function ganzhi(y) {
  const i = (((astro(y) - 4) % 60) + 60) % 60;
  return STEMS[i % 10] + BRANCHES[i % 12];
}
const CN = '〇一二三四五六七八九';
const cnNum = (n) => {
  if (n <= 10) return n === 10 ? '十' : CN[n];
  if (n < 20) return '十' + (n % 10 ? CN[n % 10] : '');
  if (n < 100) return CN[Math.floor(n / 10)] + '十' + (n % 10 ? CN[n % 10] : '');
  return String(n);
};

/* ---------- 数据整理 ---------- */
const ERA = Object.fromEntries(ERAS.map((e) => [e.id, e]));
const DYN = Object.fromEntries(DYNASTIES.map((d) => [d.id, d]));
const color = (d) => `var(--e-${d.era})`;

const RULERS = [];
const EVENTS = [];
DYNASTIES.forEach((d, di) => {
  d.index = di;
  d.parts = d.parts || [{ name: null, start: d.start, end: d.end, rulers: d.rulers || [] }];
  const names = new Set();
  d.parts.forEach((p) => {
    p.list = p.rulers.map(([t, n, nh, s, e, note], i) => {
      const r = { t, n, nh, s, e, note, i, part: p, d };
      if (t !== '（共和）') names.add(n);
      RULERS.push(r);
      return r;
    });
  });
  d.rulerCount = names.size;
  d.evList = (d.events || []).map(([y, c, t, k], i) => {
    const ev = { y, c, t, k: !!k, d, i };
    EVENTS.push(ev);
    return ev;
  }).sort((a, b) => a.y - b.y || a.i - b.i);
});
EVENTS.sort((a, b) => a.y - b.y || a.d.index - b.d.index);
const RULER_TOTAL = DYNASTIES.reduce((n, d) => n + d.rulerCount, 0);

const rulerLabel = (r) => (r.t ? `${r.t}` : r.n);
const rulerSub = (r) => (r.t ? r.n : '');
const partName = (r) => r.part.name || r.d.name;

/* ---------- 昼 / 夜 ---------- */
const themeBtn = $('#themeBtn'), metaTheme = $('#metaTheme');
const themeStore = {
  get() { try { return localStorage.getItem('biannian-theme'); } catch (e) { return null; } },
  set(v) { try { localStorage.setItem('biannian-theme', v); } catch (e) {} },
};
function applyTheme(t) {
  root.dataset.theme = t;
  metaTheme.content = t === 'dark' ? '#121417' : '#f3eee2';
  themeBtn.setAttribute('aria-pressed', String(t === 'dark'));
  themeBtn.title = t === 'dark' ? '夜（点击回到白昼）' : '昼（点击入夜）';
}
applyTheme(root.dataset.theme || 'light');
themeBtn.addEventListener('click', (e) => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  themeStore.set(next);
  if (!document.startViewTransition || reduceMotion) return applyTheme(next);
  const x = e.clientX || innerWidth - 40, y = e.clientY || 30;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => applyTheme(next)).ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 800, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
    );
  });
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if (!themeStore.get()) applyTheme(e.matches ? 'dark' : 'light');
});

/* ---------- 通用 ---------- */
const nav = $('#nav');
const onScroll = () => nav.classList.toggle('scrolled', scrollY > 20);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// 页内锚点（非路由）平滑滚动，不改动 hash
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const href = a.getAttribute('href');
  if (href.startsWith('#/')) return;
  e.preventDefault();
  const el = href === '#top' ? null : document.getElementById(href.slice(1));
  if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  else scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
});

const toastEl = $('#toast');
let toastTimer = 0;
function toast(msg, onClick, ms = 3200) {
  toastEl.textContent = msg;
  toastEl.onclick = onClick || null;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

/* ---------- 首页：统计 ---------- */
const nowY = new Date().getFullYear();
$('#todayGz').textContent = `${ganzhi(nowY)}年`;
$('#sinceQing').textContent = String(nowY - 1912);
$('#statDyn').textContent = String(DYNASTIES.length);
$('#statRuler').textContent = String(RULER_TOTAL);
$('#statEvent').textContent = String(EVENTS.length);
$('#dynDesc').textContent = `${ERAS.length} 个时代，${DYNASTIES.length} 个朝代与政权，共 ${RULER_TOTAL} 位君主。点开每一卷，看帝王世系与大事记。`;

/* ---------- 首页：长河 ---------- */
const riverScroll = $('#riverScroll'), riverTrack = $('#riverTrack');
const ZOOMS = [0.3, 0.45, 0.65, 0.9, 1.3, 1.9, 2.8, 4];
let zoomIdx = innerWidth < 720 ? 2 : 3;
const tip = document.createElement('div');
tip.className = 'r-tip';
tip.setAttribute('aria-hidden', 'true');
document.body.appendChild(tip);

// 车道：中原王朝占前两道，并立政权依次向下
function assignLanes() {
  const main = [[], []], sub = [];
  const place = (lanes, d, max) => {
    for (let i = 0; i < (max ?? lanes.length + 1); i++) {
      lanes[i] = lanes[i] || [];
      const last = lanes[i][lanes[i].length - 1];
      if (!last || astro(d.start) >= astro(last.end)) { lanes[i].push(d); return i; }
    }
    return -1;
  };
  [...DYNASTIES].sort((a, b) => a.start - b.start).forEach((d) => {
    if (d.main) {
      const i = place(main, d, 2);
      if (i >= 0) { d.lane = i; d.sub = false; return; }
    }
    d.lane = place(sub, d);
    d.sub = true;
  });
  return sub.length;
}
const SUB_LANES = assignLanes();
const KEY_EVENTS = EVENTS.filter((e) => e.k);

function renderRiver(keepYear) {
  const k = ZOOMS[zoomIdx];
  const x = (y) => Math.round((astro(y) - astro(MIN_Y)) * k);
  const W = x(MAX_Y) + 40;
  const AX = 26, TOP = AX + 12, MH = 46, SH = 36, G = 6;
  const subTop = TOP + 2 * (MH + G) + 14;
  const dotTop = subTop + SUB_LANES * (SH + G) + 14;
  const H = dotTop + 3 * 13 + 8;
  const html = [];

  // 刻度
  const step = k >= 1.9 ? 50 : k >= 0.65 ? 100 : 200;
  html.push(`<div class="r-axis" style="width:${W}px">`);
  for (let y = MIN_Y; y <= MAX_Y; y += step) {
    const yr = y === 0 ? 1 : y;
    html.push(`<div class="r-tick" style="left:${x(yr)}px"><span>${yr === 1 ? '公元' : yy(yr)}</span></div>`);
  }
  if (k >= 0.9) {
    for (let y = MIN_Y; y <= MAX_Y; y += step / 2) {
      if ((y - MIN_Y) % step === 0) continue;
      html.push(`<div class="r-tick minor" style="left:${x(y === 0 ? 1 : y)}px"></div>`);
    }
  }
  html.push('</div>');
  for (let y = MIN_Y; y <= MAX_Y; y += step) html.push(`<div class="r-grid" style="left:${x(y === 0 ? 1 : y)}px"></div>`);

  // 朝代色块
  DYNASTIES.forEach((d) => {
    const left = x(d.start), w = Math.max(14, x(d.end) - left);
    const top = d.sub ? subTop + d.lane * (SH + G) : TOP + d.lane * (MH + G);
    const cls = ['r-block', d.sub ? 'sub' : '', w < 30 ? 'tiny' : w < d.name.length * 18 + 8 ? 'narrow' : ''].join(' ');
    html.push(`<a class="${cls}" href="#/d/${d.id}" style="--c:${color(d)};left:${left}px;top:${top}px;width:${w}px"
      data-tip="${esc(d.full)}|${esc(range(d.start, d.end))}　${esc(d.founder)}" aria-label="${esc(d.full)}，${esc(range(d.start, d.end))}"><span>${esc(d.name)}</span></a>`);
  });

  // 重大事件
  const rowsEnd = [-1e9, -1e9, -1e9];
  KEY_EVENTS.forEach((ev) => {
    const px = x(ev.y);
    let row = rowsEnd.findIndex((end) => px - end >= 12);
    if (row < 0) row = rowsEnd.indexOf(Math.min(...rowsEnd));
    rowsEnd[row] = px;
    html.push(`<a class="r-dot" href="#/search?y=${ev.y}" style="left:${px}px;top:${dotTop + row * 13}px"
      data-tip="${esc(fmtYear(ev.y))} · ${esc(ev.d.name)}|${esc(ev.t)}" aria-label="${esc(fmtYear(ev.y))}：${esc(ev.t)}"></a>`);
  });

  riverTrack.style.width = `${W}px`;
  riverTrack.style.setProperty('--rh', `${H}px`);
  riverTrack.innerHTML = html.join('');

  if (keepYear != null) {
    riverScroll.scrollLeft = x(keepYear) - riverScroll.clientWidth / 2;
  }
  $('#zoomOut').disabled = zoomIdx === 0;
  $('#zoomIn').disabled = zoomIdx === ZOOMS.length - 1;
}
function centerYear() {
  const k = ZOOMS[zoomIdx];
  const a = (riverScroll.scrollLeft + riverScroll.clientWidth / 2) / k + astro(MIN_Y);
  const y = Math.round(a);
  return y <= 0 ? y - 1 : y;
}
$('#zoomIn').addEventListener('click', () => { const c = centerYear(); zoomIdx = clamp(zoomIdx + 1, 0, ZOOMS.length - 1); renderRiver(c); });
$('#zoomOut').addEventListener('click', () => { const c = centerYear(); zoomIdx = clamp(zoomIdx - 1, 0, ZOOMS.length - 1); renderRiver(c); });

// 提示框（仅鼠标）
riverTrack.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const el = e.target.closest('[data-tip]');
  if (!el) return;
  const [a, b] = el.dataset.tip.split('|');
  tip.innerHTML = `<b>${a}</b>${b}`;
  tip.classList.add('show');
});
riverTrack.addEventListener('pointermove', (e) => {
  if (!tip.classList.contains('show')) return;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = `${clamp(e.clientX + 14, 8, innerWidth - w - 8)}px`;
  tip.style.top = `${e.clientY + 18 + h > innerHeight ? e.clientY - h - 12 : e.clientY + 18}px`;
});
riverTrack.addEventListener('pointerout', (e) => {
  if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('[data-tip]')) tip.classList.remove('show');
});

// 鼠标拖动横向滚动
let drag = null;
riverScroll.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  drag = { x: e.clientX, left: riverScroll.scrollLeft, moved: false };
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 5) { drag.moved = true; riverScroll.classList.add('dragging'); }
  if (drag.moved) riverScroll.scrollLeft = drag.left - dx;
});
addEventListener('pointerup', () => {
  if (!drag) return;
  const moved = drag.moved;
  drag = null;
  riverScroll.classList.remove('dragging');
  if (moved) riverScroll.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true });
});
riverScroll.addEventListener('keydown', (e) => {
  if (e.key === '+' || e.key === '=') $('#zoomIn').click();
  if (e.key === '-') $('#zoomOut').click();
});

/* ---------- 首页：朝代卡片 ---------- */
function dynDur(d) {
  return `${approx(d.start) ? '约' : ''}${span(d.start, d.end)} 年`;
}
function renderEras() {
  $('#eraList').innerHTML = ERAS.map((era) => {
    const list = DYNASTIES.filter((d) => d.era === era.id);
    const s = Math.min(...list.map((d) => d.start)), e = Math.max(...list.map((d) => d.end));
    return `<section class="era" style="--c:var(--e-${era.id})">
      <header class="era-head"><h3>${esc(era.name)}</h3><p>${esc(era.desc)}</p><small>${esc(range(s, e))}</small></header>
      <div class="cards">${list.map((d) => `
        <a class="card" href="#/d/${d.id}" style="--c:${color(d)}">
          <span class="card-name${d.name.length > 2 ? ' long' : ''}">${esc(d.name)}</span>
          <span class="card-body">
            <span class="card-years">${esc(range(d.start, d.end))}</span>
            <span class="card-dur">历时 ${dynDur(d)}</span>
            <span class="card-sum">${esc(d.summary)}</span>
            <span class="card-meta">${d.rulerCount ? `<span>君主 <b>${d.rulerCount}</b> 位</span>` : ''}<span>大事 <b>${d.evList.length}</b> 件</span>${d.states ? `<span>列国 <b>${d.states.length}</b></span>` : ''}</span>
          </span>
        </a>`).join('')}
      </div>
    </section>`;
  }).join('');
}

/* ---------- 朝代目录 ---------- */
const drawer = $('#drawer');
$('#drawerList').innerHTML = ERAS.map((era) => `
  <p class="dr-era" style="--c:var(--e-${era.id})">${esc(era.name)}</p>
  ${DYNASTIES.filter((d) => d.era === era.id).map((d) => `
    <a class="dr-item" href="#/d/${d.id}" data-id="${d.id}"><b>${esc(d.name)}</b><small>${esc(range(d.start, d.end))}</small></a>`).join('')}
`).join('');
const openDrawer = () => {
  const cur = route().id;
  $$('.dr-item', drawer).forEach((a) => a.classList.toggle('active', a.dataset.id === cur));
  drawer.showModal();
  const act = $('.dr-item.active', drawer);
  if (act) act.scrollIntoView({ block: 'center' });
};
$('#dynBtn').addEventListener('click', openDrawer);
$('#tabDyn').addEventListener('click', openDrawer);
$('#drawerClose').addEventListener('click', () => drawer.close());
drawer.addEventListener('click', (e) => {
  if (e.target === drawer || e.target.closest('.dr-item')) drawer.close();
});

/* ---------- 朝代详情 ---------- */
function rulerRow(r, idx, p, hlYear) {
  const known = r.s != null && r.e != null;
  const dur = known ? span(r.s, r.e) : null;
  const ps = astro(p.start ?? r.d.start), pe = astro(p.end ?? r.d.end), total = Math.max(1, pe - ps);
  const bar = known
    ? `<span class="ruler-bar" aria-hidden="true"><i style="left:${clamp((astro(r.s) - ps) / total * 100, 0, 100)}%;width:${Math.max(0.6, clamp(dur, 0.6, total) / total * 100)}%"></i></span>`
    : '';
  const hl = hlYear != null && known && r.s <= hlYear && hlYear <= r.e;
  return `<li class="ruler${hl ? ' hl' : ''}">
    <span class="ruler-no">${cnNum(idx + 1)}</span>
    <span class="ruler-name">${esc(rulerLabel(r))}${rulerSub(r) ? `<small>${esc(rulerSub(r))}</small>` : ''}</span>
    <span class="ruler-era">${r.nh ? `<span class="nh">${r.t ? '年号　' : '名号　'}${esc(r.nh)}</span>` : ''}${r.note ? `<span class="nt">${esc(r.note)}</span>` : ''}</span>
    <span class="ruler-yr">${esc(range(r.s, r.e))}${dur != null ? `<small>${dur === 0 ? '不足一年' : `在位约 ${dur} 年`}</small>` : ''}</span>
    ${bar}
  </li>`;
}
function tlItem(ev, showDyn) {
  return `<li class="tl${ev.k ? ' key' : ''}">
    <time>${esc(fmtY(ev.y))}</time>
    <div class="tl-body"><span class="tag" data-c="${ev.c}" title="${esc(CATS[ev.c])}">${ev.c}</span><p>${showDyn ? `<b>${esc(ev.d.name)}</b>　` : ''}${esc(ev.t)}</p></div>
  </li>`;
}
function renderDyn(id, hlYear) {
  const d = DYN[id];
  if (!d) return false;
  const era = ERA[d.era];
  const prev = DYNASTIES[d.index - 1], next = DYNASTIES[d.index + 1];
  const multi = d.parts.length > 1;
  const el = $('#dynArticle');
  el.style.setProperty('--c', color(d));
  el.innerHTML = `
    <p class="crumb"><a href="#/">长河</a><span>/</span><span>${esc(era.name)}</span><span>/</span><span>${esc(d.name)}</span></p>
    <header class="dyn-head">
      <div class="dyn-title"><h1 class="${d.name.length > 2 ? 'long' : ''}">${esc(d.name)}</h1><span class="seal">${esc(era.name.slice(0, 2))}</span></div>
      <div>
        <p class="dyn-full">${esc(d.full)}</p>
        <p class="dyn-years">${esc(range(d.start, d.end))}<small>历时 ${dynDur(d)}</small></p>
        ${d.periods ? `<div class="periods">${d.periods.map(([n, s, e]) => `<span>${esc(n)}　${esc(range(s, e))}</span>`).join('')}</div>` : ''}
        <dl class="facts">
          <dt>都城</dt><dd>${esc(d.capital)}</dd>
          <dt>开国</dt><dd>${esc(d.founder)}</dd>
          <dt>君主</dt><dd>${d.rulerCount ? `${d.rulerCount} 位${multi ? `（${d.parts.map((p) => esc(p.name)).join('、')}）` : ''}` : `${d.states ? d.states.length + ' 国并立，君主见各国' : '—'}`}</dd>
        </dl>
        <p class="dyn-sum">${esc(d.summary)}</p>
      </div>
    </header>

    ${d.rulerCount ? `<section class="block" aria-labelledby="bRulers">
      <div class="block-head"><h2 id="bRulers">帝王世系</h2><p>${d.id === 'shang' ? '商代诸王在位年数多不可考，仅列断代工程推定的年代' : '底部细线为该君主在位时段在本朝中的位置'}</p></div>
      ${d.parts.map((p) => `
        ${multi ? `<h3 class="part-title">${esc(p.name)}<small>${esc(range(p.start, p.end))}</small></h3>` : ''}
        <ol class="rulers">${p.list.map((r, i) => rulerRow(r, i, p, hlYear)).join('')}</ol>`).join('')}
    </section>` : ''}

    ${d.states ? `
    <section class="block" aria-labelledby="bStates">
      <div class="block-head"><h2 id="bStates">列国</h2><p>${d.id === 'dongzhou' ? '春秋战国主要诸侯国' : '同时期并立的主要政权'}</p></div>
      <div class="table-scroll"><table class="states">
        <thead><tr><th>国名</th><th>立国</th><th>起止</th><th>都城</th></tr></thead>
        <tbody>${d.states.map((s) => `<tr><td>${esc(s.n)}</td><td>${esc(s.a)}</td><td class="y">${esc(typeof s.s === 'number' ? range(s.s, s.e) : `${s.s}—${fmtY(s.e)}`)}</td><td>${esc(s.c)}</td></tr>`).join('')}</tbody>
      </table></div>
    </section>` : ''}

    <section class="block" aria-labelledby="bEvents">
      <div class="block-head"><h2 id="bEvents">大事记</h2><p>${d.evList.length} 件　· 实心朱点为重大事件</p></div>
      <ol class="timeline">${d.evList.map((ev) => tlItem(ev)).join('')}</ol>
    </section>

    <section class="block" aria-labelledby="bPeople">
      <div class="block-head"><h2 id="bPeople">人物</h2><p>点击可检索相关记载</p></div>
      <ul class="people">${d.people.map((n) => `<li><a href="#/search?q=${encodeURIComponent(n.replace(/（.*?）/g, ''))}">${esc(n)}</a></li>`).join('')}</ul>
    </section>

    <section class="block" aria-labelledby="bFall">
      <div class="block-head"><h2 id="bFall">兴亡</h2></div>
      <p class="fall">${esc(d.fall)}</p>
    </section>

    <nav class="pager" aria-label="上下朝代">
      ${prev ? `<a class="prev" href="#/d/${prev.id}"><small>← 上一卷</small><b>${esc(prev.name)}</b></a>` : ''}
      ${next ? `<a class="next" href="#/d/${next.id}"><small>下一卷 →</small><b>${esc(next.name)}</b></a>` : ''}
    </nav>`;
  document.title = `${d.name} · 华夏编年`;
  return true;
}

/* ---------- 大事年表 ---------- */
const evState = { c: '', key: false };
const catChips = $('#catChips');
function renderCatChips() {
  const counts = {};
  EVENTS.forEach((e) => { if (!evState.key || e.k) counts[e.c] = (counts[e.c] || 0) + 1; });
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  catChips.innerHTML = [['', '全部', total], ...Object.entries(CATS).map(([k, v]) => [k, v, counts[k] || 0])]
    .map(([k, v, n]) => `<button class="chip" type="button" data-c="${k}" aria-pressed="${evState.c === k}">${v}<sup>${n}</sup></button>`).join('');
}
function renderAnnals() {
  renderCatChips();
  const list = EVENTS.filter((e) => (!evState.c || e.c === evState.c) && (!evState.key || e.k));
  $('#evCount').textContent = `共 ${list.length} 件`;
  if (!list.length) { $('#annals').innerHTML = '<p class="empty">没有符合条件的事件</p>'; return; }
  $('#annals').innerHTML = DYNASTIES.map((d) => {
    const evs = list.filter((e) => e.d === d);
    if (!evs.length) return '';
    return `<section class="annal-group" style="--c:${color(d)}">
      <header class="annal-head"><a href="#/d/${d.id}">${esc(d.name)}</a><small>${esc(range(d.start, d.end))}</small></header>
      <ol class="timeline">${evs.map((e) => tlItem(e)).join('')}</ol>
    </section>`;
  }).join('');
}
catChips.addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  evState.c = b.dataset.c;
  history.replaceState(null, '', evState.c ? `#/events?c=${encodeURIComponent(evState.c)}` : '#/events');
  renderAnnals();
});
$('#keyOnly').addEventListener('change', (e) => { evState.key = e.target.checked; renderAnnals(); });

/* ---------- 查询：年份 ---------- */
const yearForm = $('#yearForm'), yearInput = $('#yearInput'), yearRange = $('#yearRange');
let yearEra = 'ad';
const setEra = (era) => {
  yearEra = era;
  $$('.seg button', yearForm).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.era === era)));
  yearInput.max = era === 'bc' ? String(-MIN_Y) : String(MAX_Y);
};
setEra('ad');
$$('.seg button', yearForm).forEach((b) => b.addEventListener('click', () => { setEra(b.dataset.era); if (yearInput.value) yearForm.requestSubmit(); }));

function readYear() {
  const n = parseInt(yearInput.value, 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  const y = yearEra === 'bc' ? -n : n;
  return y < MIN_Y || y > MAX_Y ? NaN : y;
}
function showYear(y, push = true) {
  const out = $('#yearResult');
  if (y == null) { out.innerHTML = ''; return; }
  if (Number.isNaN(y)) {
    out.innerHTML = `<p class="empty">本编收录范围为公元前 ${-MIN_Y} 年至公元 ${MAX_Y} 年</p>`;
    return;
  }
  setEra(y < 0 ? 'bc' : 'ad');
  yearInput.value = String(Math.abs(y));
  yearRange.value = String(y < 0 ? y + 1 : y);
  if (push) history.replaceState(null, '', `#/search?y=${y}`);

  const rulers = RULERS.filter((r) => r.s != null && r.e != null && r.s <= y && y <= r.e);
  const dyns = DYNASTIES.filter((d) => d.start <= y && y <= d.end);
  const evs = EVENTS.filter((e) => e.y === y);
  const cards = [];
  const seen = new Set();
  rulers.forEach((r) => {
    seen.add(r.d.id);
    const nth = span(r.s, y) + 1;
    cards.push(`<a class="yr-card" href="#/d/${r.d.id}?y=${y}" style="--c:${color(r.d)}">
      <small>${esc(partName(r))}</small>
      <b>${esc(rulerLabel(r))}${rulerSub(r) ? ` · ${esc(rulerSub(r))}` : ''}</b>
      <span>在位第 ${nth} 年（${esc(range(r.s, r.e))}）${r.nh ? `<br>年号：${esc(r.nh)}` : ''}</span>
    </a>`);
  });
  dyns.filter((d) => !seen.has(d.id)).forEach((d) => {
    cards.push(`<a class="yr-card" href="#/d/${d.id}?y=${y}" style="--c:${color(d)}">
      <small>${esc(ERA[d.era].name)}</small><b>${esc(d.name)}</b><span>${esc(range(d.start, d.end))}${d.id === 'shang' ? '<br>在位君主年代不可确考' : ''}</span>
    </a>`);
  });

  let near = '';
  if (!evs.length) {
    const before = EVENTS.filter((e) => e.y < y).slice(-3);
    const after = EVENTS.filter((e) => e.y > y).slice(0, 3);
    if (before.length || after.length) {
      near = `<h4 class="yr-sub">前后大事</h4><ol class="timeline">${[...before, ...after].map((e) => tlItem(e, true)).join('')}</ol>`;
    }
  }
  out.innerHTML = `
    <div class="yr-head"><h3>${esc(fmtYear(y))}</h3><span class="seal">${ganzhi(y)}</span>
      <p>${y < SURE_Y ? '共和元年以前，年代为约数' : `距今 ${span(y, nowY)} 年`}</p></div>
    ${cards.length ? `<div class="yr-grid">${cards.join('')}</div>` : '<p class="empty">这一年不在所收朝代的范围内</p>'}
    ${evs.length ? `<h4 class="yr-sub">当年大事</h4><ol class="timeline">${evs.map((e) => tlItem(e, true)).join('')}</ol>` : near}`;
}
yearForm.addEventListener('submit', (e) => { e.preventDefault(); showYear(readYear()); });
yearRange.addEventListener('input', () => {
  const a = parseInt(yearRange.value, 10);
  showYear(a <= 0 ? a - 1 : a);
});

/* ---------- 查询：关键词 ---------- */
const qInput = $('#q');
const hlText = (s, re) => esc(s).replace(re, (m) => `<mark>${m}</mark>`);
function search(q, push = true) {
  const out = $('#results');
  q = q.trim();
  if (push) history.replaceState(null, '', q ? `#/search?q=${encodeURIComponent(q)}` : '#/search');
  if (!q) { out.innerHTML = ''; return; }
  const re = new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
  const has = (...xs) => xs.some((x) => x && String(x).includes(q));
  const groups = [];

  const ds = DYNASTIES.filter((d) => has(d.name, d.full, d.capital, d.founder, d.summary, d.fall));
  if (ds.length) groups.push(['朝代', ds.map((d) => [`#/d/${d.id}`, color(d), d.name, `${hlText(d.full, re)}<small>${esc(range(d.start, d.end))}　${hlText(d.founder, re)}</small>`])]);

  const rs = RULERS.filter((r) => has(r.t, r.n, r.nh, r.note));
  if (rs.length) groups.push(['帝王', rs.map((r) => [`#/d/${r.d.id}${r.s != null ? `?y=${r.s}` : ''}`, color(r.d), partName(r),
    `${hlText(rulerLabel(r), re)}${rulerSub(r) ? ' · ' + hlText(rulerSub(r), re) : ''}<small>${esc(range(r.s, r.e))}${r.nh ? '　' + hlText(r.nh, re) : ''}${r.note ? '　' + hlText(r.note, re) : ''}</small>`])]);

  const ps = [];
  DYNASTIES.forEach((d) => d.people.forEach((n) => { if (n.includes(q)) ps.push([`#/d/${d.id}`, color(d), d.name, hlText(n, re)]); }));
  if (ps.length) groups.push(['人物', ps]);

  const ss = [];
  DYNASTIES.forEach((d) => (d.states || []).forEach((s) => {
    if (has(s.n, s.a, s.c)) ss.push([`#/d/${d.id}`, color(d), d.name, `${hlText(s.n, re)}<small>${hlText(s.a, re)}　都 ${hlText(s.c, re)}</small>`]);
  }));
  if (ss.length) groups.push(['列国', ss]);

  const es = EVENTS.filter((e) => e.t.includes(q));
  if (es.length) groups.push(['大事', es.map((e) => [`#/search?y=${e.y}`, color(e.d), fmtY(e.y), `${hlText(e.t, re)}<small>${esc(e.d.name)} · ${esc(CATS[e.c])}</small>`])]);

  const total = groups.reduce((n, g) => n + g[1].length, 0);
  out.innerHTML = total
    ? `<p class="count">“${esc(q)}”共 ${total} 条结果</p>` + groups.map(([title, items]) => `
      <section class="res-group"><h3>${title} · ${items.length}</h3>
        <ul class="res-list">${items.slice(0, 80).map(([href, c, k, v]) => `<li><a href="${href}" style="--c:${c}"><span class="rk">${esc(k)}</span><span class="rv">${v}</span></a></li>`).join('')}</ul>
      </section>`).join('')
    : `<p class="empty">没有找到“${esc(q)}”</p>`;
}
let qTimer = 0;
qInput.addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(() => search(qInput.value), 160); });

/* ---------- 路由 ---------- */
function route() {
  const h = location.hash || '#/';
  const [path, qs] = h.slice(1).split('?');
  const params = new URLSearchParams(qs || '');
  const seg = path.split('/').filter(Boolean);
  if (seg[0] === 'd') return { view: 'dyn', id: seg[1], params };
  if (seg[0] === 'events') return { view: 'events', params };
  if (seg[0] === 'search') return { view: 'search', params };
  return { view: 'home', params };
}
let current = '';
let homeScroll = 0;
let riverBuilt = false;
function render() {
  if (current && location.hash && !location.hash.startsWith('#/')) return;   // 页内锚点
  const r = route();
  if (current === 'home') homeScroll = scrollY;
  let view = r.view;
  if (view === 'dyn' && !DYN[r.id]) view = 'home';

  $$('.view').forEach((v) => { v.hidden = v.id !== `view-${view}`; });
  document.body.classList.toggle('at-home', view === 'home');
  const tab = view === 'dyn' ? '' : view;
  $$('[data-tab]').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  $('#tabDyn').classList.toggle('active', view === 'dyn');

  if (view === 'home') {
    document.title = '华夏编年 · 商周至明清';
    if (!riverBuilt) { renderRiver(); renderEras(); riverBuilt = true; }
    requestAnimationFrame(() => scrollTo(0, current === 'home' ? scrollY : homeScroll));
  } else if (view === 'dyn') {
    const y = parseInt(r.params.get('y'), 10);
    renderDyn(r.id, Number.isFinite(y) ? y : null);
    scrollTo(0, 0);
    const hl = $('.ruler.hl');
    if (hl) setTimeout(() => hl.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' }), 120);
  } else if (view === 'events') {
    document.title = '大事年表 · 华夏编年';
    const c = r.params.get('c') || '';
    evState.c = CATS[c] ? c : '';
    renderAnnals();
    if (current !== 'events') scrollTo(0, 0);
  } else if (view === 'search') {
    document.title = '查询 · 华夏编年';
    const y = parseInt(r.params.get('y'), 10), q = r.params.get('q') || '';
    if (Number.isFinite(y) && y !== 0) showYear(clamp(y, MIN_Y, MAX_Y), false);
    qInput.value = q;
    search(q, false);
    if (current !== 'search') scrollTo(0, 0);
  }
  current = view;
}
addEventListener('hashchange', render);
render();

/* ---------- PWA：离线缓存与版本 ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'version') $('#ver').textContent = `版本 ${e.data.version.replace(/^biannian-/, '')}`;
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    toast('已更新到新版本，点此刷新', () => location.reload(), 8000);
  });
  addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      const ask = () => navigator.serviceWorker.controller && navigator.serviceWorker.controller.postMessage({ type: 'version' });
      ask();
      navigator.serviceWorker.addEventListener('controllerchange', ask);
      // 回到前台时检查更新
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
  });
}
