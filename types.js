/* Kinds of clothing inside each category, and corrections to items that arrive as a file.
   Long sleeves and long trousers used to share the type "Long" (and short ones "Short"), so filtering by type mixed them.
   Items still saved that way get their real type when they are loaded; the saved copy changes the next time the item is saved. */
'use strict';
const TYPES = {
  Tops: ['Short sleeve', 'Long sleeve', 'Sleeveless', 'Jacket', 'Dress'],
  Bottoms: ['Long pants', 'Cropped pants', 'Shorts', 'Skirt', 'Leggings', 'Underwear'],
  Others: ['Bra', 'Socks', 'Shoes', 'Gloves', 'Bag'],
};

const OLD_TYPES = { 'Tops:Short': 'Short sleeve', 'Tops:Long': 'Long sleeve', 'Bottoms:Short': 'Shorts', 'Bottoms:Mid': 'Cropped pants', 'Bottoms:Long': 'Long pants' };
function cleanType(it) {
  const type = OLD_TYPES[`${it.cat}:${it.type}`];
  if (!type) return it.type || '';
  if (type !== 'Long pants') return type;
  if (/legging|tights|緊身褲|內搭褲/i.test(it.name || '')) return 'Leggings';
  return /\bskirt|裙/i.test(it.name || '') && !/褲裙/.test(it.name) ? 'Skirt' : type;
}

/* ---------- choosing a type ---------- */
// The types in use among these items, in the order above; types typed by hand come last.
function typesIn(items) {
  const used = new Set(items.map(i => i.type).filter(Boolean)), known = Object.values(TYPES).flat();
  return [...known.filter(y => used.has(y)), ...[...used].filter(y => !known.includes(y)).sort()];
}
// Shown under the category once one is picked.
function typeChipsHTML() {
  if (S.cat === 'All') return '';
  const pool = S.items.filter(it => matches(it, 'type')), types = typesIn(pool);
  if (S.type !== 'All' && !types.includes(S.type)) types.push(S.type);
  return types.length ? `<div class="chips types">${types.map(y => `<button class="chip ${S.type === y ? 'on' : ''}" data-g="type" data-v="${esc(y)}" aria-pressed="${S.type === y}"><span>${esc(y)}</span><span class="n">${pool.filter(i => i.type === y).length}</span></button>`).join('')}</div>` : '';
}
function typeOptionsHTML(cat, type) {
  const list = [...TYPES[cat] || []];
  if (type && !list.includes(type)) list.push(type);
  return `<option value="">${t('No type yet')}</option>` + list.map(y => `<option value="${esc(y)}" ${y === type ? 'selected' : ''}>${esc(y)}</option>`).join('');
}

/* ---------- corrections from a file ----------
   header.fixes: { items: [item], set: [{ id, field, from, to }], photos: [{ photo, from: [item id, try-on id], to: [item id, try-on id] }],
                   tries: [{ item, try }], review: [{ item, id, photos, why, to, products }], suggest: [{ item, id, why, products }] }
   `items` adds items that aren't in the closet yet and leaves existing ones alone, unlike header.items, which replaces them.
   `tries` adds a try-on for moved photos to land in. `review` asks the user about photos,
   and `suggest` which product an unmatched item is (review.js).
   A value changes only while it is still the one that was checked, so anything edited since then stays as the user left it. */
async function applyFixes(fixes) {
  const same = (a, b) => JSON.stringify(a ?? '') === JSON.stringify(b ?? ''), changed = new Set();
  const added = (fixes?.items || []).filter(it => !S.byId.has(it.id));
  if (added.length) { await putMany('items', added); await loadAll(); added.forEach(it => changed.add(S.byId.get(it.id))); }
  for (const { id, field, tryId, from, to } of fixes?.set || []) {
    const it = S.byId.get(id), x = tryId ? it?.tries?.find(y => y.id === tryId) : it;
    if (!x || same(x[field], to)) continue;
    // With several pieces these are only a summary of what the user set on each one.
    if (x === it && it.pieces && ['size', 'color', 'location'].includes(field)) continue;
    if (same(x[field], from) || (field === 'type' && same(x.type, cleanType({ ...it, type: from })))) { x[field] = to; changed.add(it); }
  }
  for (const { item, try: x } of fixes?.tries || []) {
    const it = S.byId.get(item); if (!it || it.tries?.some(y => y.id === x.id)) continue;
    it.tries = [...(it.tries || []), { ...x, photoIds: x.photoIds || [] }]; changed.add(it);
  }
  for (const { photo, from, to } of fixes?.photos || []) {
    const find = ([id, tryId]) => S.byId.get(id)?.tries?.find(y => y.id === tryId), b = find(to);
    // Sorting a try-on by size can have put the photo in another try-on of the same item.
    const a = from[0] === to[0] ? find(from) : S.byId.get(from[0])?.tries?.find(y => y.photoIds?.includes(photo));
    if (!a?.photoIds?.includes(photo) || !b) continue;
    await keepHidden([photo]);
    a.photoIds = a.photoIds.filter(p => p !== photo);
    b.photoIds = [...new Set([...(b.photoIds || []), photo])];
    changed.add(S.byId.get(from[0])).add(S.byId.get(to[0]));
  }
  for (const { item, ...r } of fixes?.review || []) {
    const it = S.byId.get(item); if (it && r.photos.some(p => allPhotoIds(it).includes(p)) && addReview(it, r)) changed.add(it);
  }
  for (const { item, ...r } of fixes?.suggest || []) {
    const it = S.byId.get(item); if (it && !isMatched(it) && addReview(it, r)) changed.add(it);
  }
  // "updated" is left alone: a correction shouldn't move an item to the top of "Newest first".
  await putMany('items', [...changed].map(storedItem));
  changed.forEach(indexItem);
  return changed.size;
}
