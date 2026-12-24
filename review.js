/* Photos that may be filed under the wrong item, waiting for the user to look at them.
   item.reviews = [{ id, photos: [photo id], why, to }] comes from a corrections file (see applyFixes in types.js); `to` is an item id to suggest.
   item.reviewed = [review id] keeps the ones already answered, so importing the same file again doesn't ask again. */
'use strict';

// Only photos still on the item count, so moving or deleting them settles the question.
function reviewsOf(it) {
  if (!it.reviews?.length) return [];
  const has = new Set(allPhotoIds(it));
  return it.reviews.map(r => ({ ...r, photos: r.photos.filter(p => has.has(p)) })).filter(r => r.photos.length);
}
const needsReview = it => reviewsOf(it).length > 0;
function addReview(it, { id, photos, why, to }) {
  if (it.reviewed?.includes(id) || it.reviews?.some(r => r.id === id)) return false;
  it.reviews = [...(it.reviews || []), { id, photos, why, to }];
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
// Shown above the list. Hidden items are counted here because the chip leaves them out.
function reviewHintHTML() {
  const hidden = S.showPrivate ? 0 : S.items.filter(it => matches(it, 'private') && needsReview(it)).length;
  return `<p class="muted small-text hint">${t('Open one to say whether its photos are in the right place.')}</p>${hidden ? `<div class="hint">${hiddenMatchHTML(hidden)}</div>` : ''}`;
}

const reviewHTML = it => reviewsOf(it).map(r => {
  const to = S.byId.get(r.to);
  return `<section class="summary warn review" data-review="${esc(r.id)}"><b>${t(r.photos.length > 1 ? 'Do these photos belong here?' : 'Does this photo belong here?')}</b>
    <div class="small-text">${esc(r.why)}</div>
    <div class="strip" data-of="${esc(it.id)}">${r.photos.map(p => photoBtn(p)).join('')}</div>
    ${to ? `<button type="button" class="btn wide" data-to="${esc(to.id)}">${t('Move to {name}', { name: esc(show(to, 'name')) })}</button>` : ''}
    <div class="btnrow even"><button type="button" class="btn ghost" data-keep>${t('Yes, keep here')}</button><button type="button" class="btn ghost" data-move>${t(to ? 'Move elsewhere' : 'No, move')}</button></div></section>`;
}).join('');
function bindReviews(it) {
  $$('#sheetBody [data-review]').forEach(box => {
    const r = reviewsOf(it).find(x => x.id === box.dataset.review);
    $('[data-keep]', box).onclick = async () => { endReview(it, r.id); await saveItem(it); toast(t('Kept here')); showItem(it.id); };
    $('[data-move]', box).onclick = () => moveSheet(it, r);
    if ($('[data-to]', box)) $('[data-to]', box).onclick = () => movePhotos(it, r, S.byId.get(r.to));
  });
}

// The try-on the photos become on the other item. Size, color and price belong to the old item's tag, so they stay behind.
function movedTry(it, r) {
  const from = (it.tries || []).find(x => (x.photoIds || []).some(p => r.photos.includes(p)));
  return { id: uid(), date: from?.date || it.date || '', place: from ? tryPlace(it, from) : placeOf(it), size: '', color: '', price: '', barcode: '', note: '', photoIds: r.photos };
}
// The other item is saved first: if saving stops halfway, the photos are on both items and not on neither.
async function movePhotos(it, r, to) {
  to.tries = [...(to.tries || []), movedTry(it, r)];
  await saveItem(to); await takeOut(it, r);
  toast(t('Moved to {name}', { name: show(to, 'name') })); showItem(to.id);
}
async function takeOut(it, r) {
  const rest = l => (l || []).filter(p => !r.photos.includes(p));
  it.photoIds = rest(it.photoIds); it.tries = (it.tries || []).map(x => ({ ...x, photoIds: rest(x.photoIds) }));
  if (r.photos.includes(it.cover)) delete it.cover;
  endReview(it, r.id); await saveItem(it);
}
function moveSheet(it, r) {
  openSheet(t('Move photos'), `<div class="strip" data-of="${esc(it.id)}">${r.photos.map(p => photoBtn(p)).join('')}</div>
    <form class="f" id="mvF"><label for="mvQ">${t('Which item are they?')}</label><input id="mvQ" type="search" autocomplete="off" placeholder="${t('Name, color or product no.')}"></form>
    <div id="mvR" aria-live="polite"></div>
    <button type="button" class="btn wide ghost save" id="mvNew">${t('A new item')}</button>`, () => {
    $('#mvF').onsubmit = e => e.preventDefault();
    $('#mvQ').oninput = () => {
      const terms = $('#mvQ').value.toLowerCase().split(/\s+/).filter(Boolean);
      const found = terms.length ? S.items.filter(x => x !== it && (!isHidden(x) || isPrivate(it)) && terms.every(w => x._s.includes(w))).slice(0, 12) : [];
      $('#mvR').innerHTML = found.map(resultHTML).join('') || (terms.length ? `<p class="muted">${t('Nothing in your closet matches.')}</p>` : '');
      lazyImgs($('#mvR')); $$('#mvR .result').forEach(b => b.onclick = () => movePhotos(it, r, S.byId.get(b.dataset.id)));
    };
    $('#mvNew').onclick = () => itemForm(null, { cat: it.cat, type: it.type, status: 'Tried', brand: it.brand, tries: [movedTry(it, r)] }, null, () => takeOut(it, r));
  }, { back: () => showItem(it.id) });
}
