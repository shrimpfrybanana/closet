/* Fills in the color and size charts (marks.js) from what the closet already records: owned, tried, on the wishlist, and
   whether it fit, when a comment clearly says so.
   Each fact is filled in once. S.filled lists the facts already used, so a mark the user takes off stays off, and new
   records and try-ons are still picked up. cell.auto = the marks in a cell that came from here. When the record behind one
   changes (a corrected color, a piece returned), that mark goes too. A mark the user made is never changed or removed. */
'use strict';
const saveFilled = () => putMany('meta', [{ k: 'marks', v: S.charts }, { k: 'marksFilled', v: S.filled }]);
async function loadFilled() { S.filled = (await getOne('meta', 'marksFilled'))?.v || []; }
// From a backup, so marks the user had taken off don't come back on another phone.
async function mergeFilled(list) { if (Array.isArray(list)) { S.filled = [...new Set([...S.filled, ...list])]; await saveFilled(); } }

/* ---------- what a comment says about the fit ----------
   Only clear statements count. Praise and a complaint together ("waist great, too long"), or another size in the comment
   ("better than L"), leave it open. */
const FIT_GOOD = /\b(perfect|great|good|nice) fit\b|\bfits?( is| are)?( \w+)? (perfect|great|good|well|nicely|comfortabl[ey])|\bperfect\b|剛好|刚好|合身/i;
const FIT_BAD = /\b(too|slightly too|bit too) (large|big|small|tight|loose|long|short|wide|narrow)\b|\b(doesn['’]?t|didn['’]?t|does not|not) fit\b|太(大|小|緊|紧|窄|寬|宽|長|长|短|鬆|松)/i;
const FIT_PRAISE = /\b(perfect|great|good|nice|ok|okay)\b|剛好|刚好|合身/i;
const FIT_UNSURE = /\bnot (a |so |very )?(perfect|great|good)\b|不(太)?(合身|剛好|刚好)/i;
const NOT_TRIED = /\b(not|never|didn['’]?t) (tried|try)\b|沒試|没试|未試/i;
function fitIn(text, size) {
  text = String(text || '');
  if (FIT_UNSURE.test(text) || sizeWords(text).some(w => w !== letterSize(size))) return '';
  const good = FIT_GOOD.test(text), bad = FIT_BAD.test(text);
  return bad ? (FIT_PRAISE.test(text) ? '' : 'nofit') : good ? 'fits' : '';
}

/* ---------- the facts in one record: [{ place, color, size, mark }] ---------- */
function factsOf(it) {
  const out = [], list = s => String(s || '').split(' / ').map(noCount).filter(Boolean);
  const add = (mark, place, color, size) => {
    if (!mark) return;
    const sizes = list(size).map(chartSize), colors = list(color);
    // The chart has a column for each size and a row for each color, also when a record writes them together ("L / XL").
    for (const s of sizes.length ? sizes : ['']) for (const c of colors.length ? colors : [''])
      if (s || c) out.push({ place: s ? place : '', color: c, size: s, mark });
  };
  const mark = { Owned: 'owned', Wishlist: 'buy', Tried: 'tried', Recycled: 'tried', Returned: 'tried' }[it.status];
  const tries = it.tries || [], place = placeOf(it);
  if (mark && !(mark === 'tried' && NOT_TRIED.test(it.comment || ''))) {
    // Several sizes and colors that nobody has paired up are marked on their own, not as combinations.
    const several = !hasPieces(it) && (it.status === 'Owned' ? isGuess(it) : list(it.size).length > 1 || list(it.color).length > 1);
    const spots = several && !oneSizeTwoSystems(countedParts(it.size)) ? [...list(it.color).map(c => [c, '']), ...list(it.size).map(s => ['', s])]
      : piecesOf(it).map(p => [p.color, p.size]);
    const sizes = uniq(spots.map(([, s]) => chartSize(s)).filter(Boolean));
    // The record's own comment is about the pieces, so it only says something about the fit when they are all one size.
    const fit = sizes.length === 1 ? fitIn(it.comment, sizes[0]) : '';
    for (const [c, s] of spots) { add(mark, place, c, s); if (s) add(fit, place, c, s); }
  }
  for (const x of tries) {
    const at = tryPlace(it, x);
    // An unsorted try-on mixes sizes. Its comments still name them.
    const parts = isMixed(x) ? suggestParts(x).filter(g => g.size) : [{ size: x.size, color: x.color, note: [x.note, ...notesOn(it, x).map(n => n.text)].filter(Boolean).join('\n') }];
    for (const g of parts) {
      if (NOT_TRIED.test(g.note)) continue;
      // Two sizes with two colors: which goes with which isn't known.
      if (list(g.size).length > 1 && list(g.color).length > 1) { add('tried', at, g.color, ''); add('tried', at, '', g.size); continue; }
      add('tried', at, g.color, g.size); if (list(g.size).length === 1) add(fitIn(g.note, g.size), at, g.color, g.size);
    }
  }
  return out;
}
const factKey = (id, f) => JSON.stringify([id, f.place, f.color.toLowerCase(), f.size.toLowerCase(), f.mark]);

/* ---------- filling in ---------- */
// Brings the charts up to date in S.charts and saves them if anything changed. Quick when nothing did.
function fillMarks() {
  const facts = new Map(), seen = new Set(S.filled);
  for (const it of S.items) for (const f of factsOf(it)) facts.set(factKey(it.id, f), { ...f, it });
  const gone = S.filled.filter(k => !facts.has(k)), fresh = [...facts].filter(([k]) => !seen.has(k));
  if (!gone.length && !fresh.length) return;
  const ids = groupIds(), keysOf = new Map(), chartOf = new Map();
  for (const x of S.items) { const g = ids.get(x.id); if (!keysOf.has(g)) keysOf.set(g, new Set()); ['id:' + x.id, ...productKeys(x)].forEach(k => keysOf.get(g).add(k)); }
  // The product's one chart, made when needed.
  const chartFor = it => {
    const g = ids.get(it.id); if (chartOf.has(g)) return chartOf.get(g);
    const keys = [...keysOf.get(g)], old = chartsWith(keys), chart = joinCharts(old);
    chart.keys = [...new Set([...chart.keys, ...keys])];
    S.charts = [...S.charts.filter(c => !old.includes(c)), chart]; chartOf.set(g, chart);
    return chart;
  };
  const cellOf = (chart, f) => chart.cells.find(c => sameCell(c, f));
  const drop = (cell, mark) => { cell.marks = cell.marks.filter(m => m !== mark); cell.auto = cell.auto.filter(m => m !== mark); };
  // What the closet now says about each cell, to see if a mark still has a reason and where two facts disagree.
  const backing = new Map(), spot = (it, f) => JSON.stringify([ids.get(it.id), f.place, f.color.toLowerCase(), f.size.toLowerCase()]);
  for (const f of facts.values()) { const s = spot(f.it, f); if (!backing.has(s)) backing.set(s, new Set()); backing.get(s).add(f.mark); }
  const unsure = f => ['fits', 'nofit'].includes(f.mark) && backing.get(spot(f.it, f)).has(f.mark === 'fits' ? 'nofit' : 'fits');
  for (const k of gone) {
    const [id, place, color, size, mark] = JSON.parse(k), it = S.byId.get(id), f = { place, color, size };
    const chart = it ? chartFor(it) : chartsWith(['id:' + id])[0], cell = chart && cellOf(chart, f);
    if (cell?.auto?.includes(mark) && !(it && backing.get(spot(it, f))?.has(mark))) drop(cell, mark);
  }
  for (const [, f] of fresh) {
    if (unsure(f)) continue;
    const chart = chartFor(f.it); let cell = cellOf(chart, f);
    if (!cell) chart.cells.push(cell = { place: f.place, color: f.color, size: f.size, marks: [] });
    if (cell.marks.includes(f.mark) || cell.marks.some(m => (MARK_CLASH[f.mark] || []).includes(m))) continue;
    cell.marks.push(f.mark); cell.auto = [...(cell.auto || []), f.mark];
  }
  S.charts.forEach(c => { c.cells = c.cells.filter(x => x.marks.length); });
  S.charts = S.charts.filter(c => c.cells.length || c.colors.length || c.sizes.length);
  S.filled = [...facts.keys()];
  saveFilled().catch(console.error);
}
