/* Closet — offline wardrobe app. All data lives in this device's IndexedDB. */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);
const STATUSES = ['Owned', 'Tried', 'Wishlist', 'Recycled'];
const CATS = ['Tops', 'Bottoms', 'Others'];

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
const S = { items: [], byId: new Map(), photoMeta: new Map(), labels: [], tab: 'closet', cat: 'All', status: 'All', sort: 'recent', brand: 'All', q: '' };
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
  if (!e.isIntersecting) return; const img = e.target; io.unobserve(img);
  img.src = await photoURL(img.dataset.pid, img.dataset.kind || 'thumb');
}), { rootMargin: '400px' });
function lazyImgs(root) { $$('img[data-pid]', root).forEach(i => io.observe(i)); }

async function loadAll() {
  S.items = await getAll('items');
  S.byId = new Map(S.items.map(i => [i.id, i]));
  mergeTranslations((await getOne('meta', 'tr'))?.v);
  S.items.forEach(indexItem);
  await loadLabels();
}
function indexItem(it) {
  const parts = [it.name, it.brand, it.productNo, it.color, it.size, it.type, it.material, it.comment, it.cat, it.status, it.location, it.gender,
    ...(it.barcodes || []), ...Object.entries(it.measurements || {}).flat(),
    ...(it.tries || []).flatMap(t => [t.size, t.color, t.note, t.barcode, t.date]),
    ...(it.notes || []).map(n => n.text), ...(it.photoCaptions || []), ...searchWords(it)];
  it._s = parts.filter(Boolean).join(' ').toLowerCase();
  it._t = it.updated || it.created || it.date || '';
}
const saveTranslations = () => putOne('meta', { k: 'tr', v: Lang.tr });
async function saveItem(it) {
  it.updated = new Date().toISOString();
  const clean = { ...it }; delete clean._s; delete clean._t;
  await putOne('items', clean);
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

/* ---------- helpers ---------- */
function coverId(it) { return (it.photoIds || [])[0] || (it.tries || []).flatMap(t => t.photoIds || [])[0]; }
function allPhotoIds(it) { return [...new Set([...(it.photoIds || []), ...(it.tries || []).flatMap(t => t.photoIds || []), ...(it.labelPhotoIds || [])])]; }
function triedSizes(it) { return [...new Set((it.tries || []).map(t => t.size).filter(Boolean))]; }
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), 2200); }
function brandURL(it) {
  const pn = (it.productNo || '').replace(/\D/g, '');
  if (/uniqlo/i.test(it.brand || '') && pn) return `https://www.uniqlo.com/us/en/search?q=${pn}`;
  if (it.url) return it.url;
  return `https://www.google.com/search?q=${encodeURIComponent([it.brand, it.name, it.productNo].filter(Boolean).join(' '))}`;
}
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
  return S.items.filter(it => it._s.includes(c.toLowerCase())).slice(0, 20);
}

/* ---------- views ---------- */
function setTab(tab) {
  S.tab = tab;
  $$('#tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#searchRow').classList.toggle('hidden', !(tab === 'closet' || tab === 'tries'));
  $('#filters').classList.toggle('hidden', tab !== 'closet');
  render();
}
function render() {
  if (S.tab === 'closet') return renderCloset();
  if (S.tab === 'tries') return renderTries();
  if (S.tab === 'more') return renderMore();
}
function filtered() {
  const terms = S.q.toLowerCase().split(/\s+/).filter(Boolean);
  let a = S.items.filter(it =>
    (S.cat === 'All' || it.cat === S.cat) &&
    (S.status === 'All' || it.status === S.status) &&
    (S.brand === 'All' || it.brand === S.brand) &&
    terms.every(t => it._s.includes(t)));
  const by = { recent: (x, y) => (y._t || '').localeCompare(x._t || ''), name: (x, y) => show(x, 'name').localeCompare(show(y, 'name')),
    brand: (x, y) => (x.brand || '').localeCompare(y.brand || '') || show(x, 'name').localeCompare(show(y, 'name')),
    price: (x, y) => (parseFloat(y.price) || 0) - (parseFloat(x.price) || 0) }[S.sort];
  return a.sort(by);
}
function renderFilters() {
  const brands = ['All', ...[...new Set(S.items.map(i => i.brand).filter(Boolean))].sort()];
  const chip = (grp, v, lbl = v) => `<button class="chip ${S[grp] === v ? 'on' : ''}" data-g="${grp}" data-v="${esc(v)}">${esc(lbl)}</button>`;
  $('#filters').innerHTML =
    ['All', ...CATS].map(c => chip('cat', c, t(c === 'All' ? 'All types' : c))).join('') +
    ['All', ...STATUSES].map(s => chip('status', s, t(s === 'All' ? 'Any status' : s))).join('') +
    `<span class="chip"><select id="brandSel">${brands.map(b => `<option ${b === S.brand ? 'selected' : ''} value="${esc(b)}">${b === 'All' ? t('All brands') : esc(b)}</option>`).join('')}</select></span>` +
    `<span class="chip"><select id="sortSel">${[['recent', 'Recent'], ['name', 'Name'], ['brand', 'Brand'], ['price', 'Price']].map(([v, l]) => `<option ${v === S.sort ? 'selected' : ''} value="${v}">${t('Sort: {by}', { by: t(l) })}</option>`).join('')}</select></span>`;
}
function cardHTML(it) {
  const pid = coverId(it); const n = allPhotoIds(it).length;
  const sub = [it.brand, it.size || triedSizes(it).join('/'), show(it, 'color')].filter(Boolean).join(' · ');
  return `<div class="card" data-id="${it.id}"><div class="ph">${pid ? `<img data-pid="${pid}" alt="">` : t('No photo')}
    <span class="badge ${esc(it.status)}">${esc(show(it, 'status'))}</span>${n > 1 ? `<span class="count">${n}</span>` : ''}</div>
    <div class="meta"><div class="nm">${esc(show(it, 'name') || t('(untitled)'))}</div><div class="sub">${esc(sub)}</div></div></div>`;
}
function renderCloset() {
  $('#viewTitle').textContent = t('Closet');
  renderFilters();
  const list = filtered();
  $('#countLabel').textContent = t('{n} of {total}', { n: list.length, total: S.items.length });
  const main = $('#main');
  if (!S.items.length) { main.innerHTML = labelBannerHTML() + `<div class="empty">${t('Your closet is empty.')}<br><br><button class="btn" id="goImport">${t('Import closet file')}</button></div>`; $('#goImport').onclick = () => setTab('more'); return; }
  main.innerHTML = labelBannerHTML() + (list.length ? `<div class="grid">${list.map(cardHTML).join('')}</div>` : `<div class="empty">${t('No matches.')}</div>`);
  lazyImgs(main);
}
function renderTries() {
  $('#viewTitle').textContent = t('Try-ons');
  const terms = S.q.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = [];
  S.items.forEach(it => (it.tries || []).forEach(t => {
    const s = (it._s + ' ' + [t.note, t.size, t.color].join(' ')).toLowerCase();
    if (terms.every(x => s.includes(x))) rows.push({ it, t });
  }));
  rows.sort((a, b) => (b.t.date || '').localeCompare(a.t.date || ''));
  $('#countLabel').textContent = t('{n} tries', { n: rows.length });
  let html = '', day = '';
  for (const { it, t: x } of rows) {
    const place = tryPlace(it, x), lang = langFor(place);
    const d = (x.date || '').slice(0, 10);
    if (d !== day) { day = d; html += `<div class="day">${esc(new Date(d + 'T12:00').toLocaleDateString(dateLocale(), { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }))}</div>`; }
    html += `<div class="try" data-id="${it.id}"><div class="row"><span class="t">${esc(valueIn(lang, 'name', it.name))}</span><span class="muted">${esc([x.size, valueIn(lang, 'color', x.color)].filter(Boolean).join(' · '))}</span></div>
      <div class="muted" style="font-size:12px">${esc([it.brand, money(x.price, place), (x.date || '').slice(11, 16)].filter(Boolean).join(' · '))}</div>
      ${x.note ? `<div class="note">${esc(showNote(x.note))}</div>` : ''}
      ${(x.photoIds || []).length ? `<div class="strip">${x.photoIds.map(p => `<img data-pid="${p}" alt="">`).join('')}</div>` : ''}</div>`;
  }
  $('#main').innerHTML = html || `<div class="empty">${t('No try-ons yet. Tap the scan button in a store.')}</div>`;
  lazyImgs($('#main'));
}
async function renderMore() {
  $('#viewTitle').textContent = t('More'); $('#countLabel').textContent = '';
  const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
  const lastBk = (await getOne('meta', 'lastBackup'))?.v;
  $('#main').innerHTML = `
    <div class="list">
      <div class="row"><span>${t('Items')}</span><span class="muted">${S.items.length}</span></div>
      <div class="row"><span>${t('Storage used')}</span><span class="muted">${est ? (est.usage / 1048576).toFixed(0) + ' MB' : '—'}</span></div>
      <div class="row"><span>${t('Protected from cleanup')}</span><span class="muted">${t(persisted ? 'Yes' : 'No — add to Home Screen')}</span></div>
      <div class="row"><span>${t('Last backup')}</span><span class="muted">${lastBk ? new Date(lastBk).toLocaleDateString(dateLocale()) : t('Never')}</span></div>
    </div>
    <div class="sect">${t('Language')}</div>
    <div class="btnrow" id="langRow">${[['place', 'By place'], ['zh', 'All Chinese']].map(([m, l]) => `<button class="chip ${Lang.mode === m ? 'on' : ''}" data-lang="${m}" aria-pressed="${Lang.mode === m}">${t(l)}</button>`).join('')}</div>
    <p class="muted">${t('By place shows each item in the language of where you tried or bought it: Chinese for Taiwan, English for the US.')}</p>
    <div class="btnrow"><button class="btn" id="bkBtn">${t('Back up closet')}</button><button class="btn ghost" id="impBtn">${t('Import / restore file')}</button></div>
    <div class="muted" id="impStatus" style="min-height:1.4em"></div>
    <p class="muted">${t("Everything is stored only on this device. Back up regularly and keep the file in iCloud Drive or Files. Importing a file merges it into your closet; items with the same ID are replaced by the file's version.")}</p>
    <div class="btnrow"><button class="btn ghost" id="scanUq">${t('Scan tag → open on Uniqlo')}</button></div>`;
  $('#bkBtn').onclick = exportBackup;
  $('#impBtn').onclick = importFile;
  $$('#langRow [data-lang]').forEach(b => b.onclick = () => switchLang(b.dataset.lang));
  $('#scanUq').onclick = () => scan(t('Scan → Uniqlo page'), code => {
    const m = findByCode(code); const it = m[0];
    if (it && it.productNo) location.href = brandURL(it);
    else openSheet(t('Open on Uniqlo'), `<div class="summary">${t("Code {code} isn't linked to an item yet. Type the 6-digit product number printed above the color code on the tag (e.g. 251-485303).", { code: esc(code) })}</div>
      <form class="f" id="pnF"><label>${t('Product number')}</label><input id="pn" inputmode="numeric"><div class="btnrow"><button class="btn">${t('Open')}</button></div></form>`, () => {
      $('#pnF').onsubmit = e => { e.preventDefault(); location.href = `https://www.uniqlo.com/us/en/search?q=${digitsOf($('#pn').value)}`; };
    });
  });
}

function switchLang(mode) {
  setLangMode(mode); render();
}

/* ---------- sheet ---------- */
function openSheet(title, html, after, action) {
  $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html;
  $('#sheetAction').innerHTML = action || '';
  $('#sheet').classList.remove('hidden'); $('#sheet .sheet-card').scrollTop = 0;
  after && after(); lazyImgs($('#sheetBody'));
}
function closeSheet() { $('#sheet').classList.add('hidden'); render(); }

function summaryHTML(it) {
  const tries = it.tries || [];
  const lang = itemLang(it);
  const lines = tries.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 6)
    .map(x => `<div style="margin-top:4px"><b>${esc(x.size || '?')}</b>${x.color ? ' · ' + esc(valueIn(lang, 'color', x.color)) : ''} <span class="muted">${esc((x.date || '').slice(0, 10))}</span>${x.note ? ' — ' + esc(showNote(x.note)) : ''}</div>`).join('');
  const notes = (it.notes || []).slice(-3).map(n => `<div style="margin-top:4px">📝 ${esc(showNote(n.text))} <span class="muted">${esc((n.date || '').slice(0, 10))}</span></div>`).join('');
  const pid = coverId(it);
  return `<div class="summary">${pid ? `<img data-pid="${pid}" style="float:right;width:64px;height:84px;object-fit:cover;border-radius:8px;margin-left:8px" alt="">` : ''}
    <div class="t">${esc(show(it, 'name'))}</div>
    <div class="muted">${esc([show(it, 'status'), it.brand, it.productNo && '#' + it.productNo, it.size && tIn(lang, 'size {size}', { size: it.size })].filter(Boolean).join(' · '))}</div>
    ${it.comment ? `<div style="margin-top:6px">${esc(showNote(it.comment))}</div>` : ''}
    ${lines ? `<div style="margin-top:8px" class="muted">${tIn(lang, 'Tried before:')}</div>${lines}` : ''}${notes}<div style="clear:both"></div></div>`;
}

function showItem(id) {
  const it = S.byId.get(id); if (!it) return;
  const pids = allPhotoIds(it);
  const m = it.measurements || {};
  const lang = itemLang(it), place = placeOf(it), label = k => tIn(lang, k);
  const kv = [[label('Status'), [show(it, 'status'), show(it, 'location')].filter(Boolean).join(' · ')], [label('Tried / bought in'), label(PLACES[place])], [label('Brand'), it.brand], [label('Product no.'), it.productNo], [label('Type'), show(it, 'type')],
    [label('Size'), it.size], [label('Color'), show(it, 'color')], [label('Price'), money(it.price, place)], [label('Material'), show(it, 'material')], [label('Gender'), show(it, 'gender')], [label('Date'), it.date],
    ...Object.entries(m).map(([k, v]) => [valueIn(lang, 'measure', k), v]), [label('Tag codes'), (it.barcodes || []).join(', ')]].filter(([, v]) => v);
  const tries = (it.tries || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  openSheet(show(it, 'cat') || t('Item'), `
    ${pids.length ? `<div class="hero">${pids.map(p => `<img data-pid="${p}" data-kind="full" alt="">`).join('')}</div>` : ''}
    <div class="dt">${esc(show(it, 'name'))}</div>
    ${it.comment ? `<div class="note">${esc(showNote(it.comment))}</div>` : ''}
    <div class="btnrow">
      <button class="btn small" id="aNote">${t('Add note')}</button>
      <button class="btn small" id="aTry">${t('Log try-on')}</button>
      <button class="btn small ghost" id="aPhoto">${t('Add photos')}</button>
      <button class="btn small ghost" id="aLink">${t('Scan to link tag')}</button>
      <a class="btn small ghost" href="${esc(brandURL(it))}" target="_blank" rel="noopener" style="text-decoration:none">${/uniqlo/i.test(it.brand || '') ? t('Uniqlo page') : t('Look up')}</a>
    </div>
    <dl class="kv">${kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${tries.length ? `<div class="sect">${t('Try-ons ({n})', { n: tries.length })}</div>` + tries.map(x => `<div class="try"><div class="row"><span class="t">${esc(x.size || '')} ${esc(valueIn(langFor(tryPlace(it, x)), 'color', x.color))}</span><span class="muted">${esc((x.date || '').slice(0, 10))}</span></div>
      ${x.note ? `<div class="note">${esc(showNote(x.note))}</div>` : ''}${(x.photoIds || []).length ? `<div class="strip">${x.photoIds.map(p => `<img data-pid="${p}" alt="">`).join('')}</div>` : ''}</div>`).join('') : ''}
    ${(it.notes || []).length ? `<div class="sect">${t('Notes')}</div>` + it.notes.slice().reverse().map(n => `<div class="try"><div class="muted" style="font-size:12px">${esc((n.date || '').slice(0, 10))}</div><div class="note">${esc(showNote(n.text))}</div></div>`).join('') : ''}
    <div class="btnrow"><button class="btn ghost small" id="aDel" style="color:var(--recycled)">${t('Delete item')}</button></div>
  `, () => {
    $('#aNote').onclick = () => noteForm(it);
    $('#aTry').onclick = () => tryForm(it);
    $('#aPhoto').onclick = async () => { const f = await pickPhotos(); if (!f.length) return; toast(t('Saving photos…')); it.photoIds = [...(await addPhotos(f)), ...(it.photoIds || [])]; await saveItem(it); showItem(it.id); };
    $('#aLink').onclick = () => scan(t('Link a tag to this item'), async code => { it.barcodes = [...new Set([...(it.barcodes || []), code])]; await saveItem(it); toast(t('Tag linked')); showItem(it.id); });
    $('#aDel').onclick = async () => { if (!confirm(t('Delete this item? Its photos stay in backups until the next backup.'))) return; await delOne('items', it.id); S.items = S.items.filter(x => x.id !== it.id); S.byId.delete(it.id); closeSheet(); };
    $$('#sheetBody img[data-pid]').forEach(img => img.onclick = async () => { viewer(await photoURL(img.dataset.pid, 'full')); });
  }, `<button class="textbtn" id="aEdit">${t('Edit')}</button>`);
  $('#aEdit').onclick = () => itemForm(it);
}
function viewer(src, cap = '') { $('#viewerImg').src = src; $('#viewerCap').textContent = cap; $('#viewer').classList.remove('hidden'); }

/* ---------- forms ---------- */
function noteForm(it) {
  openSheet(t('Add note'), summaryHTML(it) + `<form class="f" id="nf"><label>${t('Note')}</label><textarea id="nt" placeholder="${t('What do you think of it?')}"></textarea>
    <div class="btnrow"><button class="btn">${t('Save note')}</button></div></form>`, () => {
    $('#nt').focus();
    $('#nf').onsubmit = async e => { e.preventDefault(); const text = $('#nt').value.trim(); if (!text) return;
      it.notes = [...(it.notes || []), { id: uid(), date: new Date().toISOString(), text }]; await saveItem(it); toast(t('Note saved')); showItem(it.id); };
  });
}
function tryForm(it, code = '') {
  let pids = [];
  const last = (it.tries || []).slice(-1)[0] || {};
  openSheet(t('Log try-on'), summaryHTML(it) + `<form class="f" id="tf">
    <div class="two"><div><label>${t('Size tried')}</label><input id="ts" value="" placeholder="${esc(last.size || 'M')}"></div><div><label>${t('Color')}</label><input id="tc" value="${esc(last.color || it.color || '')}"></div></div>
    <div class="two"><div><label>${t('Price')}</label><input id="tp" inputmode="decimal" value="${esc(last.price || it.price || '')}"></div><div><label>${t('Tag code')}</label><input id="tb" value="${esc(code)}"></div></div>
    <label>${t('How did it fit?')}</label><textarea id="tn" placeholder="${t('fit, length, fabric, verdict…')}"></textarea>
    <div class="btnrow"><button type="button" class="btn ghost small" id="tph">${t('Add photos')}</button></div><div class="thumbs" id="tthumbs"></div>
    <label>${t('Tried in')}</label><select id="tpl">${placeOptions(herePlace())}</select>
    <label>${t('Status')}</label><select id="tst">${STATUSES.map(s => `<option value="${s}" ${s === (it.status || 'Tried') ? 'selected' : ''}>${t(s)}</option>`).join('')}</select>
    <div class="btnrow"><button class="btn">${t('Save try-on')}</button></div></form>`, () => {
    $('#tph').onclick = async () => { const f = await pickPhotos(); if (!f.length) return; toast(t('Saving photos…')); pids.push(...await addPhotos(f));
      $('#tthumbs').innerHTML = pids.map(p => `<img data-pid="${p}" alt="">`).join(''); lazyImgs($('#tthumbs')); };
    $('#tf').onsubmit = async e => { e.preventDefault();
      const x = { id: uid(), date: new Date().toISOString(), place: $('#tpl').value, size: $('#ts').value.trim(), color: $('#tc').value.trim(), price: $('#tp').value.trim(), barcode: $('#tb').value.trim(), note: $('#tn').value.trim(), photoIds: pids };
      it.tries = [...(it.tries || []), x]; it.status = $('#tst').value;
      if (x.barcode) it.barcodes = [...new Set([...(it.barcodes || []), x.barcode])];
      await saveItem(it); toast(t('Try-on saved')); showItem(it.id); };
  });
}
// draft: a photographed label waiting to become this item (label.js)
function itemForm(it = null, preset = {}, draft = null) {
  const isNew = !it; it = it || { id: 'i' + uid(), created: new Date().toISOString(), status: 'Owned', cat: 'Tops', ...preset };
  const m = it.measurements || {}, place = isNew ? it.place || herePlace() : placeOf(it);
  const mText = Object.entries(m).map(([k, v]) => `${k}: ${v}`).join('\n');
  const oldPids = isNew ? [] : it.photoIds || [], pids = isNew ? [...(it.photoIds || [])] : [];
  let labelIds = [...(draft ? draft.photoIds : it.labelPhotoIds || [])];
  const opt = (arr, v) => arr.map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${t(x)}</option>`).join('');
  openSheet(t(isNew ? 'Add item' : 'Edit item'), `<form class="f" id="if">
    <div class="btnrow">${isNew ? `<button type="button" class="btn ghost small" id="iScan">${t('Scan tag')}</button>` : ''}<button type="button" class="btn ghost small" id="iLabel">${t('Photograph label')}</button></div>
    <div id="iLabels"></div><div id="iExist"></div>
    <label>${t('Name')}</label><input id="iName" required value="${esc(it.name || '')}">
    <label>${t('Name in the other language (optional)')}</label><input id="iName2" value="${esc(draft?.name2 || otherName(it.name || ''))}" placeholder="${t('中文名稱 or English name')}">
    <label>${t('Tried / bought in')}</label><select id="iPlace">${placeOptions(place)}</select>
    <div class="two"><div><label>${t('Category')}</label><select id="iCat">${opt(CATS, it.cat)}</select></div><div><label>${t('Status')}</label><select id="iSt">${opt(STATUSES, it.status)}</select></div></div>
    <div class="two"><div><label>${t('Brand')}</label><input id="iBrand" list="brands" value="${esc(it.brand || '')}"></div><div><label>${t('Product no.')}</label><input id="iPn" value="${esc(it.productNo || '')}"></div></div>
    <div class="two"><div><label>${t('Size')}</label><input id="iSize" value="${esc(it.size || '')}"></div><div><label>${t('Color')}</label><input id="iColor" value="${esc(it.color || '')}"></div></div>
    <div class="two"><div><label>${t('Price')}</label><input id="iPrice" inputmode="decimal" value="${esc(it.price || '')}"></div><div><label>${t('Where')}</label><input id="iLoc" value="${esc(it.location || '')}" placeholder="${t('Home / US')}"></div></div>
    <div class="two"><div><label>${t('Type')}</label><input id="iType" value="${esc(it.type || '')}"></div><div><label>${t('Date')}</label><input id="iDate" type="date" value="${esc(it.date || '')}"></div></div>
    <label>${t('Material')}</label><input id="iMat" value="${esc(it.material || '')}">
    <label>${t('Comment')}</label><textarea id="iCom">${esc(it.comment || '')}</textarea>
    <label>${t('Measurements (one per line, e.g. 身長: 64)')}</label><textarea id="iMeas">${esc(mText)}</textarea>
    <label>${t('Tag codes (comma separated)')}</label><input id="iBc" value="${esc((it.barcodes || []).join(', '))}">
    <label>${t('Link')}</label><input id="iUrl" value="${esc(it.url || '')}">
    <div class="btnrow"><button type="button" class="btn ghost small" id="iPh">${t('Add photos')}</button></div><div class="thumbs" id="ithumbs"></div>
    <div class="btnrow"><button class="btn">${t('Save')}</button></div>
    <datalist id="brands">${[...new Set(S.items.map(i => i.brand).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join('')}</datalist></form>`, () => {
    const read = () => {
      const meas = {}; $('#iMeas').value.split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) meas[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
      return { name: $('#iName').value.trim(), cat: $('#iCat').value, status: $('#iSt').value, brand: $('#iBrand').value.trim(), productNo: $('#iPn').value.trim(),
        size: $('#iSize').value.trim(), color: $('#iColor').value.trim(), price: $('#iPrice').value.trim(), location: $('#iLoc').value.trim(), type: $('#iType').value.trim(),
        date: $('#iDate').value, material: $('#iMat').value.trim(), comment: $('#iCom').value.trim(), measurements: meas, url: $('#iUrl').value.trim(),
        barcodes: $('#iBc').value.split(',').map(s => s.trim()).filter(Boolean), photoIds: [...pids, ...oldPids],
        ...(isNew || $('#iPlace').value !== place ? { place: $('#iPlace').value } : {}) };
    };
    // Keep what's typed for a label, so it can be finished later.
    const keepDraft = () => { if (!draft || !S.labels.includes(draft)) return; draft.fields = { ...draft.fields, ...read() }; draft.name2 = $('#iName2').value.trim(); return saveLabels(); };
    $('#if').oninput = keepDraft;
    const drawPhotos = () => { $('#ithumbs').innerHTML = pids.map(p => `<img data-pid="${p}" alt="">`).join(''); lazyImgs($('#ithumbs')); };
    const drawLabels = () => { $('#iLabels').innerHTML = labelStripHTML(labelIds) + (draft ? `<p class="muted">${t('Copy the brand, size, material and product number from the label. Tap a photo to enlarge it. Uniqlo labels show the 6-digit product number.')}</p>` : ''); bindZoom($('#iLabels')); };
    drawPhotos(); drawLabels();
    $('#iPh').onclick = async () => { const f = await pickPhotos(); if (!f.length) return; toast(t('Saving photos…')); pids.push(...await addPhotos(f)); drawPhotos(); await keepDraft(); };
    const addLabel = async () => {
      const ids = await takeLabelPhotos(); if (!ids.length) return;
      labelIds.push(...ids);
      if (isNew && !draft) draft = await newLabelDraft(labelIds); else if (draft) draft.photoIds = labelIds;
      await keepDraft(); drawLabels(); showExisting(sameProduct($('#iPn').value));
    };
    $('#iLabel').onclick = addLabel;
    const sameProduct = no => { const d = digitsOf(no); return d.length < 6 ? [] : S.items.filter(x => x.id !== it.id && digitsOf(x.productNo).slice(-6) === d.slice(-6)); };
    const showExisting = ex => {
      $('#iExist').innerHTML = ex.length ? `<div class="summary warn"><b>${t('You already have this:')}</b></div>` + ex.slice(0, 3).map(e => `<div data-open="${e.id}">${summaryHTML(e)}</div>${draft ? `<div class="btnrow"><button type="button" class="btn small" data-attach="${e.id}">${t('Add label to this item')}</button></div>` : ''}`).join('') + `<p class="muted">${t('Tap one to open it, or keep filling in to add a new item.')}</p>` : '';
      $$('#iExist [data-open]').forEach(d => d.onclick = () => showItem(d.dataset.open)); lazyImgs($('#iExist'));
      $$('#iExist [data-attach]').forEach(b => b.onclick = () => addLabelTo(S.byId.get(b.dataset.attach), draft));
    };
    if (isNew) {
      $('#iPn').onchange = () => showExisting(sameProduct($('#iPn').value));
      showExisting(sameProduct(it.productNo));
      $('#iScan').onclick = () => scan(t('Scan tag for new item'), code => {
        $('#iBc').value = [$('#iBc').value, code].filter(Boolean).join(', ');
        if (digitsOf(code).length <= 8) $('#iPn').value = digitsOf(code);
        keepDraft(); showExisting(findByCode(code));
      }, addLabel);
    }
    $('#if').onsubmit = async e => { e.preventDefault();
      Object.assign(it, read()); if (labelIds.length) it.labelPhotoIds = labelIds;
      setOtherName(it.name, $('#iName2').value.trim()); await saveTranslations();
      await saveItem(it); if (draft) await removeLabelDraft(draft); toast(t('Saved')); showItem(it.id); };
  });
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
  if (!window.Html5Qrcode) { $('#scanHint').textContent = t('Camera scanner unavailable — type the code below.'); return; }
  try {
    const F = Html5QrcodeSupportedFormats;
    qr = new Html5Qrcode('reader', { formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.QR_CODE], verbose: false,
      experimentalFeatures: { useBarCodeDetectorIfSupported: true } });
    $('#scanHint').textContent = t('Point at the barcode on the tag');
    await qr.start({ facingMode: 'environment' }, { fps: 12, qrbox: (w, h) => ({ width: Math.min(w * .85, 340), height: Math.min(h * .35, 170) }), aspectRatio: window.innerHeight / window.innerWidth },
      text => finish(text), () => {});
  } catch (err) { $('#scanHint').textContent = t('Camera not available ({why}). Type the code below.', { why: err?.message || err }); }
}
function resultsSheet(title, code, list, onPick, extraHTML = '') {
  openSheet(title, `<div class="muted">${t('Code: {code}', { code: esc(code) })}</div>${extraHTML}
    ${list.length ? list.map(it => `<div class="result" data-id="${it.id}">${coverId(it) ? `<img data-pid="${coverId(it)}" alt="">` : '<div class="noimg"></div>'}
      <div><div style="font-weight:600">${esc(show(it, 'name'))}</div><div class="muted" style="font-size:12px">${esc([show(it, 'status'), it.brand, it.productNo, triedSizes(it).join('/') || it.size].filter(Boolean).join(' · '))}</div></div></div>`).join('')
      : `<div class="summary">${t('Nothing in your closet matches yet.')}</div>`}
    <form class="f" id="rsF"><label>${t('Search your closet to link this tag')}</label><input id="rsQ" placeholder="${t('name or 6-digit product no.')}"></form><div id="rsR"></div>
    <div class="btnrow"><button class="btn" id="rsNew">${t('New item with this code')}</button></div>`, () => {
    const bind = root => $$('.result', root).forEach(r => r.onclick = () => onPick(S.byId.get(r.dataset.id)));
    bind($('#sheetBody'));
    $('#rsQ').oninput = () => { const v = $('#rsQ').value.trim(); const m = v ? findByCode(v).slice(0, 12) : [];
      $('#rsR').innerHTML = m.map(it => `<div class="result" data-id="${it.id}">${coverId(it) ? `<img data-pid="${coverId(it)}" alt="">` : '<div class="noimg"></div>'}<div><div style="font-weight:600">${esc(show(it, 'name'))}</div><div class="muted" style="font-size:12px">${esc([it.brand, it.productNo].filter(Boolean).join(' · '))}</div></div></div>`).join('');
      lazyImgs($('#rsR')); bind($('#rsR')); };
    $('#rsF').onsubmit = e => e.preventDefault();
    $('#rsNew').onclick = () => itemForm(null, { barcodes: [code], status: 'Tried', productNo: digitsOf(code).length <= 8 ? digitsOf(code) : '' });
  });
}
// Scan entry points — each does something different
function scanFind() {
  scan(t('Find in closet'), code => {
    const m = findByCode(code);
    if (m.length === 1) return showItem(m[0].id);
    resultsSheet(t('Scan results'), code, m, it => showItem(it.id));
  }, scanLabel);
}
function scanLog() {
  scan(t('Scan tag to log try-on / note'), code => {
    const m = findByCode(code);
    const act = it => openSheet(t('What you have'), summaryHTML(it) + `<div class="btnrow"><button class="btn" id="lt">${t('Log try-on')}</button><button class="btn ghost" id="ln">${t('Add note')}</button><button class="btn ghost" id="lo">${t('Open item')}</button></div>`, () => {
      $('#lt').onclick = () => tryForm(it, code); $('#ln').onclick = () => noteForm(it); $('#lo').onclick = () => showItem(it.id);
      if (!(it.barcodes || []).includes(code) && digitsOf(code).length > 8) { it.barcodes = [...(it.barcodes || []), code]; saveItem(it); }
    });
    if (m.length === 1) return act(m[0]);
    resultsSheet(t('Which item is this?'), code, m, act, m.length ? '' : `<p class="muted">${t("New tag. Pick the item it belongs to (it'll remember this code) or create a new one.")}</p>`);
  }, scanLabel);
}

/* ---------- backup format: "CLOSET01" + u32 headerLen + header JSON + blobs ---------- */
async function exportBackup() {
  toast(t('Preparing backup…'));
  const items = (await getAll('items'));
  const photos = await getAll('photos');
  const parts = []; let off = 0; const meta = [];
  for (const p of photos) {
    const f = [off, p.full.size]; parts.push(p.full); off += p.full.size;
    const t = [off, p.thumb.size]; parts.push(p.thumb); off += p.thumb.size;
    meta.push({ id: p.id, time: p.time, caption: p.caption, full: f, thumb: t });
  }
  const header = new TextEncoder().encode(JSON.stringify({ v: 1, exported: new Date().toISOString(), items, photos: meta, tr: Lang.tr, labels: S.labels }));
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
    await loadAll(); await mergeLabels(h.labels); urlCache.clear();
    step(''); toast(h.items.length || !words ? t('Imported {n} items, {p} photos', { n: h.items.length, p: n }) : t('Added {n} translations', { n: words })); setTab('closet');
  } catch (e) {
    step(t('Import failed: {why}', { why: e && e.message || e }));
    alert(t('Import failed: {why}', { why: e && e.message || e }));
  }
}

/* ---------- boot ---------- */
async function boot() {
  await openDB(); await loadAll();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  $$('#tabs [data-tab]').forEach(b => b.onclick = () => b.dataset.tab === 'add' ? itemForm() : setTab(b.dataset.tab));
  $('#scanLog').onclick = scanLog;
  $('#scanFind').onclick = () => S.tab === 'tries' ? scanLog() : scanFind();
  let qt; $('#q').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { S.q = e.target.value.trim(); render(); }, 120); };
  $('#filters').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; S[b.dataset.g] = b.dataset.v; render(); });
  $('#filters').addEventListener('change', e => { if (e.target.id === 'brandSel') S.brand = e.target.value; if (e.target.id === 'sortSel') S.sort = e.target.value; render(); });
  $('#main').addEventListener('click', e => { if (e.target.closest('#labelBar')) return labelsSheet(); const c = e.target.closest('[data-id]'); if (c) showItem(c.dataset.id); });
  $('#sheetBack').onclick = closeSheet;
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  $('#viewerClose').onclick = () => $('#viewer').classList.add('hidden');
  $('#viewer').addEventListener('click', e => { if (e.target.id === 'viewer') $('#viewer').classList.add('hidden'); });
  $('#langBtn').onclick = () => switchLang(Lang.mode === 'zh' ? 'place' : 'zh');
  applyStatic();
  setTab('closet');
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
