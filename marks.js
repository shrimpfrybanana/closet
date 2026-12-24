/* A chart on each product page for marking its colors and sizes: owned, tried, doesn't fit and so on.
   It is kept apart from the closet: a mark never adds an item, logs a try-on or changes a status or a count.
   Charts live in IndexedDB (meta "marks") and in backups. Each one:
   { keys: [what identifies the product], colors: [added], sizes: [added], updated,
     cells: [{ place, color, size, marks: [MARKS key], auto: [the marks filled in from the closet, see fillmarks.js] }] }
   A cell without a color is that size in any color. A cell without a size is that color in any size, and has no place,
   because only sizes differ between Taiwan and the US. */
'use strict';
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const MARKS = {
  want: ['Want to try', icon('<circle cx="12" cy="12" r="8" stroke-dasharray="3.2 3.1"/>')],
  tried: ['Tried', icon('<circle cx="12" cy="12" r="7" fill="currentColor"/>')],
  fits: ['Fits', icon('<path d="M5 12.5l4.5 4.5L19 7.5"/>')],
  nofit: ["Doesn't fit", icon('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>')],
  buy: ['Want to buy', icon('<path d="M12 19.5S4 14.8 4 9.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 8 1.7c0 5.5-8 10.2-8 10.2z"/>')],
  owned: ['Owned', icon('<path d="M12 6a2 2 0 1 1 2 2c-1 0-2 .7-2 1.6V10l8.6 6.2c.8.6.4 1.8-.6 1.8H4c-1 0-1.4-1.2-.6-1.8L12 10"/>')],
};
// Marks that can't both be true. Picking one takes the others off.
const MARK_CLASH = { want: ['tried', 'fits', 'nofit'], tried: ['want'], fits: ['want', 'nofit'], nofit: ['want', 'fits'] };

/* ---------- storage ---------- */
const saveCharts = () => putOne('meta', { k: 'marks', v: S.charts });
async function loadCharts() { S.charts = (await getOne('meta', 'marks'))?.v || []; }
const sameText = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
const sameCell = (a, b) => a.place === b.place && sameText(a.color, b.color) && sameText(a.size, b.size);
// Several charts as one. Where two disagree about a cell, the one changed last wins.
function joinCharts(list) {
  const out = { keys: [], colors: [], sizes: [], cells: [], updated: '' };
  for (const c of [...list].sort((a, b) => (b.updated || '').localeCompare(a.updated || ''))) {
    out.keys = [...new Set([...out.keys, ...c.keys])];
    out.colors = uniq([...out.colors, ...(c.colors || [])]); out.sizes = uniq([...out.sizes, ...(c.sizes || [])]);
    out.cells.push(...(c.cells || []).filter(x => !out.cells.some(y => sameCell(x, y))).map(x => ({ ...x, marks: [...x.marks], ...(x.auto ? { auto: [...x.auto] } : {}) })));
    out.updated ||= c.updated || '';
  }
  return out;
}
// Every record of the product shares one chart. The record's own id is a key too, so a chart survives a change of name or number.
function chartKeys(it) {
  const ids = groupIds(), g = ids.get(it.id);
  return [...new Set(S.items.filter(x => ids.get(x.id) === g).flatMap(x => ['id:' + x.id, ...productKeys(x)]))];
}
const chartsWith = keys => S.charts.filter(c => c.keys.some(k => keys.includes(k)));
async function saveChart(it, chart) {
  const keys = chartKeys(it), old = chartsWith(keys);
  // Old numbers and names are dropped, in case one was a mistake that has been corrected.
  chart.keys = [...new Set([...keys, ...chart.keys.filter(k => k.startsWith('id:'))])];
  chart.updated = new Date().toISOString();
  S.charts = S.charts.filter(c => !old.includes(c));
  if (chart.cells.length || chart.colors.length || chart.sizes.length) S.charts.push(chart);
  await saveCharts();
}
async function mergeCharts(list) {
  const add = (Array.isArray(list) ? list : []).filter(c => Array.isArray(c?.keys) && Array.isArray(c.cells));
  for (const c of add) {
    const old = chartsWith(c.keys);
    S.charts = [...S.charts.filter(x => !old.includes(x)), joinCharts([...old, c])];
  }
  if (add.length) await saveCharts();
}

/* ---------- which colors and sizes to show ---------- */
const noCount = s => String(s || '').replace(/\s*[*×]\s*\d+\s*$/, '').trim(); // "XL *2" → XL
const chartSize = s => letterSize(s) || noCount(s);
// What the records mention is listed to save typing.
function chartColors(recs, chart) {
  return uniq([...recs.flatMap(x => [x.color, ...(x.tries || []).map(y => y.color)]).flatMap(c => String(c || '').split(' / ')).map(noCount), ...chart.colors]);
}
const recordedSizes = recs => uniq(recs.flatMap(x => [x.size, ...(x.tries || []).map(y => y.size)]).flatMap(s => String(s || '').split(' / ')).map(chartSize));
function chartSizes(recs, chart) {
  const known = recordedSizes(recs), letters = known.length ? known.some(letterSize) : recs[0]?.cat !== 'Others';
  const at = s => { const i = SIZE_RUN.indexOf(s); return i < 0 ? 99 : i; };
  return uniq([...(letters ? SIZES : []), ...known, ...chart.sizes]).sort((a, b) => at(a) - at(b) || a.localeCompare(b, 'en', { numeric: true }));
}

/* ---------- the chart on a page ---------- */
function bindChart(box, it, place = placeOf(it)) {
  fillMarks();
  const shown = groupOf(it), recs = shown.includes(it) ? shown : [it, ...shown];
  const chart = joinCharts(chartsWith(chartKeys(it)));
  let sel = null, adding = '';
  const state = () => JSON.stringify([chart.colors, chart.sizes, chart.cells.map(c => JSON.stringify([c.place, c.color, c.size, [...c.marks].sort()])).sort()]);
  let saved = state();
  const changed = () => state() === saved ? unstage('chart') : stage('chart', { text: t('Color and size marks'), undo: () => bindChart(box, it, place),
    apply: async () => { await saveChart(it, structuredClone(chart)); saved = state(); toast(t('Marks saved')); } });
  const cellAt = (color, size) => ({ place: size ? place : '', color, size });
  const marksAt = (color, size) => chart.cells.find(x => sameCell(x, cellAt(color, size)))?.marks || [];
  const nameOf = (color, size) => [color || t('Any color'), size || t('any size')].join(', ');
  const inOrder = marks => Object.keys(MARKS).filter(k => marks.includes(k));
  const icons = marks => inOrder(marks).map(k => `<i class="mk ${k}">${MARKS[k][1]}</i>`).join('');
  const cellHTML = (color, size, text = '') => {
    const marks = marksAt(color, size), on = !!sel && sel.color === color && sel.size === size;
    const label = [nameOf(color, size), inOrder(marks).map(k => t(MARKS[k][0])).join(', ')].filter(Boolean).join(': ');
    return `<button type="button" class="cell${text ? ' head' : ''}${marks.length ? ' has' : ''}" data-color="${esc(color)}" data-size="${esc(size)}" aria-pressed="${on}" aria-label="${esc(label)}">${text ? `<span>${esc(text)}</span>` : ''}${marks.length ? `<span class="mks">${icons(marks)}</span>` : ''}</button>`;
  };

  function draw(focus) {
    const colors = chartColors(recs, chart), sizes = chartSizes(recs, chart), left = $('.chartwrap', box)?.scrollLeft || 0;
    const used = Object.keys(MARKS).filter(k => chart.cells.some(c => (!c.place || c.place === place) && c.marks.includes(k)));
    const other = chart.cells.filter(c => c.place === otherPlace(place)).length;
    box.innerHTML = `<h3>${t('Colors and sizes')}</h3>
      <p class="muted small-text charthint">${t('Filled in from your closet, try-ons and comments. Tap a square, a color or a size to change its marks. Marks are only notes and never change your closet.')}</p>
      <div class="seg" role="group" aria-label="${t('Sizes from')}">${Object.keys(PLACES).map(p => `<button type="button" data-place="${p}" class="${p === place ? 'on' : ''}" aria-pressed="${p === place}">${t(`${PLACES[p]} sizes`)}${p !== place && other ? ` (${other})` : ''}</button>`).join('')}</div>
      ${colors.length || sizes.length ? `<div class="chartwrap"><table class="chart"><tr><td></td>${sizes.map(s => `<th scope="col">${cellHTML('', s, s)}</th>`).join('')}</tr>
        ${colors.map(c => `<tr><th scope="row">${cellHTML(c, '', c)}</th>${sizes.map(s => `<td>${cellHTML(c, s)}</td>`).join('')}</tr>`).join('')}</table></div>` : ''}
      ${sel ? panelHTML() : used.length ? `<div class="legend small-text">${used.map(k => `<span><i class="mk ${k}">${MARKS[k][1]}</i>${t(MARKS[k][0])}</span>`).join('')}</div>` : ''}
      ${adding ? `<form class="f" id="chAdd"><label for="chIn">${t(adding === 'color' ? 'Color to add' : 'Size to add')}</label><div class="matchrow"><input id="chIn" autocomplete="off" enterkeyhint="done"><button class="btn">${t('Add')}</button></div></form>`
        : `<div class="picks"><button type="button" class="chip" data-add="color">${t('Add color')}</button><button type="button" class="chip" data-add="size">${t('Add size')}</button></div>`}`;
    if ($('.chartwrap', box)) $('.chartwrap', box).scrollLeft = left;
    if (focus) $(focus, box)?.focus({ preventScroll: true });
    if ($('#chAdd', box)) $('#chAdd', box).onsubmit = e => { e.preventDefault(); add($('#chIn', box).value); };
  }
  function panelHTML() {
    const { color, size } = sel, marks = marksAt(color, size);
    const own = color && !size ? chart.colors.some(c => sameText(c, color)) && !chartColors(recs, { colors: [] }).some(c => sameText(c, color))
      : size && !color && !chartSizes(recs, { sizes: [] }).includes(size);
    return `<div class="summary markbox"><div class="t">${esc(nameOf(color, size))} <span class="muted small-text">${esc(size ? matchFor(it, size, place, uiLang()) : '')}</span></div>
      <div class="picks">${Object.entries(MARKS).map(([k, [name, svg]]) => `<button type="button" class="chip ${marks.includes(k) ? 'on' : ''}" data-mark="${k}" aria-pressed="${marks.includes(k)}">${svg}<span>${t(name)}</span></button>`).join('')}</div>
      ${own ? `<button type="button" class="textbtn danger" data-drop>${t(color ? 'Remove this color' : 'Remove this size')}</button>` : ''}</div>`;
  }
  function toggle(k) {
    const at = cellAt(sel.color, sel.size), had = marksAt(sel.color, sel.size);
    const marks = had.includes(k) ? had.filter(x => x !== k) : [...had.filter(x => !(MARK_CLASH[k] || []).includes(x)), k];
    const auto = (chart.cells.find(x => sameCell(x, at))?.auto || []).filter(x => x !== k && marks.includes(x));
    chart.cells = chart.cells.filter(x => !sameCell(x, at));
    if (marks.length) chart.cells.push({ ...at, marks, ...(auto.length ? { auto } : {}) });
    draw(`[data-mark=${k}]`); changed();
  }
  function add(text) {
    const isColor = adding === 'color', v = isColor ? text.trim() : chartSize(text); if (!v) return;
    const have = (isColor ? chartColors : chartSizes)(recs, chart).find(x => sameText(x, v));
    if (!have) (isColor ? chart.colors : chart.sizes).push(v);
    sel = { color: isColor ? have || v : '', size: isColor ? '' : have || v }; adding = '';
    draw('.cell[aria-pressed=true]'); if (!have) changed();
  }
  function drop() {
    const k = sel.color ? 'color' : 'size', v = sel[k], list = k + 's';
    if (chart.cells.some(c => sameText(c[k], v)) && !confirm(t('Remove {name} and its marks?', { name: v }))) return;
    chart.cells = chart.cells.filter(c => !sameText(c[k], v)); chart[list] = chart[list].filter(x => !sameText(x, v));
    sel = null; draw(); changed();
  }
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b || Pending.busy) return;
    const d = b.dataset;
    if (b.classList.contains('cell')) { sel = sel && sel.color === d.color && sel.size === d.size ? null : { color: d.color, size: d.size }; adding = ''; draw(`.cell[data-color="${CSS.escape(d.color)}"][data-size="${CSS.escape(d.size)}"]`); }
    else if (d.place) { place = d.place; draw(`[data-place=${place}]`); }
    else if (d.mark) toggle(d.mark);
    else if (d.add) { adding = d.add; sel = null; draw('#chIn'); }
    else if ('drop' in d) drop();
  };
  draw();
}
