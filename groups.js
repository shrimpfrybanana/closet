/* Records of the same product shown together: other sizes or colors, bought and tried.
   Only the display is grouped. Every record stays its own item, so nothing is merged or lost. */
'use strict';
Object.assign(ZH, {
  'Same product': '同一商品', '{n} records': '{n} 筆紀錄', 'No color noted': '沒有記錄顏色',
});

// Names the photo import gave to things it couldn't identify. Two of these are not the same product.
const STAND_IN_NAME = /^\(untitled\)$|\((no tag photo|red tag|unsorted)\)$/i;
const codeKey = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// Everything that says which product a record is. Records that share a key are the same product.
function productKeys(it) {
  const brand = brandKey(it.brand), tags = [...(it.barcodes || []), ...(it.tries || []).map(x => x.barcode)];
  const keys = tags.filter(b => digitsOf(b).length > 9).map(b => 'tag:' + digitsOf(b));
  // Uniqlo numbers have 6 digits, and one product can have several (models.js). Other brands' codes are compared whole.
  const nos = !brand || /uniqlo|優衣庫/.test(brand) ? allNos(it).map(n => 'no:' + n)
    : [it.productNo, ...(it.otherNos || [])].flatMap(splitNos).map(codeKey).filter(c => c.length > 4).map(c => `no:${brand}:${c}`);
  if (nos.length) return [...keys, ...nos];
  // Without a number, the same page or the same brand and name has to do. A name can cover several numbers, so it never overrides one.
  const name = (it.name || '').trim().toLowerCase();
  if (isLink(it.url)) keys.push('url:' + it.url.trim());
  if (brand && name && !STAND_IN_NAME.test(name)) keys.push(`name:${brand}:${name}`);
  return keys;
}
// Item id → id of the group it is in. Links chain: if A matches B and B matches C, all three are together.
function groupIds() {
  const up = new Map(S.items.map(it => [it.id, it.id])), first = new Map();
  const top = id => { while (up.get(id) !== id) id = up.get(id); return id; };
  for (const it of S.items) for (const k of productKeys(it)) {
    if (first.has(k)) up.set(top(it.id), top(first.get(k))); else first.set(k, it.id);
  }
  return new Map(S.items.map(it => [it.id, top(it.id)]));
}
const statusOrder = (a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status);
// The records of one product, owned ones first.
function groupOf(it) {
  const ids = groupIds(), g = ids.get(it.id);
  return S.items.filter(x => ids.get(x.id) === g).sort(statusOrder);
}

// Without repeats, ignoring case ("09 BLACK" and "09 Black" are one color).
function uniq(list) {
  const seen = new Set();
  return list.filter(x => { const k = String(x || '').toLowerCase(); return k && !seen.has(k) && seen.add(k); });
}
const colorsOf = it => uniq([show(it, 'color'), ...(it.tries || []).map(x => valueIn(itemLang(it), 'color', x.color))]);
const sizesOf = it => it.size || triedSizes(it).join(' / ');

// Cards for a filtered and sorted list. A group stands where its first record would, and holds only records in the list.
function cardsHTML(list) {
  const ids = groupIds(), groups = new Map();
  for (const it of list) { const g = ids.get(it.id); if (groups.has(g)) groups.get(g).push(it); else groups.set(g, [it]); }
  return [...groups.values()].map(g => g.length > 1 ? groupCardHTML(g.sort(statusOrder)) : cardHTML(g[0])).join('');
}
function groupCardHTML(g) {
  const lead = g[0], pids = g.map(cardPhoto).filter(Boolean), pid = pids.find(p => !isCovered(p)) || pids[0];
  const statuses = uniq(g.map(x => x.status)), mixed = statuses.length > 1;
  const badge = S.status === 'All' && (mixed || (statuses[0] && statuses[0] !== 'Owned'))
    ? `<span class="badge ${mixed ? '' : esc(statuses[0])}">${esc(statuses.map(s => tIn(itemLang(lead), s)).join(' + '))}</span>` : '';
  const sizes = uniq(g.flatMap(x => x.size ? [x.size] : triedSizes(x)));
  const sub = [...uniq(g.flatMap(colorsOf)), lead.brand].filter(Boolean).map(sizeText).join(', ');
  return `<button class="item" data-group="${esc(g.map(x => x.id).join(' '))}"><span class="ph">${pid ? `<img data-pid="${esc(pid)}" alt="">` : `<span class="nophoto">${HANGER}</span>`}<span class="cardtop">${badge}<span class="stack" role="img" aria-label="${esc(t('{n} records', { n: g.length }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="8" width="12" height="12" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v10"/></svg>${g.length}</span></span>${sticker(sizes.join(' / '))}</span>
    <span class="nm">${esc(show(lead, 'name') || t('Untitled'))}</span><span class="sub">${esc(sub)}</span></button>`;
}
// One record inside its group: what sets it apart comes first, the name only when it differs.
function groupRowHTML(it, lead) {
  const pid = cardPhoto(it), place = placeOf(it), name = show(it, 'name');
  const line = [show(it, 'status'), tIn(itemLang(it), PLACES[place]), matchFor(it, it.size, place), money(it.price, place), it.productNo !== lead.productNo && it.productNo];
  return `<button type="button" class="result" data-id="${esc(it.id)}">${pid ? `<img data-pid="${esc(pid)}" alt="">` : '<span class="noimg"></span>'}
    <span class="rowtext"><b>${esc(colorsOf(it).map(sizeText).join(', ') || t('No color noted'))}</b>${name && name !== show(lead, 'name') ? `<br><span class="small-text">${esc(name)}</span>` : ''}<br><span class="muted small-text">${esc(line.filter(Boolean).join(', '))}</span></span>${sticker(sizesOf(it))}</button>`;
}

// The group an item was opened from, so Back returns to it. Cleared when the sheet closes.
let openGroup = null;
function groupSheet(ids) {
  const g = ids.map(id => S.byId.get(id)).filter(Boolean).sort(statusOrder);
  if (!g.length) return closeSheet();
  openGroup = ids;
  openSheet(t('Same product'), `<div class="itemhead"><h2>${esc(show(g[0], 'name') || t('Untitled'))}</h2></div>
    <p class="muted small-text">${esc([g[0].brand, g[0].productNo, t('{n} records', { n: g.length })].filter(Boolean).join(', '))}</p>
    <div id="gRows">${g.map(it => groupRowHTML(it, g[0])).join('')}</div><button type="button" class="btn ghost wide pieceadd" id="gEdit">${t('Change all of these')}</button><div id="gChart" data-stage></div>`, () => {
    $('#gEdit').onclick = () => bulkSheet(g.map(it => it.id), () => groupSheet(ids));
    bindChart($('#gChart'), g[0]);
    $$('#gRows .result').forEach(r => r.onclick = () => showItem(r.dataset.id));
  });
}
