/* Questions about an item, waiting for the user: photos that may be filed under the wrong item, and products an unmatched item may be.
   item.reviews = [{ id, photos: [photo id], why, to, products: [{ name, brand, productNo, color, cat, type, url, rename }] }] comes from a
   corrections file (see applyFixes in types.js). `to` is an item id to suggest. Without `photos` the question is which product the item is.
   item.reviewed = [review id] keeps the ones already answered, so importing the same file again doesn't ask again. */
'use strict';

// Moving or deleting the photos settles a question about them, and so does matching the item for one about its product.
function reviewsOf(it) {
  if (!it.reviews?.length) return [];
  const has = new Set(allPhotoIds(it));
  return it.reviews.map(r => r.photos ? { ...r, photos: r.photos.filter(p => has.has(p)) } : r).filter(r => r.photos ? r.photos.length : r.products?.length && !isMatched(it));
}
const needsReview = it => reviewsOf(it).length > 0 || needsSorting(it);
// A newer version of a question that is still open replaces it.
function addReview(it, { id, photos, why, to, products }) {
  const r = { id, photos, why, to, products }, old = it.reviews?.find(x => x.id === id);
  if (it.reviewed?.includes(id) || (old && JSON.stringify(old) === JSON.stringify(r))) return false;
  it.reviews = [...(it.reviews || []).filter(x => x !== old), r];
  return true;
}
function endReview(it, id) {
  it.reviews = it.reviews.filter(r => r.id !== id);
  it.reviewed = [...(it.reviewed || []), id];
}

function reviewChipHTML() {
  const n = S.items.filter(it => matches(it, 'review') && needsReview(it)).length, on = S.review !== 'All';
  return n || on ? `<button class="chip ${on ? 'on' : ''}" data-g="review" data-v="yes" aria-pressed="${on}"><span>${t('Needs review')}</span><span class="n">${n}</span></button>` : '';
}
// Shown above the list. A question about a hidden photo can't be answered without seeing it.
function reviewHintHTML() {
  const hidden = filtered().some(it => reviewsOf(it).some(r => r.photos?.some(isCovered)));
  return `<p class="muted small-text hint">${t('Answer each question here. Nothing changes until you tap Save.')}</p>${hidden ? `<div class="summary hiddenhint"><span>${t('Some photos here are hidden.')}</span>${showPhotosBtn()}</div>` : ''}`;
}

// Where a question says "it is probably this product": its name, a link to compare with, and one tap to accept it.
const productHTML = (r, p, k) => `<div class="offer"><div><b>${esc(p.name)}</b><div class="small-text">${esc([p.brand, p.productNo, p.color].filter(Boolean).join(', '))}</div>
    <a class="small-text" href="${esc(p.url || brandURL(p))}" target="_blank" rel="noopener">${t('See the product page')}</a></div><button type="button" class="btn small" data-yes="${k}" data-stage>${t('Confirm')}</button></div>`;
const reviewHTML = it => reviewsOf(it).map(r => {
  const to = S.byId.get(r.to), guesses = (r.products || []).map((p, k) => productHTML(r, p, k)).join('');
  if (!r.photos) return `<section class="summary warn review" data-review="${esc(r.id)}"><b>${t(r.products.length > 1 ? 'Is it one of these?' : 'Is it this product?')}</b>
    <div class="small-text">${esc(r.why)}</div>${guesses}
    <button type="button" class="btn small ghost wide" data-keep data-stage>${t(r.products.length > 1 ? 'None of these' : 'Not this one')}</button></section>`;
  return `<section class="summary warn review" data-review="${esc(r.id)}"><b>${t(r.photos.length > 1 ? 'Do these photos belong here?' : 'Does this photo belong here?')}</b>
    <div class="small-text">${esc(r.why)}</div>
    <div class="strip" data-of="${esc(it.id)}">${r.photos.map(p => photoBtn(p)).join('')}</div>
    ${guesses && `<div class="small-text">${t('Confirming moves the photos to that product.')}</div>${guesses}`}
    ${to ? `<button type="button" class="btn wide" data-to="${esc(to.id)}" data-stage>${t('Move to {name}', { name: esc(show(to, 'name')) })}</button>` : ''}
    <div class="btnrow even"><button type="button" class="btn ghost" data-keep data-stage>${t('Yes, keep here')}</button><button type="button" class="btn ghost" data-move>${t(to || guesses ? 'Move elsewhere' : 'No, move')}</button></div></section>`;
}).join('');
// done: what to show after an answer. On the item page that is the item; in the list it is the rest of the list.
function bindReviews(it, root = $('#sheetBody'), done = id => refreshItem(it, id)) {
  $$('[data-review]', root).forEach(box => {
    const r = reviewsOf(it).find(x => x.id === box.dataset.review);
    const key = `review:${it.id}:${r.id}`;
    const mark = () => $$('[data-keep],[data-to],[data-yes]', box).forEach(b => { const on = b.dataset.answer === staged(key); b.classList.toggle('picked', on); b.setAttribute('aria-pressed', on); });
    // name tells the answers apart, so the choice still shows after the list is drawn again. Tapping it again takes it back.
    const answer = (sel, name, f) => $$(sel, box).forEach(b => {
      const v = b.dataset.answer = name(b);
      b.onclick = () => {
        if (staged(key) === v) unstage(key);
        // Another change saved just before may have settled the question.
        else stage(key, { value: v, text: b.textContent, undo: mark, done, apply: () => { const now = reviewsOf(it).find(x => x.id === r.id); return now && f(now, b); } });
        mark();
      };
    });
    answer('[data-keep]', () => 'keep', async () => { endReview(it, r.id); await saveItem(it); toast(t(r.photos ? 'Kept here' : 'Left as it was')); });
    if ($('[data-move]', box)) $('[data-move]', box).onclick = () => moveSheet(it, r);
    answer('[data-to]', () => 'to', now => movePhotos(it, now, S.byId.get(r.to)));
    answer('[data-yes]', b => 'yes' + b.dataset.yes, (now, b) => (r.photos ? moveToProduct : setProduct)(it, now, r.products[b.dataset.yes]));
    mark();
    const kept = pendingNow().get(key); if (kept) kept.undo = mark; // the list was drawn again
  });
}
// The "Needs review" list: every question can be answered without opening its item.
function reviewListHTML(list) {
  return list.map(it => `<section class="reviewitem" data-item="${esc(it.id)}">${resultHTML(it)}${reviewHTML(it)}${needsSorting(it) ? sortAskHTML() : ''}</section>`).join('');
}
function bindReviewList(root) {
  $$('.reviewitem', root).forEach(el => {
    const it = S.byId.get(el.dataset.item), sort = $('[data-sort]', el);
    bindReviews(it, el, render);
    if (sort) sort.onclick = () => sortSheet(it, it.tries.find(isMixed));
  });
}

// Fills in the product. What the user wrote stays, except the stand-in names the photo import made up.
async function setProduct(it, r, p) {
  it.productNo = p.productNo;
  if (!it.name || STAND_IN_NAME.test(it.name) || p.rename) it.name = p.name;
  if (!it.brand) it.brand = p.brand;
  if (!it.color && !(it.tries || []).some(x => x.color)) it.color = p.color || '';
  endReview(it, r.id); await saveItem(it); toast(t('Matched to a product'));
}
async function moveToProduct(it, r, p) {
  const same = S.items.find(x => x !== it && codeKey(x.productNo) === codeKey(p.productNo));
  return movePhotos(it, r, same || { id: 'i' + uid(), created: new Date().toISOString(), cat: p.cat || it.cat, type: p.type || '', name: p.name, brand: p.brand, productNo: p.productNo, color: p.color || '', status: 'Tried', date: movedTries(it, r)[0].date });
}

/* The try-ons the photos become on the other item, one for each they come from. Comments written on the photos go along.
   Size and color go along only from a try-on the user has sorted (tries.js). Otherwise they came from the old item's tag. */
function movedTries(it, r) {
  const from = (it.tries || []).filter(x => (x.photoIds || []).some(p => r.photos.includes(p)));
  const made = from.map(x => {
    const photoIds = x.photoIds.filter(p => r.photos.includes(p)), all = photoIds.length === x.photoIds.length;
    return { id: uid(), date: x.date || it.date || '', place: tryPlace(it, x), size: x.checked ? x.size : '', color: x.checked ? x.color : '', price: '', barcode: '',
      note: x.checked ? (all ? x.note : '') : photoIds.map(p => photoNote(x, p)).filter(Boolean).join('\n'), photoIds, ...(x.checked ? { checked: true } : {}) };
  });
  const loose = r.photos.filter(p => !from.some(x => x.photoIds.includes(p)));
  return loose.length ? [...made, { id: uid(), date: it.date || '', place: placeOf(it), size: '', color: '', price: '', barcode: '', note: '', photoIds: loose }] : made;
}
// What stays of a try-on: comments on the moved photos leave with them. A sorted one that moved whole goes, unless it still has a tag or price.
function withoutPhotos(x, pids) {
  const photoIds = (x.photoIds || []).filter(p => !pids.includes(p)); if (photoIds.length === (x.photoIds || []).length) return x;
  if (x.checked) return photoIds.length || x.barcode || x.price ? { ...x, photoIds } : null;
  if (!pids.some(p => x.photoIds.includes(p) && photoNote(x, p))) return { ...x, photoIds };
  return { ...x, photoIds, note: [restOfNote(x), ...photoIds.map(p => photoNote(x, p)).filter(Boolean)].filter(Boolean).join('\n') };
}
// The other item is saved first: if saving stops halfway, the photos are on both items and not on neither.
async function movePhotos(it, r, to) {
  to.tries = [...(to.tries || []), ...movedTries(it, r)];
  await saveItem(to); await takeOut(it, r);
  toast(t('Moved to {name}', { name: show(to, 'name') })); return to.id;
}
async function takeOut(it, r) {
  await keepHidden(r.photos);
  const rest = l => (l || []).filter(p => !r.photos.includes(p));
  it.photoIds = rest(it.photoIds); it.tries = (it.tries || []).map(x => withoutPhotos(x, r.photos)).filter(Boolean);
  if (r.photos.includes(it.cover)) delete it.cover;
  endReview(it, r.id); await saveItem(it);
}
function moveSheet(it, r) {
  openSheet(t('Move photos'), `<div class="strip" data-of="${esc(it.id)}">${r.photos.map(p => photoBtn(p)).join('')}</div>
    <form class="f" id="mvF"><label for="mvQ">${t('Which item are they?')}</label><input id="mvQ" type="search" autocomplete="off" placeholder="${t('Name, color or product no.')}"></form>
    <div id="mvR" aria-live="polite" data-stage></div>
    <button type="button" class="btn wide ghost save" id="mvNew">${t('A new item')}</button>`, () => {
    const mark = () => $$('#mvR .result').forEach(b => { const on = b.dataset.id === staged('move'); b.classList.toggle('picked', on); b.setAttribute('aria-pressed', on); });
    $('#mvF').onsubmit = e => e.preventDefault();
    $('#mvQ').oninput = () => {
      const terms = $('#mvQ').value.toLowerCase().split(/\s+/).filter(Boolean);
      const found = terms.length ? S.items.filter(x => x !== it && terms.every(w => x._s.includes(w))).slice(0, 12) : [];
      $('#mvR').innerHTML = found.map(resultHTML).join('') || (terms.length ? `<p class="muted">${t('Nothing in your closet matches.')}</p>` : '');
      lazyImgs($('#mvR')); mark();
      $$('#mvR .result').forEach(b => b.onclick = () => {
        const to = S.byId.get(b.dataset.id);
        stage('move', { value: to.id, text: t('Move to {name}', { name: show(to, 'name') }), undo: mark, done: id => showItem(id || it.id), apply: () => movePhotos(it, r, to) });
        mark();
      });
    };
    $('#mvNew').onclick = () => itemForm(null, { cat: it.cat, type: it.type, status: 'Tried', brand: it.brand, tries: movedTries(it, r) }, null, () => takeOut(it, r));
  }, { back: () => showItem(it.id) });
}
