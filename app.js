/* Closet — offline wardrobe app. All data lives in this device's IndexedDB. */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => localStamp(new Date().toISOString()).slice(0, 10);
const STATUSES = ['Owned', 'Tried', 'Wishlist', 'Recycled', 'Returned'];
const CATS = ['Tops', 'Bottoms', 'Others'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const FITS = ['Fits well', 'Too small', 'Too big', 'Too short', 'Too long'];

/* ---------- IndexedDB ---------- */
let db;
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('closet', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('items', { keyPath: 'id' });
      d.createObjectStore('photos', { keyPath: 'id' });
      d.createObjectStore('meta', { keyPath: 'k' });
    };
    r.onsuccess = () => { db = r.result; res(db); };
    r.onerror = () => rej(r.error);
  });
}
const tx = (store, mode = 'readonly') => db.transaction(store, mode).objectStore(store);
const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const getAll = s => reqP(tx(s).getAll());
const getOne = (s, k) => reqP(tx(s).get(k));
const putOne = (s, v) => reqP(tx(s, 'readwrite').put(v));
const delOne = (s, k) => reqP(tx(s, 'readwrite').delete(k));
function putMany(store, arr) {
  return new Promise((res, rej) => {
    const t = db.transaction(store, 'readwrite'); const os = t.objectStore(store);
    arr.forEach(v => os.put(v)); t.oncomplete = res; t.onerror = () => rej(t.error);
  });
}

/* ---------- state ---------- */
const S = { items: [], photoMarks: {}, charts: [], filled: [], caps: {}, byId: new Map(), photoMeta: new Map(), labels: [], tab: 'closet', cat: 'All', status: 'All', sort: 'recent', brand: 'All', type: 'All', match: 'All', review: 'All', loc: 'All', q: '', sel: null, showPrivate: false };
const urlCache = new Map();
async function photoURL(id, kind = 'thumb') {
  const key = id + ':' + kind;
  if (urlCache.has(key)) return urlCache.get(key);
  const p = await getOne('photos', id);
  if (!p) return '';
  const u = URL.createObjectURL(p[kind] || p.full);
  urlCache.set(key, u); return u;
}
const io = new IntersectionObserver(es => es.forEach(async e => {
  if (!e.isIntersecting) return; const img = e.target; io.unobserve(img); if (isCovered(img.dataset.pid)) return;
  img.src = await photoURL(img.dataset.pid, img.dataset.kind || 'thumb');
}), { rootMargin: '400px' });
// Photos already loaded once are shown straight away, so returning to a list doesn't flicker.
function lazyImgs(root) {
  coverPhotos(root);
  $$('img[data-pid]:not([src])', root).forEach(i => {
    const u = urlCache.get(i.dataset.pid + ':' + (i.dataset.kind || 'thumb'));
    if (u) i.src = u; else io.observe(i);
  });
}

async function loadAll() {
  S.items = await getAll('items');
  S.byId = new Map(S.items.map(i => [i.id, i]));
  mergeTranslations((await getOne('meta', 'tr'))?.v);
  S.items.forEach(indexItem);
  await loadLabels(); await loadModels(); await loadCharts(); await loadFilled(); await loadCaps(); await loadPhotoMarks();
}
function indexItem(it) {
  it.type = cleanType(it); readReturned(it);
  const parts = [it.name, it.brand, it.productNo, it.color, it.size, it.type, it.material, it.comment, it.cat, it.status, it.location, it.gender,
    ...(it.barcodes || []), ...(it.otherNos || []), ...(it.pieces || []).flatMap(p => [p.location, p.note]), ...Object.entries(it.measurements || {}).flat(),
    ...(it.tries || []).flatMap(t => [t.size, t.color, t.note, t.barcode, t.date]),
    ...(it.notes || []).map(n => n.text), ...(it.photoCaptions || []), ...searchWords(it)];
  it._s = parts.filter(Boolean).join(' ').toLowerCase();
  it._p = looksPrivate(it); privatePids = null;
  it._t = it.updated || it.created || it.date || '';
}
const saveTranslations = () => putOne('meta', { k: 'tr', v: Lang.tr });
// Without the fields that are only worked out for searching and sorting.
function storedItem(it) { const { _s, _t, _p, ...clean } = it; return clean; }
async function saveItem(it) {
  keepReturned(it);
  it.updated = new Date().toISOString();
  await putOne('items', storedItem(it));
  indexItem(it);
  if (!S.byId.has(it.id)) S.items.push(it);
  S.byId.set(it.id, it);
}

/* ---------- photos ---------- */
async function compress(file, max = 1280) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  const src = bmp || await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = URL.createObjectURL(file); });
  const mk = (max, q) => {
    const sc = Math.min(1, max / Math.max(src.width, src.height));
    const c = document.createElement('canvas'); c.width = Math.round(src.width * sc); c.height = Math.round(src.height * sc);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return new Promise(r => c.toBlob(r, 'image/jpeg', q));
  };
  return { full: await mk(max, .8), thumb: await mk(360, .72) };
}
async function addPhotos(files, caption = '', max) {
  const ids = [];
  for (const f of files) {
    const { full, thumb } = await compress(f, max);
    const id = 'p' + uid();
    await putOne('photos', { id, full, thumb, time: new Date().toISOString(), caption });
    ids.push(id);
  }
  return ids;
}
// iOS only fires `change` reliably on file inputs that are in the page, so attach before clicking.
function pickFiles({ accept = '', multiple = false } = {}) {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.multiple = multiple;
    i.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(i);
    i.addEventListener('change', () => { const f = [...i.files]; i.remove(); res(f); }, { once: true });
    i.click();
  });
}
function pickPhotos(multiple = true) { return pickFiles({ accept: 'image/*', multiple }); }

/* ---------- display helpers ---------- */
const sizeText = s => String(s || '').replace(/\s*\*\s*(\d+)/g, ' ×$1');
// Rough US dollar value, only for ordering by price across both currencies.
function priceRank(it) {
  const p = money(it.price || (it.tries || []).map(x => x.price).filter(Boolean).pop(), placeOf(it));
  const n = parseFloat((p.match(/[\d,]+(\.\d+)?/) || ['0'])[0].replace(/,/g, '')) || 0;
  return /NT/i.test(p) ? n / 32 : n;
}
// Dates saved on the phone are UTC; imported ones are already local. Bring both to local "YYYY-MM-DDTHH:MM".
function localStamp(d) {
  d = String(d || ''); if (!/T.*Z$/.test(d)) return d.slice(0, 16);
  const x = new Date(d); return isNaN(x) ? d.slice(0, 16) : new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function dateText(d, long = false) {
  const day = localStamp(d).slice(0, 10); if (!day) return '';
  const x = new Date(day + 'T12:00'); if (isNaN(x)) return day;
  return x.toLocaleDateString(dateLocale(), { ...(long ? { weekday: 'long' } : {}), month: 'short', day: 'numeric', ...(x.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}
const newestFirst = (a, b) => localStamp(b.date).localeCompare(localStamp(a.date));
const sticker = (s, big) => s ? `<span class="sticker${big ? ' big' : ''}">${esc(sizeText(s))}</span>` : '';
const photoBtn = (p, kind = 'thumb') => `<button type="button" class="photo" data-photo="${esc(p)}" aria-label="${t('Open photo')}"><img data-pid="${esc(p)}" data-kind="${kind}" alt=""></button>`;
const segHTML = (id, vals, on) => `<div class="seg" id="${id}" role="group">${vals.map(v => `<button type="button" data-v="${esc(v)}" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}">${esc(t(v))}</button>`).join('')}</div>`;
function setSeg(id, v) { $$(`#${id} button`).forEach(x => { const on = x.dataset.v === v; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); }
function bindSeg(id, onPick) { $$(`#${id} button`).forEach(b => b.onclick = () => { setSeg(id, b.dataset.v); onPick(b.dataset.v); }); }
const HANGER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6a2 2 0 1 1 2 2c-1 0-2 .7-2 1.6V10l8.6 6.2c.8.6.4 1.8-.6 1.8H4c-1 0-1.4-1.2-.6-1.8L12 10"/></svg>';

/* ---------- helpers ---------- */
function coverId(it) { if (it.cover && allPhotoIds(it).includes(it.cover)) return it.cover; return (it.photoIds || [])[0] || (it.tries || []).flatMap(t => t.photoIds || [])[0]; }
function allPhotoIds(it) { return [...new Set([...(it.photoIds || []), ...(it.tries || []).flatMap(t => t.photoIds || []), ...(it.labelPhotoIds || [])])]; }
function triedSizes(it) { return [...new Set((it.tries || []).map(t => t.size).filter(Boolean))]; }
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('hidden', 'act'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), 2200); }
function brandURL(it) {
  const pn = (it.productNo || '').replace(/\D/g, '');
  if (/uniqlo/i.test(it.brand || '') && pn) return `https://www.uniqlo.com/us/en/search?q=${pn}`;
  if (it.url) return it.url;
  return `https://www.google.com/search?q=${encodeURIComponent([it.brand, it.name, it.productNo].filter(Boolean).join(' '))}`;
}
// Matched means the record names one specific product, by its product number or a link to its page.
// A scanned barcode alone doesn't count: it doesn't say which product it is.
const isLink = s => /^https?:\/\/\S+$/i.test(String(s || '').trim());
const isMatched = it => !!(it.productNo || '').trim() || isLink(it.url) || (it.otherNos || []).length > 0;
function digitsOf(code) { return String(code || '').replace(/\D/g, ''); }
function findByCode(code) {
  const c = String(code || '').trim(); const d = digitsOf(c);
  if (!c) return [];
  const exact = S.items.filter(it => (it.barcodes || []).includes(c) || (it.tries || []).some(t => t.barcode === c));
  if (exact.length) return exact;
  if (d.length >= 5 && d.length <= 8) {
    const byPn = S.items.filter(it => digitsOf(it.productNo).endsWith(d) || digitsOf(it.productNo) === d);
    if (byPn.length) return byPn;
  }
  const no = typedNo(c), linked = no ? S.items.filter(it => allNos(it).includes(no)) : [];
  if (linked.length) return linked;
  return S.items.filter(it => it._s.includes(c.toLowerCase())).slice(0, 20);
}

/* ---------- views ---------- */
function setTab(tab) {
  dropPending('page');
  S.tab = tab; S.sel = null; drawSelection();
  $$('#tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#searchRow').classList.toggle('hidden', !(tab === 'closet' || tab === 'tries'));
  $('#filters').classList.toggle('hidden', tab !== 'closet');
  window.scrollTo(0, 0);
  render();
}
function render() {
  renderEye();
  if (S.tab === 'closet') return renderCloset();
  if (S.tab === 'tries') return renderTries();
  if (S.tab === 'more') return renderMore();
}
const brandKey = b => (b || '').trim().toLowerCase();
function matches(it, skip = '') {
  const terms = S.q.toLowerCase().split(/\s+/).filter(Boolean);
  return (skip === 'cat' || S.cat === 'All' || it.cat === S.cat) &&
    (skip === 'status' || S.status === 'All' || it.status === S.status) &&
    (skip === 'match' || S.match === 'All' || !isMatched(it)) &&
    (skip === 'review' || S.review === 'All' || needsReview(it)) &&
    (S.brand === 'All' || brandKey(it.brand) === S.brand) &&
    (skip === 'type' || S.type === 'All' || it.type === S.type) && matchesLoc(it) &&
    terms.every(t => it._s.includes(t));
}
function filtered() {
  const byName = (x, y) => show(x, 'name').localeCompare(show(y, 'name'));
  const by = { recent: (x, y) => (y._t || '').localeCompare(x._t || ''), name: byName,
    brand: (x, y) => brandKey(x.brand).localeCompare(brandKey(y.brand)) || byName(x, y),
    price: (x, y) => priceRank(y) - priceRank(x) }[S.sort];
  return S.items.filter(it => matches(it)).sort(by);
}
// The same brand typed as "UNIQLO" and "Uniqlo" is one choice, shown with its most common spelling.
function brandList() {
  const m = new Map();
  S.items.forEach(({ brand }) => { const k = brandKey(brand); if (!k) return; const e = m.get(k) || m.set(k, { k, n: 0, names: {} }).get(k); e.n++; e.names[brand.trim()] = (e.names[brand.trim()] || 0) + 1; });
  return [...m.values()].map(e => ({ k: e.k, n: e.n, name: Object.entries(e.names).sort((a, b) => b[1] - a[1])[0][0] })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
const moreFilters = () => (S.brand !== 'All') + (S.type !== 'All') + (S.loc !== 'All') + (S.sort !== 'recent');
function clearFilters() { S.cat = S.status = S.brand = S.type = S.match = S.review = S.loc = 'All'; S.sort = 'recent'; S.q = ''; $('#q').value = ''; }
function renderFilters() {
  const rows = ['.types', '.main'].map(c => ['#filters ' + c, $('#filters ' + c)?.scrollLeft || 0]);
  const pool = S.items.filter(it => matches(it, 'status')); const n = moreFilters();
  const loose = S.items.filter(it => matches(it, 'match') && !isMatched(it)).length, looseOn = S.match !== 'All';
  $('#filters').innerHTML = `<div class="cats">${['All', ...CATS].map(c => `<button data-g="cat" data-v="${c}" class="${S.cat === c ? 'on' : ''}" aria-pressed="${S.cat === c}">${esc(t(c))}</button>`).join('')}</div>${typeChipsHTML()}
    <div class="chips main"><button class="chip ${n ? 'on' : ''}" id="openFilters"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg><span>${t('Filter')}</span>${n ? `<span class="n">${n}</span>` : ''}</button>${selectChipHTML()}
    ${S.sel ? '' : reviewChipHTML()}
    ${loose || looseOn ? `<button class="chip ${looseOn ? 'on' : ''}" data-g="match" data-v="no" aria-pressed="${looseOn}"><span>${t('Not matched')}</span><span class="n">${loose}</span></button>` : ''}
    ${STATUSES.map(s => `<button class="chip ${S.status === s ? 'on' : ''}" data-g="status" data-v="${s}" aria-pressed="${S.status === s}"><span>${esc(t(s))}</span><span class="n">${pool.filter(i => i.status === s).length}</span></button>`).join('')}</div>`;
  rows.forEach(([c, x]) => { if ($(c)) $(c).scrollLeft = x; });
}
function filterSheet() {
  const types = typesIn(S.items.filter(i => S.cat === 'All' || i.cat === S.cat));
  const opts = (arr, on) => arr.map(([v, l]) => `<option value="${esc(v)}" ${v === on ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const btn = () => { const n = filtered().length; $('#fDone').textContent = n === 1 ? t('Show 1 item') : t('Show {n} items', { n }); };
  openSheet(t('Filter and sort'), `<form class="f" id="ff">
    <label for="fBrand">${t('Brand')}</label><select id="fBrand">${opts([['All', t('All brands')], ...brandList().map(b => [b.k, `${b.name} (${b.n})`])], S.brand)}</select>
    <label for="fType">${t('Type')}</label><select id="fType">${opts([['All', t('All types')], ...types.map(y => [y, y])], S.type)}</select>
    <label for="fLoc">${t('Where it is now')}</label><select id="fLoc">${opts(locOptions(), S.loc)}</select>
    <label for="fSort">${t('Sort by')}</label><select id="fSort">${opts([['recent', t('Newest first')], ['name', t('Name')], ['brand', t('Brand')], ['price', t('Price, high to low')]], S.sort)}</select>
    <button class="btn wide save" id="fDone"></button></form>`, () => {
    btn();
    $('#ff').onchange = () => { S.brand = $('#fBrand').value; S.type = $('#fType').value; S.loc = $('#fLoc').value; S.sort = $('#fSort').value; btn(); };
    $('#ff').onsubmit = e => { e.preventDefault(); closeSheet(); window.scrollTo(0, 0); };
    $('#fReset').onclick = () => { S.brand = S.type = S.loc = 'All'; S.sort = 'recent'; closeSheet(); };
  }, { action: '<button class="textbtn" id="fReset">' + t('Reset') + '</button>', fit: true });
}
function cardHTML(it) {
  const pid = cardPhoto(it);
  const size = it.size || triedSizes(it).join(' / ') || (hasPieces(it) ? `×${totalOf(it.pieces)}` : '');
  const badge = it.status && it.status !== 'Owned' && S.status === 'All' ? `<span class="badge ${esc(it.status)}">${esc(show(it, 'status'))}</span>` : '';
  const sub = [show(it, 'color') || valueIn(itemLang(it), 'color', (it.tries || []).map(x => x.color).filter(Boolean).pop()), it.brand].filter(Boolean).map(sizeText).join(', ');
  return `<button class="item" data-id="${esc(it.id)}"><span class="ph">${pid ? `<img data-pid="${esc(pid)}" alt="">` : `<span class="nophoto">${HANGER}</span>`}${badge}${sticker(size)}</span>
    <span class="nm">${esc(show(it, 'name') || t('Untitled'))}</span><span class="sub">${esc(sub)}</span>${cardLocHTML(it)}</button>`;
}
// Items matched to a product come first, the rest under their own heading. With only one kind, there is nothing to separate.
function gridHTML(list) {
  const grid = l => `<div class="grid">${cardsHTML(l)}</div>`;
  if (S.review !== 'All') return reviewHintHTML() + reviewListHTML(list);
  if (S.match !== 'All') return `<p class="muted small-text hint">${t('These have no product number or product link. Open one to add it.')}</p>` + grid(list);
  const yes = list.filter(isMatched), no = list.filter(it => !isMatched(it));
  if (!yes.length || !no.length) return grid(list);
  return [['Matched to a product', yes], ['Not matched to a product', no]].map(([h, l]) => `<h2 class="group">${t(h)} <span class="muted">${l.length}</span></h2>${grid(l)}`).join('');
}
function renderCloset() {
  $('#viewTitle').textContent = t('Closet');
  renderFilters();
  const list = filtered(), total = S.items.length;
  $('#countLabel').textContent = list.length === total ? t('{n} items', { n: list.length }) : t('{n} of {total}', { n: list.length, total });
  const main = $('#main');
  if (!S.items.length) { main.innerHTML = labelBannerHTML() + `<div class="empty"><strong>${t('Your closet is empty')}</strong>${t('Import your closet file, or add your first item.')}<br><button class="btn" id="goImport">${t('Import closet file')}</button></div>`; $('#goImport').onclick = () => setTab('more'); return; }
  main.innerHTML = (S.sel ? '' : labelBannerHTML()) + (list.length ? gridHTML(list) : `<div class="empty"><strong>${t(S.review !== 'All' && !S.items.some(needsReview) ? 'All reviewed' : 'Nothing matches')}</strong>${S.review !== 'All' && !S.items.some(needsReview) ? '' : t('Try a shorter search or fewer filters.')}<br><button class="btn ghost" id="clearAll">${t('Clear search and filters')}</button></div>`);
  if (S.review !== 'All') bindReviewList(main);
  if (!list.length) $('#clearAll').onclick = () => { clearFilters(); render(); };
  lazyImgs(main); drawSelection();
}
function tryHTML(it, x) {
  const place = tryPlace(it, x), lang = langFor(place), color = valueIn(lang, 'color', x.color), price = money(x.price, place);
  const line = [color, matchFor(it, x.size, place), it.brand, price];
  const head = `<span><span class="t">${esc(nameIn(lang, it))}</span><span class="muted small-text">${esc(line.filter(Boolean).join(', '))}</span></span>${sticker(x.size)}`;
  return `<div class="try"><button class="tryhead" data-id="${esc(it.id)}">${head}</button>
    ${tryBodyHTML(it, x)}</div>`;
}
function renderTries() {
  $('#viewTitle').textContent = t('Try-ons');
  const terms = S.q.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = [], found = it => terms.every(w => it._s.includes(w));
  S.items.forEach(it => (it.tries || []).forEach(x => { if (found(it)) rows.push({ it, x, date: x.date }); }));
  rows.sort(newestFirst);
  $('#countLabel').textContent = rows.length === 1 ? t('1 try-on') : t('{n} try-ons', { n: rows.length });
  let html = '', day = null;
  for (const { it, x } of rows) {
    const d = localStamp(x.date).slice(0, 10);
    if (d !== day) { day = d; html += `<div class="day">${esc(dateText(x.date, true) || t('No date'))}</div>`; }
    html += tryHTML(it, x);
  }
  $('#main').innerHTML = html || (S.q ? `<div class="empty"><strong>${t('Nothing matches')}</strong>${t('Try a shorter search.')}</div>` : `<div class="empty"><strong>${t('No try-ons yet')}</strong>${t('In a store, tap the scan button and point it at the tag.')}</div>`);
  lazyImgs($('#main'));
}
async function renderMore() {
  $('#viewTitle').textContent = t('More'); $('#countLabel').textContent = '';
  const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
  const lastBk = (await getOne('meta', 'lastBackup'))?.v;
  const stale = S.items.length && (!lastBk || Date.now() - new Date(lastBk) > 30 * 864e5);
  const keyRow = await keyRowHTML(); if (S.tab !== 'more') return; // left while this was being read
  $('#main').innerHTML = `
    <h3>${t('Backup')}</h3>
    ${stale ? `<div class="summary warn">${lastBk ? t('Your last backup is more than a month old.') : t('You have no backup yet.')} ${t('Your closet is only on this device, so save a copy to iCloud Drive or Files.')}</div>` : ''}
    <div class="btnrow even"><button class="btn" id="bkBtn">${t('Back up')}</button><button class="btn ghost" id="impBtn">${t('Import')}</button></div>
    <div class="muted" id="impStatus" role="status"></div>
    <p class="muted small-text">${t("Importing adds the file to your closet. If an item is in both, the file's version replaces yours.")}</p>
    <div class="rows"><div class="row"><span>${t('Last backup')}</span><span class="muted">${lastBk ? esc(dateText(lastBk)) : t('Never')}</span></div></div>
    ${placeRowsHTML()}
    <h3>${t('Language')}</h3>
    <div class="seg" id="langRow" role="group">${[['place', 'By place'], ['zh', 'Chinese names']].map(([m, l]) => `<button class="${Lang.mode === m ? 'on' : ''}" data-lang="${m}" aria-pressed="${Lang.mode === m}">${t(l)}</button>`).join('')}</div>
    <p class="muted small-text">${t('By place shows each product name in the language of where you tried or bought it: Chinese for Taiwan, English for the US. Chinese names uses the official Chinese name wherever there is one.')}</p>
    ${privateRowsHTML()}
    ${keyRow}
    <h3>${t('In the store')}</h3>
    <div class="rows"><button class="row" id="sizeBtn"><span>${t('Taiwan and US sizes')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button><button class="row" id="scanUq"><span>${t('Scan a tag to open it on Uniqlo')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>
    <h3>${t('Storage')}</h3>
    <div class="rows">
      <div class="row"><span>${t('Items')}</span><span class="muted">${S.items.length}</span></div>
      <div class="row"><span>${t('Space used')}</span><span class="muted">${est ? (est.usage / 1048576).toFixed(0) + ' MB' : t('Unknown')}</span></div>
      <div class="row"><span>${t('Protected from cleanup')}</span><span class="muted">${persisted ? t('Yes') : t('No, add the app to your Home Screen')}</span></div>
    </div>`;
  $('#sizeBtn').onclick = () => openSheet(t('Taiwan and US sizes'), sizeGuideHTML());
  $('#bkBtn').onclick = exportBackup;
  $('#impBtn').onclick = importFile; bindPlaceRows();
  $$('#langRow [data-lang]').forEach(b => b.onclick = () => switchLang(b.dataset.lang));
  bindSeg('privSeg', v => setShowPrivate(v === 'Showing'));
  $('#keyRow').onclick = keySheet;
  $('#scanUq').onclick = () => scan(t('Scan to open on Uniqlo'), code => {
    const m = findByCode(code); const it = m[0];
    if (it && it.productNo) location.href = brandURL(it);
    else openSheet(t('Open on Uniqlo'), `<div class="summary">${t("Code {code} isn't linked to an item yet. Type the 6-digit product number printed above the color code on the tag (e.g. 251-485303).", { code: esc(code) })}</div>
      <form class="f" id="pnF"><label for="pn">${t('Product number')}</label><input id="pn" inputmode="numeric"><button class="btn wide save">${t('Open')}</button></form>`, () => {
      $('#pnF').onsubmit = e => { e.preventDefault(); location.href = `https://www.uniqlo.com/us/en/search?q=${digitsOf($('#pn').value)}`; };
    });
  });
}

function switchLang(mode) { setLangMode(mode); render(); }

/* ---------- sheet ----------
   opts: action = button on the right, back = where the left button goes instead of closing, form = ask before losing typed text, fit = only as tall as its content */
let sheetOpts = {};
function openSheet(title, html, after, opts = {}) {
  const wasOpen = !$('#sheet').classList.contains('hidden');
  sheetOpts = opts; dropPending('page');
  $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html;
  $('#sheetAction').innerHTML = opts.action || '';
  $('#sheetBack').textContent = t(opts.form ? 'Cancel' : opts.back ? 'Back' : 'Close');
  $('#sheet').classList.toggle('fit', !!opts.fit); $('#sheet').classList.toggle('enter', !wasOpen);
  $('#sheet').classList.remove('hidden'); document.documentElement.classList.add('locked');
  const card = $('#sheet .sheet-card'); card.scrollTop = 0; card.focus({ preventScroll: true });
  after && after(); lazyImgs($('#sheetBody'));
  if (opts.form) $('#sheetBody').addEventListener('input', () => { opts.dirty = true; }, { once: true });
}
function closeSheet() { dropPending('page'); sheetOpts = {}; openGroup = returnTop = null; $('#sheet').classList.add('hidden'); document.documentElement.classList.remove('locked'); render(); }
function leaveSheet(toBack) {
  if (!leavePending()) return;
  const o = sheetOpts;
  if (o.dirty && !o.kept?.() && !confirm(t('Leave without saving? What you entered will be lost.'))) return;
  if (toBack && o.back) o.back(); else closeSheet();
}

function summaryHTML(it) {
  const past = (it.tries || []).slice().sort(newestFirst).slice(0, 6)
    .map(x => `<div class="past">${sticker(x.size)} ${esc([matchFor(it, x.size, tryPlace(it, x)), valueIn(langFor(tryPlace(it, x)), 'color', x.color), dateText(x.date)].filter(Boolean).join(', '))}${x.note ? `<div>${esc(showNote(x.note))}</div>` : ''}</div>`).join('');
  const notes = (it.notes || []).slice(-3).reverse().map(n => `<div class="past">${esc(showNote(n.text))} <span class="muted small-text">${esc(dateText(n.date))}</span></div>`).join('');
  const pid = cardPhoto(it);
  return `<div class="summary known">${pid ? `<img data-pid="${esc(pid)}" alt="">` : ''}
    <div><div class="t">${esc(show(it, 'name'))}</div>
    <div class="muted small-text">${esc([show(it, 'status'), it.brand, it.productNo].filter(Boolean).join(', '))}</div>
    ${ownsSeveral(it) ? pieceLinesHTML(it) : cardLocHTML(it)}
    ${it.size && !ownsSeveral(it) ? `<div class="past">${sticker(it.size)} ${esc([matchFor(it, it.size, placeOf(it)), show(it, 'color')].filter(Boolean).join(', '))}</div>` : ''}
    ${it.comment ? `<div class="past">${esc(showNote(it.comment))}</div>` : ''}${past}${notes}</div></div>`;
}

function showItem(id) {
  const it = S.byId.get(id); if (!it) return;
  const cover = cardPhoto(it); const pids = [cover, ...allPhotoIds(it).filter(p => p !== cover)].filter(Boolean);
  const m = Object.entries(it.measurements || {}).filter(([, v]) => v);
  const lang = itemLang(it), place = placeOf(it), label = k => tIn(lang, k);
  // The third part is the box of the edit form that holds the value.
  const several = hasPieces(it);
  const kv = [['Size', !several && sizeText(it.size), 'iSize'], [place === 'TW' ? 'Size in the US' : 'Size in Taiwan', matchFor(it, it.size, place)], ['Brand', it.brand, 'iBrand'], ['Color', sizeText(show(it, 'color')), several ? '' : 'iColor'], ['Price', money(it.price, place), 'iPrice'], ['Type', show(it, 'type'), 'iType'], ['Tried / bought in', label(PLACES[place]), 'iPlace'],
    ['Material', show(it, 'material'), 'iMat'], ['Gender', show(it, 'gender')], ['Date', dateText(it.date), 'iDate'], ['Returned on', dateText(it.returnedOn), 'iRet'], ['Product no.', it.productNo, 'iPn'], ['Also sold as', otherNumbers(it).join(', '), 'iNos'], ['US fit', label(fitNote(it))], ['Tag codes', (it.barcodes || []).join('\n'), 'iBc']].filter(([, v]) => v);
  const tries = (it.tries || []).slice().sort(newestFirst);
  const uniqlo = /uniqlo/i.test(it.brand || ''), twins = groupOf(it).filter(x => x.id !== it.id);
  openSheet(show(it, 'cat') || t('Item'), `
    ${pids.length ? `<div class="gallery" data-of="${esc(it.id)}">${pids.map(p => `<span class="tagged">${photoBtn(p, 'full')}${gallerySticker(it, p)}</span>`).join('')}</div>` : ''}
    <div class="itemhead"><h2>${esc(show(it, 'name') || t('Untitled'))}${pencilBtn('iName', t('Name'))}</h2>${sticker(it.size || triedSizes(it).join(' / '), true)}</div>
    ${reviewHTML(it)}
    <div id="aPieces"></div>
    ${it.comment ? `<div class="quote">${aboutHTML(it)}${esc(showNote(it.comment))}${pencilBtn('iCom', t('Comment'))}</div>` : ''}
    <div data-stage>${segHTML('aStatus', STATUSES, it.status)}</div>
    <div class="btnrow even"><button class="btn" id="aTry">${t('Log try-on')}</button><button class="btn ghost" id="aNote">${t('Add note')}</button></div>
    ${isMatched(it) ? '' : `<form class="f summary matchbox" id="aMatch" data-stage><label for="aMatchIn">${t('Not matched to a product')}</label>
      <div class="muted small-text">${t('Add its product number, or paste the link to its page.')}</div>
      <div class="matchrow"><input id="aMatchIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${t('485303 or https://…')}"><button class="btn">${t('Save')}</button></div>
      <div class="small-text" id="aMatchMsg" role="status"></div></form>`}
    <div id="aChart" data-stage></div>
    ${tries.length ? `<h3>${label('Try-ons')}</h3>` + tries.map(x => comboHTML(it, x)).join('') : ''}
    ${looseNotes(it).length ? `<h3>${label('Notes')}</h3>` + looseNotes(it).sort(newestFirst).map(n => `<div class="try"><div class="muted small-text">${esc(dateText(n.date))}</div><div class="note">${esc(showNote(n.text))}${noteBtn(it, n)}</div></div>`).join('') : ''}
    ${m.length ? `<div class="unithead"><h3>${label('Measurements')}${pencilBtn('iMeas', t('Measurements'))}</h3>${unitButton()}</div><div class="measures">${m.map(([k, v]) => `<div class="${String(v).length > 9 ? 'long' : /[-–~]/.test(v) ? 'range' : ''}"><b>${cmHTML(v)}</b><span>${esc(valueIn(lang, 'measure', k))}</span></div>`).join('')}</div>` : ''}
    ${kv.length ? `<h3>${label('Details')}</h3><dl class="kv">${kv.map(([k, v, box]) => `<dt>${esc(label(k))}</dt><dd>${box ? `<button type="button" class="kvedit" data-edit="${box}" aria-label="${esc(t('Edit {what}', { what: `${k}, ${v}` }))}"><span>${esc(v)}</span>${PENCIL}</button>` : esc(v)}</dd>`).join('')}</dl>` : ''}
    ${addDetailsHTML(it)}
    ${twins.length ? `<h3>${label('Same product')}</h3><div id="aTwins">${twins.map(x => groupRowHTML(x, it)).join('')}</div>` : ''}
    ${privateSwitchHTML(it)}
    <div class="btnrow">
      <button class="btn small ghost" id="aPhoto">${t('Add photos')}</button>
      <button class="btn small ghost" id="aLink" data-stage>${t('Scan to link tag')}</button>
      <a class="btn small ghost" href="${esc(brandURL(it))}" target="_blank" rel="noopener">${uniqlo ? t('Open on Uniqlo') : t('Look up online')}</a>
    </div>
    <button class="btn small danger wide" id="aDel" data-stage>${t('Delete item')}</button>
  `, () => {
    bindSeg('aStatus', v => v === it.status ? unstage('status') : stage('status', { text: t('Status: {status}', { status: t(v) }), undo: () => setSeg('aStatus', it.status),
      apply: async () => { it.status = v; await saveItem(it); drawPieces(it); toast(t('Moved to {status}', { status: t(v) })); } }));
    $$('#aTwins .result').forEach(r => r.onclick = () => showItem(r.dataset.id));
    bindPrivateSwitch(it); bindReviews(it); bindCombos(it); bindEdits(it); bindChart($('#aChart'), it);
    drawPieces(it);
    $('#aNote').onclick = () => noteForm(it);
    if ($('#aMatch')) $('#aMatch').onsubmit = async e => { e.preventDefault();
      const v = $('#aMatchIn').value.trim(), link = /^www\./i.test(v) ? 'https://' + v : v; if (!v) return;
      if (isLink(link)) it.url = link; else if (/\d/.test(v) && !/:\/\//.test(v)) it.productNo = v;
      else return void ($('#aMatchMsg').textContent = t("That isn't a product number or a full link. Check it and try again."));
      if (!await savePending(false)) return;
      await saveItem(it); toast(t('Matched to a product')); showItem(it.id); };
    $('#aTry').onclick = () => tryForm(it);
    $('#aPhoto').onclick = async () => { const f = await pickPhotos(); if (!f.length) return; toast(t('Saving photos…')); it.photoIds = [...(await addPhotos(f)), ...(it.photoIds || [])]; await saveItem(it); showItem(it.id); };
    $('#aLink').onclick = () => scan(t('Scan to link tag'), code => {
      if ((it.barcodes || []).includes(code)) return toast(t('Tag linked'));
      stage('tag', { text: t('Link tag {code}', { code }), done: id => refreshItem(it, id),
        apply: async () => { it.barcodes = [...new Set([...(it.barcodes || []), code])]; await saveItem(it); toast(t('Tag linked')); } });
    });
    $('#aDel').onclick = async () => { if (!confirm(t('Delete this item? You can only get it back from a backup.'))) return; await delOne('items', it.id); S.items = S.items.filter(x => x.id !== it.id); S.byId.delete(it.id); closeSheet(); toast(t('Item deleted')); };
  }, { action: `<button class="textbtn" id="aEdit">${t('Edit')}</button>`, back: openGroup && (() => groupSheet(openGroup)) });
  $('#aEdit').onclick = () => itemForm(it); restoreTop(it.id);
}

/* Full-screen photos: swipe through everything on the item, starting at the one tapped. */
let markViewer = null; // redraws what surrounds the photo; null while closed
function viewer(it, pid) {
  const pids = allPhotoIds(it); let at = Math.max(0, pids.indexOf(pid));
  const pages = $('#viewerPages');
  pages.innerHTML = pids.map(p => `<div><img data-pid="${esc(p)}" data-kind="full" alt=""></div>`).join('');
  $('#viewer').classList.remove('hidden'); drawSaveBar(); document.documentElement.classList.add('locked');
  const mark = markViewer = () => {
    const p = pids[at], key = 'mark:' + p, hidden = staged(key) ?? isPrivatePhoto(p);
    $('#viewerCount').textContent = pids.length > 1 ? `${at + 1} / ${pids.length}` : '';
    $('#viewerInfo').innerHTML = it.id ? photoInfoHTML(it, p) + `<div>${photoMarkHTML(p, hidden)}</div>` : '';
    if ($('#viewerMark')) $('#viewerMark').onclick = () => {
      if (!hidden === isPrivatePhoto(p)) unstage(key);
      else stage(key, { value: !hidden, text: t(hidden ? 'Always show this photo' : 'Hide this photo'), undo: mark, done: mark, apply: () => markPhoto(p, !hidden) });
      mark();
    };
    $('#viewerCover').style.visibility = it.id && pids.length > 1 && (staged('cover') || coverId(it)) !== p ? 'visible' : 'hidden';
  };
  pages.scrollLeft = at * pages.clientWidth; mark(); lazyImgs(pages);
  pages.onscroll = () => { const n = Math.round(pages.scrollLeft / pages.clientWidth); if (n !== at && pids[n]) { at = n; mark(); } };
  $('#viewerCover').onclick = () => {
    const p = pids[at];
    if (p === coverId(it)) unstage('cover');
    else stage('cover', { value: p, text: t('Use as cover'), undo: mark, done: mark, apply: async () => { it.cover = p; await saveItem(it); toast(t('Cover photo changed')); } });
    mark();
  };
}
function closeViewer() {
  if (!leavePending()) return;
  markViewer = null;
  $('#viewer').classList.add('hidden'); $('#viewerPages').innerHTML = ''; drawSaveBar();
  if ($('#sheet').classList.contains('hidden')) document.documentElement.classList.remove('locked');
}

/* ---------- forms ---------- */
const placeSeg = (id, on) => `<div class="seg" id="${id}" role="group">${Object.entries(PLACES).map(([v, l]) => `<button type="button" data-v="${v}" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}">${t(l)}</button>`).join('')}</div>`;
const saveAction = form => `<button class="textbtn" form="${form}">${t('Save')}</button>`;
function photoField(btn, box, pids, onChange = () => {}) {
  $(btn).onclick = async () => { const f = await pickPhotos(); if (!f.length) return; toast(t('Saving photos…')); sheetOpts.dirty = true; pids.push(...await addPhotos(f));
    if ($(box)) { draw(); onChange(); } };
  const draw = () => { $(box).innerHTML = pids.map(p => `<img data-pid="${esc(p)}" alt="">`).join(''); lazyImgs($(box)); };
  draw();
}
function noteForm(it) {
  openSheet(t('Add note'), summaryHTML(it) + `<form class="f" id="nf">${aboutPickHTML(it)}<label for="nt">${t('Note')}</label><textarea id="nt" placeholder="${t('What do you think of it?')}"></textarea>
    <button class="btn wide save">${t('Save note')}</button></form>`, () => {
    $('#nt').focus();
    $('#nf').onsubmit = async e => { e.preventDefault(); const text = $('#nt').value.trim(); if (!text) return;
      it.notes = [...(it.notes || []), { id: uid(), date: new Date().toISOString(), text, ...($('#nAbout')?.value ? { tryId: $('#nAbout').value } : {}) }]; await saveItem(it); toast(t('Note saved')); showItem(it.id); };
  }, { form: true, back: () => showItem(it.id), action: saveAction('nf') });
}
function tryForm(it, code = '') {
  const pids = []; let status = it.status || 'Tried', place = herePlace();
  const last = (it.tries || []).slice().sort(newestFirst)[0] || {};
  openSheet(t('Log try-on'), summaryHTML(it) + `<form class="f" id="tf">
    <label for="ts">${t('Size tried')}</label><input id="ts" autocomplete="off" placeholder="${t('Tap a size or type one')}">
    <div class="picks" id="tsPick">${SIZES.map(s => `<button type="button" class="chip" data-v="${s}">${s}</button>`).join('')}</div>
    <div class="muted sizehint" id="tsMatch" aria-live="polite"></div>
    <label for="tn">${t('How did it fit?')}</label><textarea id="tn" placeholder="${t('Fit, length, fabric, verdict')}"></textarea>
    <div class="picks" id="tnPick">${FITS.map(s => `<button type="button" class="chip" data-v="${esc(t(s))}">${esc(t(s))}</button>`).join('')}</div>
    <span class="lbl">${t('Photos')}</span><div class="thumbs" id="tthumbs"></div><button type="button" class="btn ghost small" id="tph">${t('Add photos')}</button>
    <div class="two"><div><label for="tc">${t('Color')}</label><input id="tc" value="${esc(last.color || it.color || '')}"></div><div><label for="tp">${t('Price')}</label><input id="tp" inputmode="decimal" value="${esc(last.price || it.price || '')}"></div></div>
    <label for="tb">${t('Tag code')}</label><input id="tb" value="${esc(code)}">
    <span class="lbl">${t('Tried in')}</span>${placeSeg('tpl', place)}
    <span class="lbl">${t('Status')}</span>${segHTML('tst', STATUSES, status)}
    <button class="btn wide save">${t('Save try-on')}</button></form>`, () => {
    const mark = () => {
      $$('#tsPick button').forEach(b => b.classList.toggle('on', b.dataset.v === $('#ts').value.trim().toUpperCase()));
      $('#tsMatch').textContent = matchFor(it, $('#ts').value, place, uiLang());
    };
    $('#ts').oninput = mark;
    $$('#tsPick button').forEach(b => b.onclick = () => { $('#ts').value = $('#ts').value === b.dataset.v ? '' : b.dataset.v; sheetOpts.dirty = true; mark(); });
    $$('#tnPick button').forEach(b => b.onclick = () => { const n = $('#tn'); n.value = [n.value.trim(), b.dataset.v].filter(Boolean).join(', '); sheetOpts.dirty = true; });
    bindSeg('tpl', v => { place = v; sheetOpts.dirty = true; mark(); });
    bindSeg('tst', v => { status = v; sheetOpts.dirty = true; });
    photoField('#tph', '#tthumbs', pids);
    $('#tf').onsubmit = async e => { e.preventDefault();
      const x = { id: uid(), date: new Date().toISOString(), place, size: $('#ts').value.trim(), color: $('#tc').value.trim(), price: $('#tp').value.trim(), barcode: $('#tb').value.trim(), note: $('#tn').value.trim(), photoIds: pids };
      it.tries = [...(it.tries || []), x]; it.status = status;
      if (x.barcode) it.barcodes = [...new Set([...(it.barcodes || []), x.barcode])];
      await saveItem(it); toast(t('Try-on saved')); showItem(it.id); };
  }, { form: true, back: () => showItem(it.id), action: saveAction('tf') });
}
// draft: a photographed label waiting to become this item (label.js). It is saved while typing.
// saved: runs after a new item is saved, before it is shown.
function itemForm(it = null, preset = {}, draft = null, saved = null) {
  const isNew = !it; it = it || { id: 'i' + uid(), created: new Date().toISOString(), status: 'Owned', cat: 'Tops', ...preset };
  const meas = measureLines(it.measurements || {}), measLabel = () => t(Units.unit === 'in' ? 'Measurements in inches, one per line' : 'Measurements in cm, one per line'), measHint = () => '身長: ' + cmText('64');
  const oldPids = isNew ? [] : it.photoIds || [], pids = isNew ? [...(it.photoIds || [])] : [], labelIds = [...(draft ? draft.photoIds : it.labelPhotoIds || [])];
  const name2 = isNew ? '' : otherName(it), place0 = isNew ? it.place || herePlace() : placeOf(it); let cat = it.cat, status = it.status, place = place0;
  // For labels that print both sizes. Other regions already recorded in labelSizes are kept.
  const otherLabel = () => (it.labelSizes || {})[otherPlace(place)] || '';
  const labelsNow = () => {
    const l = { ...(it.labelSizes || {}) }, v = $('#iSize2').value.trim();
    if (v) l[otherPlace(place)] = v; else delete l[otherPlace(place)];
    return l;
  };
  const val = (id, lbl, v, attrs = '') => `<div><label for="${id}">${t(lbl)}</label><input id="${id}" value="${esc(v || '')}" ${attrs}></div>`;
  // With several pieces these boxes hold only a summary (pieces.js).
  const own = box => hasPieces(it) ? box.replace('<div>', '<div class="hidden">') : box;
  const list = (id, key) => `<datalist id="${id}">${[...new Set(S.items.map(i => i[key]).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join('')}</datalist>`;
  openSheet(t(isNew ? 'Add item' : 'Edit item'), `<form class="f" id="if">
    ${isNew ? `<div class="btnrow even"><button type="button" class="btn ghost" id="iScan">${t('Scan tag')}</button><button type="button" class="btn ghost" id="iPh">${t('Add photos')}</button></div><button type="button" class="btn wide ghost" id="iLabel">${t('Photograph label')}</button><div id="iLabels"></div><div id="iExist"></div><div class="thumbs" id="ithumbs"></div>` : ''}
    ${val('iName', 'Name', it.name, 'required')}
    <span class="lbl">${t('Tried / bought in')}</span>${placeSeg('iPlace', place)}
    <span class="lbl">${t('Category')}</span>${segHTML('iCat', CATS, cat)}
    <span class="lbl">${t('Status')}</span>${segHTML('iSt', STATUSES, status)}
    <div id="iRetBox" class="${status === 'Returned' ? '' : 'hidden'}">${val('iRet', 'Returned on', it.returnedOn || today(), 'type="date"')}</div>
    ${hasPieces(it) ? `<p class="muted small-text">${t('Size, color and place are set on each piece, on the item page.')}</p>` : ''}
    <div class="two">${own(val('iSize', 'Size', it.size))}${own(val('iColor', 'Color', it.color))}
    ${val('iBrand', 'Brand', it.brand, 'list="brands"')}${val('iPrice', 'Price', it.price, 'placeholder="NT$790 / $49.90"')}</div>
    <div class="muted sizehint" id="iMatch" aria-live="polite"></div>
    ${own(val('iLoc', 'Where it is now', it.location, `list="locs" autocomplete="off" placeholder="${t('Home, suitcase, storage…')}"`))}
    <label for="iCom">${t('Comment')}</label><textarea id="iCom">${esc(it.comment || '')}</textarea>
    ${isNew ? '' : `<span class="lbl">${t('Photos')}</span><div class="thumbs" id="ithumbs"></div><button type="button" class="btn ghost small" id="iPh">${t('Add photos')}</button>
    <span class="lbl">${t('Label')}</span><div id="iLabels"></div><button type="button" class="btn ghost small" id="iLabel">${t('Photograph label')}</button>`}
    <details ${isNew && !draft ? '' : 'open'}><summary>${t('More details')}</summary>
    ${val('iName2', 'Name in the other language', draft?.name2 || name2, `placeholder="${t('中文名稱 or English name')}"`)}
    ${val('iSize2', 'Size on the label for the other place', otherLabel(), `placeholder="${t('Only if the label prints both')}"`)}
    <div class="two"><div><label for="iType">${t('Type')}</label><select id="iType">${typeOptionsHTML(cat, it.type)}</select></div>${val('iPn', 'Product no.', it.productNo)}${val('iDate', 'Date', it.date, 'type="date"')}</div>
    ${val('iMat', 'Material', it.material)}
    <div class="unithead"><label for="iMeas" id="iMeasL">${measLabel()}</label>${unitButton()}</div><textarea id="iMeas" placeholder="${measHint()}">${esc(meas.text())}</textarea>
    ${val('iNos', 'Other product numbers, separated by commas', (it.otherNos || []).join(', '))}
    ${val('iBc', 'Tag codes, separated by commas', (it.barcodes || []).join(', '))}
    ${val('iUrl', 'Link', it.url)}</details>
    <button class="btn wide save">${t('Save item')}</button>
    ${list('brands', 'brand')}<datalist id="locs">${locList().map(e => `<option value="${esc(e.name)}">`).join('')}</datalist></form>`, () => {
    const read = () => {
      return { name: $('#iName').value.trim(), cat, status, returnedOn: $('#iRet').value, brand: $('#iBrand').value.trim(), productNo: $('#iPn').value.trim(),
        size: $('#iSize').value.trim(), color: $('#iColor').value.trim(), price: $('#iPrice').value.trim(), location: knownLoc($('#iLoc').value), type: $('#iType').value,
        date: $('#iDate').value, material: $('#iMat').value.trim(), comment: $('#iCom').value.trim(), measurements: meas.read($('#iMeas').value), url: $('#iUrl').value.trim(),
        otherNos: $('#iNos').value.split(/[,，、]/).map(s => s.trim()).filter(Boolean), labelSizes: labelsNow(), barcodes: $('#iBc').value.split(',').map(s => s.trim()).filter(Boolean), photoIds: [...pids, ...oldPids], ...(isNew || place !== place0 || locKey($('#iLoc').value) !== locKey(it.location) ? { place } : {}) };
    };
    sheetOpts.onUnit = () => { const m = $('#iMeas'); m.value = meas.switched(m.value); m.placeholder = measHint(); $('#iMeasL').textContent = measLabel(); };
    const keepDraft = () => { if (!draft || !S.labels.includes(draft)) return; draft.fields = { ...draft.fields, ...read() }; draft.name2 = $('#iName2').value.trim(); return saveLabels(); };
    const showMatch = () => { $('#iMatch').textContent = matchFor({ ...it, ...read() }, $('#iSize').value, place, uiLang()); };
    const changed = () => { sheetOpts.dirty = true; showMatch(); keepDraft(); };
    $('#if').oninput = () => { showMatch(); keepDraft(); }; showMatch();
    // The label box is about the other place, so it changes along with the place.
    bindSeg('iPlace', v => { place = v; $('#iSize2').value = otherLabel(); changed(); });
    bindSeg('iCat', v => { cat = v; $('#iType').innerHTML = typeOptionsHTML(cat, cat === it.cat ? it.type : ''); changed(); }); bindSeg('iSt', v => { status = v; $('#iRetBox').classList.toggle('hidden', v !== 'Returned'); changed(); });
    photoField('#iPh', '#ithumbs', pids, changed);
    const drawLabels = () => {
      $('#iLabels').innerHTML = labelStripHTML(labelIds) + '<div id="iRead" class="muted small-text" role="status"></div>';
      bindLabelStrip($('#iLabels'), labelIds);
      if (draft) { $('#if details').open = true; $('#sheetBack').textContent = t('Close'); }
    };
    // What was read from the label goes only into boxes that are still empty.
    const watchLabel = d => watchReading(d, $('#if'), () => {
      let filled = false;
      for (const [k, id] of Object.entries(LABEL_BOXES)) { const box = $(id), v = d.fields[k]; if (v && !box.value.trim()) { box.value = v; filled = true; } }
      if (d.fields.labelSizes) it.labelSizes = { ...d.fields.labelSizes, ...it.labelSizes };
      if (!$('#iSize2').value) $('#iSize2').value = otherLabel();
      if (filled) { changed(); if (isNew) showExisting(sameProduct($('#iPn').value)); }
    });
    drawLabels();
    const sameProduct = no => sameModelItems({ id: it.id, productNo: no });
    // Found only through a linked number, so it could be another season's version.
    const linkedOnly = ex => { const no = productDigits($('#iPn').value); return !!no && ex.every(x => productDigits(x.productNo) !== no && !(x.barcodes || []).some(b => $('#iBc').value.includes(b))); };
    const showExisting = (ex, none = '') => {
      $('#iExist').innerHTML = ex.length ? `<div class="summary warn"><b>${t(linkedOnly(ex) ? 'You may already have this under another number.' : 'You already have this.')}</b> ${t('Tap it to open it, or keep going to add a new item.')}</div>` + ex.slice(0, 3).map(e => `<div data-open="${esc(e.id)}">${summaryHTML(e)}</div>${e.status === 'Owned' ? `<button type="button" class="btn wide" data-another="${esc(e.id)}">${t('I have another one of this')}</button>` : ''}${draft ? `<button type="button" class="btn wide" data-attach="${esc(e.id)}">${t('Add label to this item')}</button>` : ''}`).join('') : none;
      $$('#iExist [data-open]').forEach(d => d.onclick = () => showItem(d.dataset.open)); lazyImgs($('#iExist'));
      $$('#iExist [data-another]').forEach(b => b.onclick = () => pieceSheet(S.byId.get(b.dataset.another)));
      $$('#iExist [data-attach]').forEach(b => b.onclick = () => { const e = S.byId.get(b.dataset.attach); if (confirm(t('Add this label to {name}?', { name: show(e, 'name') }))) addLabelTo(e, draft); });
    };
    const addLabel = async () => {
      const ids = await takeLabelPhotos(); if (!ids.length) return;
      labelIds.push(...ids);
      if (isNew && !draft) draft = await newLabelDraft(labelIds); else if (draft) draft.photoIds = labelIds;
      if (!$('#if')) return saveLabels();
      changed(); drawLabels(); if (isNew) showExisting(sameProduct($('#iPn').value));
      const d = draft || { photoIds: labelIds, fields: read() };
      delete d.read; watchLabel(d); readDraft(d);
    };
    $('#iLabel').onclick = addLabel;
    if (draft) watchLabel(draft);
    if (isNew) {
      $('#iPn').onchange = () => showExisting(sameProduct($('#iPn').value));
      if (draft) showExisting(sameProduct(it.productNo));
      $('#iScan').onclick = () => scan(t('Scan tag for new item'), code => {
        $('#iBc').value = [$('#iBc').value, code].filter(Boolean).join(', ');
        if (digitsOf(code).length <= 8) $('#iPn').value = digitsOf(code);
        changed(); showExisting(findByCode(code), `<div class="summary">${t('Tag {code} added.', { code: esc(code) })}</div>`);
      }, addLabel);
    }
    $('#if').onsubmit = async e => { e.preventDefault();
      const had = [it.size, it.color].join('|'); Object.assign(it, read());
      if (hasPieces(it)) syncPieces(it); else if (it.pieces && !it.pieces[0].note && had !== [it.size, it.color].join('|')) delete it.pieces; // "L *2" typed here means two again
      if (labelIds.length) it.labelPhotoIds = labelIds;
      if ($('#iName2').value.trim() !== name2) { setOtherName(it, $('#iName2').value.trim()); await saveTranslations(); }
      await saveItem(it); if (draft) await removeLabelDraft(draft); await saved?.(); toast(t('Item saved')); showItem(it.id); };
  }, { form: true, back: isNew ? null : () => showItem(it.id), action: saveAction('if'), kept: () => !!draft });
}

/* ---------- scanner ---------- */
let qr = null;
// onLabel: what the "photograph the label" button does; the button is hidden without it.
async function scan(title, onCode, onLabel = null) {
  $('#scanTitle').textContent = title; $('#scanner').classList.remove('hidden'); $('#manualCode').value = '';
  let done = false;
  const finish = async code => {
    if (done) return; done = true;
    try { if (qr) { await qr.stop(); qr.clear(); } } catch (_) {}
    qr = null; $('#scanner').classList.add('hidden');
    if (navigator.vibrate) navigator.vibrate(40);
    onCode(String(code).trim());
  };
  $('#manualForm').onsubmit = e => { e.preventDefault(); const v = $('#manualCode').value.trim(); if (v) finish(v); };
  const close = async () => { done = true; try { if (qr) { await qr.stop(); qr.clear(); } } catch (_) {} qr = null; $('#scanner').classList.add('hidden'); };
  $('#scanClose').onclick = close;
  // Open the photo picker first: iOS allows it only directly after a tap.
  $('#scanLabel').classList.toggle('hidden', !onLabel); $('#scanLabel').onclick = () => { onLabel(); close(); };
  if (!window.Html5Qrcode) { $('#scanHint').textContent = t("The camera scanner isn't available. Type the code below."); return; }
  try {
    const F = Html5QrcodeSupportedFormats;
    qr = new Html5Qrcode('reader', { formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.QR_CODE], verbose: false,
      experimentalFeatures: { useBarCodeDetectorIfSupported: true } });
    $('#scanHint').textContent = t('Point at the barcode on the tag');
    await qr.start({ facingMode: 'environment' }, { fps: 12, qrbox: (w, h) => ({ width: Math.min(w * .85, 340), height: Math.min(h * .35, 170) }), aspectRatio: window.innerHeight / window.innerWidth },
      text => finish(text), () => {});
  } catch (err) { $('#scanHint').textContent = t('Camera not available ({why}). Type the code below.', { why: err?.message || err }); }
}
const resultHTML = it => `<button type="button" class="result" data-id="${esc(it.id)}">${cardPhoto(it) ? `<img data-pid="${esc(cardPhoto(it))}" alt="">` : '<span class="noimg"></span>'}
  <span><b>${esc(show(it, 'name'))}</b><br><span class="muted small-text">${esc([show(it, 'status'), it.brand, sizeText(it.size || triedSizes(it).join(' / ')), it.productNo].filter(Boolean).join(', '))}</span></span></button>`;
function resultsSheet(title, code, list, onPick, extraHTML = '') {
  openSheet(title, `<div class="muted">${t('Code: {code}', { code: esc(code) })}</div>${extraHTML}
    ${list.length ? list.map(resultHTML).join('') : `<div class="summary">${t('Nothing in your closet has this code yet.')}</div>`}
    <form class="f" id="rsF"><label for="rsQ">${t('Find an item to link this tag to')}</label><input id="rsQ" autocomplete="off" placeholder="${t('Name or 6-digit product no.')}"></form><div id="rsR"></div>
    <button class="btn wide save" id="rsNew">${t('New item with this code')}</button>`, () => {
    const bind = root => $$('.result', root).forEach(r => r.onclick = () => onPick(S.byId.get(r.dataset.id)));
    bind($('#sheetBody'));
    $('#rsQ').oninput = () => { const v = $('#rsQ').value.trim(); const m = v ? findByCode(v).slice(0, 12) : [];
      $('#rsR').innerHTML = m.map(resultHTML).join(''); lazyImgs($('#rsR')); bind($('#rsR')); };
    $('#rsF').onsubmit = e => e.preventDefault();
    $('#rsNew').onclick = () => itemForm(null, { barcodes: [code], status: 'Tried', productNo: digitsOf(code).length <= 8 ? digitsOf(code) : '' });
  });
}
// Scan entry points — each does something different
function scanFind() {
  scan(t('Find in closet'), code => {
    const m = findByCode(code);
    const open = it => needsPicking(it) ? whichPiece(it, code) : showItem(it.id);
    if (m.length === 1) { open(m[0]); return linkedToast(m[0], code); }
    resultsSheet(t('Scan results'), code, m, open);
  }, scanLabel);
}
function scanLog() {
  scan(t('Scan to log a try-on'), code => {
    const m = findByCode(code);
    const act = it => openSheet(t('What you have'), summaryHTML(it) + `<div class="btnrow even"><button class="btn" id="lt">${t('Log try-on')}</button><button class="btn ghost" id="ln">${t('Add note')}</button></div>${it.status === 'Owned' ? `<button class="btn wide ghost pieceadd" id="la">${t('I have another one of this')}</button>` : ''}<button class="btn wide ghost pieceadd" id="lo">${t('Open item')}</button>`, () => {
      if ($('#la')) $('#la').onclick = () => pieceSheet(it);
      $('#lt').onclick = () => tryForm(it, code); $('#ln').onclick = () => noteForm(it); $('#lo').onclick = () => showItem(it.id);
      if (!(it.barcodes || []).includes(code) && digitsOf(code).length > 8) { it.barcodes = [...(it.barcodes || []), code]; saveItem(it); }
    });
    if (m.length === 1) { act(m[0]); return linkedToast(m[0], code); }
    // Picking an item also links the tag to it.
    const pick = it => { if ((it.barcodes || []).includes(code) || digitsOf(code).length <= 8 || confirm(t('Link this tag to {name}?', { name: show(it, 'name') }))) act(it); };
    resultsSheet(t('Which item is this?'), code, m, pick, m.length ? '' : `<p class="muted">${t('New tag. Pick the item it belongs to, and next time this tag finds it. Or add a new item.')}</p>`);
  }, scanLabel);
}

/* ---------- backup format: "CLOSET01" + u32 headerLen + header JSON + blobs ---------- */
async function exportBackup() {
  toast(t('Preparing backup…')); fillMarks();
  const items = (await getAll('items'));
  const photos = await getAll('photos');
  const parts = []; let off = 0; const meta = [];
  for (const p of photos) {
    const f = [off, p.full.size]; parts.push(p.full); off += p.full.size;
    const t = [off, p.thumb.size]; parts.push(p.thumb); off += p.thumb.size;
    meta.push({ id: p.id, time: p.time, caption: p.caption, full: f, thumb: t });
  }
  const header = new TextEncoder().encode(JSON.stringify({ v: 1, exported: new Date().toISOString(), items, photos: meta, tr: Lang.tr, labels: S.labels, models: S.models, marks: S.charts, marksFilled: S.filled, photoMarks: S.photoMarks }));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, header.length);
  const blob = new Blob([new TextEncoder().encode('CLOSET01'), len, header, ...parts], { type: 'application/octet-stream' });
  const name = `closet-backup-${today()}.closet`;
  const file = new File([blob], name, { type: 'application/octet-stream' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); } catch (e) { if (e.name === 'AbortError') return; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  await putOne('meta', { k: 'lastBackup', v: new Date().toISOString() }); renderMore();
}
async function importFile() {
  const [f] = await pickFiles();
  if (!f) return;
  const step = m => { $('#impStatus') && ($('#impStatus').textContent = m); };
  try {
    step(t('Reading {name} ({mb} MB)…', { name: f.name, mb: (f.size / 1048576).toFixed(1) })); toast(t('Importing…'));
    const buf = await f.arrayBuffer();
    if (buf.byteLength < 12 || new TextDecoder().decode(buf.slice(0, 8)) !== 'CLOSET01') throw new Error(t('"{name}" is not a closet file. Pick closet-import.closet.', { name: f.name }));
    const hl = new DataView(buf, 8, 4).getUint32(0);
    const h = JSON.parse(new TextDecoder().decode(buf.slice(12, 12 + hl)));
    const base = 12 + hl;
    let n = 0;
    for (let k = 0; k < h.photos.length; k += 25) {
      const ph = h.photos.slice(k, k + 25).map(p => ({ id: p.id, time: p.time, caption: p.caption,
        full: new Blob([buf.slice(base + p.full[0], base + p.full[0] + p.full[1])], { type: 'image/jpeg' }),
        thumb: new Blob([buf.slice(base + p.thumb[0], base + p.thumb[0] + p.thumb[1])], { type: 'image/jpeg' }) }));
      await putMany('photos', ph); n += ph.length;
      step(t('Saving photos… {n} of {total}', { n, total: h.photos.length }));
    }
    step(t('Saving items…'));
    await putMany('items', h.items);
    const words = mergeTranslations(h.tr); if (words) await saveTranslations();
    await loadAll(); if (h.photos.length) await loadCaps(true); await mergeLabels(h.labels); await mergeFilled(h.marksFilled); await mergeCharts(h.marks); const marked = await mergePhotoMarks(h.photoMarks); const models = await mergeModels(h.models), fixed = await applyFixes(h.fixes); fillMarks(); urlCache.clear();
    step(''); toast(h.fixes ? (fixed ? t('Corrected {n} items', { n: fixed }) : t('Nothing to correct')) : models && !h.items.length ? t('Added numbers and sizes for {n} products', { n: models }) : marked && !h.items.length && !words ? t('Checked {n} photos', { n: marked }) : h.items.length || !words ? t('Imported {n} items, {p} photos', { n: h.items.length, p: n }) : t('Added {n} Chinese names', { n: words })); setTab('closet');
  } catch (e) {
    step(t('Import failed: {why}', { why: e && e.message || e }));
    alert(t('Import failed: {why}', { why: e && e.message || e }));
  }
}

/* ---------- boot ---------- */
async function boot() {
  await openDB(); await loadAll(); fillMarks();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  $$('#tabs [data-tab]').forEach(b => b.onclick = () => b.dataset.tab === 'add' ? itemForm() : setTab(b.dataset.tab));
  $('#scanLog').onclick = scanLog;
  $('#scanFind').onclick = () => S.tab === 'tries' ? scanLog() : scanFind();
  let qt; $('#q').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { S.q = e.target.value.trim(); render(); }, 120); };
  $('#filters').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (e.target.closest('#openFilters')) return filterSheet(); if (!b) return;
    const g = b.dataset.g, v = b.dataset.v; S[g] = g !== 'cat' && S[g] === v ? 'All' : v; if (g === 'cat') S.type = 'All'; window.scrollTo(0, 0); render(); });
  $('#filters').addEventListener('click', e => { if (e.target.closest('#selStart')) startSelect(); });
  const openPhoto = e => { const p = e.target.closest('[data-photo]'); if (p) viewer(S.byId.get(p.closest('[data-of]').dataset.of), p.dataset.photo); return !!p; };
  $('#main').addEventListener('click', e => { if (S.sel) { const c = e.target.closest('.item'); if (c) pickCard(c); return; } if (openPhoto(e)) return; if (e.target.closest('#labelBar')) return labelsSheet(); const g = e.target.closest('[data-group]'); if (g) return groupSheet(g.dataset.group.split(' ')); const c = e.target.closest('[data-id]'); if (c) showItem(c.dataset.id); });
  $('#sheetBody').addEventListener('click', openPhoto);
  $('#sheetBack').onclick = () => leaveSheet(true);
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') leaveSheet(false); });
  $('#viewerClose').onclick = closeViewer;
  $('#saveOk').onclick = () => savePending(); $('#saveCancel').onclick = cancelPending;
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('#viewer').classList.contains('hidden')) closeViewer(); else if (!$('#sheet').classList.contains('hidden')) leaveSheet(true); });
  $('#eyeBtn').onclick = () => setShowPrivate(!S.showPrivate);
  $('#langBtn').onclick = () => switchLang(Lang.mode === 'zh' ? 'place' : 'zh');
  document.addEventListener('unitchange', () => sheetOpts.onUnit?.());
  applyStatic();
  setTab('closet');
  readPending(); window.addEventListener('online', readPending);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
