/* Faster editing: changing several items at once, renaming a location everywhere, tapping a detail to edit it, and editing notes.
   Changes to many items go through changeItems, which can take them all back. They leave "updated" alone, like corrections from a
   file do, so the list keeps its order while it is being tidied. */
'use strict';
const PENCIL = '<svg class="pencil" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/></svg>';
const nItems = n => n === 1 ? t('1 item') : t('{n} items', { n });
const nPieces = n => n === 1 ? t('1 piece') : t('{n} pieces', { n });

// Puts saved copies back into the live items, which open pages may be holding.
function restoreItems(copies) {
  copies.forEach(c => { const it = S.byId.get(c.id); if (!it) return; Object.keys(it).forEach(k => delete it[k]); Object.assign(it, structuredClone(c)); indexItem(it); });
}
// change(it) edits one item. Everything is saved together or not at all. Returns the items that changed, as they were before.
async function changeItems(items, change) {
  const before = [], after = [];
  for (const it of items) {
    const was = structuredClone(storedItem(it)); it.place = placeOf(it); change(it); keepReturned(it);
    if (JSON.stringify({ ...was, place: it.place }) === JSON.stringify(storedItem(it)) && placeOf(was) === it.place) restoreItems([was]); else { before.push(was); after.push(it); }
  }
  try { if (after.length) await putMany('items', after.map(storedItem)); } catch (e) { restoreItems(before); throw e; }
  after.forEach(indexItem);
  return before;
}
function toastUndo(text, before, undone) {
  toast(text); if (!before.length) return;
  const b = document.createElement('button'); b.type = 'button'; b.textContent = t('Undo');
  b.onclick = async () => {
    b.disabled = true;
    try { await putMany('items', before.filter(c => S.byId.has(c.id))); } catch (e) { console.error(e); return toast(t("Couldn't save. Try again.")); }
    restoreItems(before); undone?.(); render(); toast(t('Change undone'));
  };
  const box = $('#toast'); box.append(b); box.classList.add('act');
  clearTimeout(toast.h); toast.h = setTimeout(() => box.classList.add('hidden'), 10000);
}

/* ---------- selecting on the closet page ---------- */
const selectChipHTML = () => S.sel || !S.items.length ? '' : `<button class="chip" id="selStart"><span>${t('Select')}</span></button>`;
function startSelect() { S.review = 'All'; S.sel = new Set(); render(); }
function endSelect() { S.sel = null; render(); }
const cardIds = card => card.dataset.group ? card.dataset.group.split(' ') : [card.dataset.id];
function pickCard(card) {
  const ids = cardIds(card), all = ids.every(id => S.sel.has(id));
  ids.forEach(id => all ? S.sel.delete(id) : S.sel.add(id)); drawSelection();
}
function drawSelection() {
  const on = !!S.sel && S.tab === 'closet';
  document.documentElement.classList.toggle('selecting', on); $('#selBar').classList.toggle('hidden', !on);
  if (!on) return;
  [...S.sel].forEach(id => S.byId.has(id) || S.sel.delete(id));
  $$('#main .item').forEach(c => { const yes = cardIds(c).every(id => S.sel.has(id)); c.classList.toggle('sel', yes); c.setAttribute('aria-pressed', yes); });
  const shown = filtered(), all = shown.length > 0 && shown.every(it => S.sel.has(it.id));
  $('#selText').textContent = S.sel.size ? t('{n} selected', { n: S.sel.size }) : t('Tap items to select');
  $('#selAll').textContent = t(all ? 'Unselect all' : 'Select all'); $('#selAll').disabled = !shown.length;
  $('#selAll').onclick = () => { shown.forEach(it => all ? S.sel.delete(it.id) : S.sel.add(it.id)); drawSelection(); };
  $('#selCancel').onclick = endSelect;
  $('#selEdit').disabled = !S.sel.size; $('#selEdit').onclick = () => bulkSheet([...S.sel]);
}

/* ---------- changing the selected items ----------
   Every box starts as "keep". Only what the user picks or types is written. */
const BULK_TEXT = [['brand', 'Brand', 'list="bBrands" autocomplete="off"'], ['price', 'Price', 'autocomplete="off"'], ['material', 'Material', 'autocomplete="off"'], ['date', 'Date', 'type="date"']];
function bulkSheet(ids, back = null) {
  const items = ids.map(id => S.byId.get(id)).filter(Boolean); if (!items.length) return;
  const common = f => { const v = [...new Set(items.map(it => f(it) || ''))]; return v.length === 1 ? v[0] : null; };
  const was = { status: common(it => it.status), cat: common(it => it.cat), place: common(placeOf) }, to = { ...was };
  const here = common(it => locsOf(it).length > 1 ? '\n' : locKey(it.location)) === null ? null : common(it => locsOf(it).join('\n'));
  const names = items.slice(0, 4).map(it => show(it, 'name') || t('Untitled')).join(', ');
  let clear = false;
  openSheet(t('Change {what}', { what: nItems(items.length) }), `<p class="muted small-text hint">${esc(names)}${items.length > 4 ? ' ' + t('and {n} more', { n: items.length - 4 }) : ''}. ${t('Only what you change here is saved.')}</p>
    <form class="f" id="bF">
    <label for="bLoc">${t('Where it is now')}</label><div class="picks places" id="bLocs">${locList().map(locChipHTML).join('')}</div>
    <input id="bLoc" class="below" autocomplete="off" placeholder="${esc(here ? locText(here.split('\n')[0]) : here === '' ? t('Type a place') : t('Different, keep as they are'))}">
    <button type="button" class="textbtn" id="bClear" aria-pressed="false">${t('Clear location')}</button>
    <span class="lbl">${t('Status')}</span>${segHTML('bStatus', STATUSES, was.status)}
    <span class="lbl">${t('Category')}</span>${segHTML('bCat', CATS, was.cat)}
    <div id="bTypeBox"><label for="bType">${t('Type')}</label><select id="bType"></select></div>
    <span class="lbl">${t('Tried / bought in')}</span>${placeSeg('bPlace', was.place)}
    <div class="two">${BULK_TEXT.map(([k, l, attrs]) => `<div><label for="b_${k}">${t(l)}</label><input id="b_${k}" ${attrs} placeholder="${esc(common(it => it[k]) ?? t('Different'))}"></div>`).join('')}</div>
    <datalist id="bBrands">${brandList().map(b => `<option value="${esc(b.name)}">`).join('')}</datalist>
    <button class="btn wide save">${t('Save {what}', { what: nItems(items.length) })}</button></form>`, () => {
    const touch = () => { sheetOpts.dirty = true; };
    const drawLoc = () => {
      $$('#bLocs button').forEach(b => { const on = locKey(b.dataset.v) === locKey($('#bLoc').value); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('#bClear').classList.toggle('picked', clear); $('#bClear').setAttribute('aria-pressed', clear);
    };
    $$('#bLocs button').forEach(b => b.onclick = () => { $('#bLoc').value = b.classList.contains('on') ? '' : b.dataset.v; clear = false; touch(); drawLoc(); });
    $('#bLoc').oninput = () => { clear = false; drawLoc(); };
    $('#bClear').onclick = () => { clear = !clear; $('#bLoc').value = ''; touch(); drawLoc(); };
    // Types belong to a category, so there is nothing to pick from while the items are in different ones.
    const drawType = () => { $('#bTypeBox').classList.toggle('hidden', !to.cat); $('#bType').innerHTML = `<option value="keep" selected>${t('Keep as is')}</option>` + (to.cat ? typeOptionsHTML(to.cat, null) : ''); };
    // Tapping the choice again takes it back.
    const seg = (id, k, after) => bindSeg(id, v => { to[k] = to[k] === v ? was[k] : v; setSeg(id, to[k]); touch(); after?.(); });
    seg('bStatus', 'status'); seg('bCat', 'cat', drawType); seg('bPlace', 'place'); drawType(); drawLoc();
    $('#bF').onsubmit = async e => { e.preventDefault();
      const loc = $('#bLoc').value.trim(), type = $('#bType').value, text = BULK_TEXT.map(([k]) => [k, $('#b_' + k).value.trim()]).filter(([, v]) => v);
      const button = $('#bF .save'); button.disabled = true;
      try {
        const before = await changeItems(items, it => {
          if (loc || clear) setLocation(it, loc);
          if (to.status !== was.status) it.status = to.status;
          if (to.cat !== was.cat && it.cat !== to.cat) { it.cat = to.cat; if (it.type && !TYPES[to.cat].includes(it.type)) it.type = ''; }
          if (type !== 'keep' && (type || it.type)) it.type = type;
          if (to.place !== was.place) it.place = to.place;
          text.forEach(([k, v]) => { it[k] = v; });
        });
        S.sel = null; sheetOpts.dirty = false; closeSheet();
        toastUndo(before.length ? t('Changed {what}', { what: nItems(before.length) }) : t('Nothing to change'), before);
      } catch (err) { console.error(err); button.disabled = false; toast(t("Couldn't save. Try again.")); }
    };
  }, { form: true, back, action: saveAction('bF') });
}

/* ---------- renaming a location ----------
   Giving a location the name of another one joins the two. */
const locChipHTML = e => `<button type="button" class="chip" data-v="${esc(locText(e.name))}"><span>${esc(locText(e.name))}</span><span class="n">${e.n}</span></button>`;
async function renameLoc(k, name) {
  const at = s => locKey(s) === k ? name : s;
  return changeItems(S.items.filter(it => locsOf(it).some(l => locKey(l) === k)), it => {
    it.location = at(it.location); it.pieces?.forEach(p => { if (p.location) p.location = at(p.location); });
    if (!hasPieces(it)) return;
    it.pieces = joinSame(it.pieces);
    it.location = new Set(it.pieces.map(p => locKey(p.location))).size === 1 ? it.pieces[0].location : '';
  });
}
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
function placeRowsHTML() {
  const list = locList(), none = S.items.filter(it => it.status === 'Owned' && locsOf(it).includes('')).length;
  if (!list.length && !none) return '';
  return `<h3>${t('Locations')}</h3><div class="rows">${list.map(e => `<button class="row" data-loc="${esc(e.k)}"><span>${esc(locText(e.name))}</span><span class="rowend"><span class="muted">${nPieces(e.n)}</span>${ARROW}</span></button>`).join('')}
    ${none ? `<button class="row" data-loc="${NO_LOC}"><span>${t('Owned, no location yet')}</span><span class="rowend"><span class="muted">${nItems(none)}</span>${ARROW}</span></button>` : ''}</div>
    <p class="muted small-text">${t('Tap a location to rename it everywhere or join it with another one.')}</p>`;
}
function showLoc(k) { closeSheet(); clearFilters(); S.loc = k; setTab('closet'); }
function bindPlaceRows() { $$('#main [data-loc]').forEach(b => b.onclick = () => b.dataset.loc === NO_LOC ? showLoc(NO_LOC) : renameSheet(b.dataset.loc)); }
function renameSheet(k) {
  const list = locList(), e = list.find(x => x.k === k), others = list.filter(x => x !== e); if (!e) return;
  openSheet(t('Rename location'), `<form class="f" id="rF"><label for="rN">${t('New name for {name}', { name: esc(e.name) })}</label><input id="rN" autocomplete="off" enterkeyhint="done" value="${esc(e.name)}" required>
    ${others.length ? `<span class="lbl">${t('Or join it with')}</span><div class="picks places" id="rPick">${others.map(locChipHTML).join('')}</div>` : ''}
    <p class="muted small-text" id="rMsg" role="status"></p><button class="btn wide save">${t('Save')}</button></form>
    <button type="button" class="btn ghost wide pieceadd" id="rShow">${t('Show what is there')}</button>`, () => {
    const box = $('#rN'), target = () => others.find(x => x.k === locKey(box.value));
    const mark = () => {
      $$('#rPick button').forEach(b => { const on = locKey(b.dataset.v) === locKey(box.value); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('#rMsg').textContent = target() ? t('Everything in {a} moves to {b}. They become one location.', { a: e.name, b: target().name }) : t('This changes it on every item there.');
    };
    box.oninput = mark; mark();
    $$('#rPick button').forEach(b => b.onclick = () => { box.value = b.classList.contains('on') ? e.name : b.dataset.v; sheetOpts.dirty = true; mark(); });
    $('#rShow').onclick = () => { if (!sheetOpts.dirty || confirm(t('Leave without saving? What you entered will be lost.'))) showLoc(k); };
    $('#rF').onsubmit = async ev => { ev.preventDefault();
      const name = target()?.name || box.value.trim(); if (!name) return; if (name === e.name) return closeSheet();
      try {
        const before = await renameLoc(k, name), filter = S.loc; if (S.loc === k) S.loc = locKey(name);
        closeSheet(); toastUndo(t(target() ? 'Joined with {name}' : 'Renamed to {name}', { name }), before, () => { S.loc = filter; });
      } catch (err) { console.error(err); toast(t("Couldn't save. Try again.")); }
    };
  }, { form: true, fit: true });
}

/* ---------- tapping a detail on an item's page ----------
   Anything with data-edit opens the edit form at that box. Going back returns to where the page was scrolled. */
let returnTop = null;
function editAt(it, box) {
  const top = $('#sheet .sheet-card').scrollTop; itemForm(it); returnTop = { id: it.id, top };
  const el = $('#' + box); if (!el) return;
  el.closest('details')?.setAttribute('open', '');
  el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' });
}
function restoreTop(id) { if (returnTop?.id === id) $('#sheet .sheet-card').scrollTop = returnTop.top; returnTop = null; }
const pencilBtn = (box, what) => `<button type="button" class="editbtn" data-edit="${box}" aria-label="${esc(t('Edit {what}', { what }))}">${PENCIL}</button>`;
const EMPTY_BOXES = [['iSize', 'Size', it => it.size || hasPieces(it)], ['iColor', 'Color', it => it.color || hasPieces(it)], ['iBrand', 'Brand', it => it.brand], ['iPrice', 'Price', it => it.price], ['iType', 'Type', it => it.type],
  ['iMat', 'Material', it => it.material], ['iDate', 'Date', it => it.date], ['iPn', 'Product no.', it => it.productNo || !isMatched(it)], ['iMeas', 'Measurements', it => Object.values(it.measurements || {}).some(Boolean)], ['iCom', 'Comment', it => it.comment]];
function addDetailsHTML(it) {
  const missing = EMPTY_BOXES.filter(([, , has]) => !has(it));
  return missing.length ? `<div class="picks adds"><span class="muted small-text">${t('Add')}</span>${missing.map(([box, l]) => `<button type="button" class="chip" data-edit="${box}">${t(l)}</button>`).join('')}</div>` : '';
}
function bindEdits(it) {
  $$('#sheetBody [data-edit]').forEach(b => b.onclick = () => editAt(it, b.dataset.edit));
  $$('#sheetBody [data-note]').forEach(b => b.onclick = () => noteSheet(it, it.notes[b.dataset.note]));
}

/* ---------- a saved note ---------- */
const noteBtn = (it, n) => `<button type="button" class="editbtn" data-note="${it.notes.indexOf(n)}" aria-label="${t('Edit note')}">${PENCIL}</button>`;
function noteSheet(it, n) {
  const back = () => showItem(it.id), save = async (notes, text) => { it.notes = notes; await saveItem(it); toast(text); back(); };
  returnTop = { id: it.id, top: $('#sheet .sheet-card').scrollTop };
  openSheet(t('Edit note'), `<form class="f" id="neF">${aboutPickHTML(it)}<label for="neT">${t('Note')}</label><textarea id="neT" required>${esc(n.text)}</textarea>
    <button class="btn wide save">${t('Save note')}</button></form><button type="button" class="btn small danger wide pieceadd" id="neDel">${t('Delete note')}</button>`, () => {
    if ($('#nAbout') && it.tries.some(x => x.id === n.tryId)) $('#nAbout').value = n.tryId;
    $('#neF').onsubmit = e => { e.preventDefault(); const text = $('#neT').value.trim(); if (!text) return;
      const { tryId, ...rest } = n, about = $('#nAbout')?.value;
      save(it.notes.map(x => x === n ? { ...rest, text, ...(about ? { tryId: about } : {}) } : x), t('Note saved')); };
    $('#neDel').onclick = () => { if (confirm(t('Delete this note?'))) save(it.notes.filter(x => x !== n), t('Note deleted')); };
  }, { form: true, back, action: saveAction('neF'), fit: true });
}
