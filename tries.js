/* Which comment is about which photo, size and color.
   A try-on is one combination: one size, one color, its comment and its photos (item.tries).
   Photos imported from the camera roll can each carry their own comment, and one imported try-on can mix several sizes. Those are
   shown photo by photo until the user has sorted them, which splits them into one try-on per combination.
   try.checked = the user has sorted or edited it, so its comment is about all of its photos. */
'use strict';

/* ---------- comments written on single photos ----------
   S.caps = { photo id: [comment, time] }, read once from the photos and kept in meta "caps", because reading every photo is slow. */
async function loadCaps(fresh) {
  const saved = !fresh && (await getOne('meta', 'caps'))?.v;
  S.caps = saved || Object.fromEntries((await getAll('photos')).filter(p => p.caption || p.time).map(p => [p.id, [p.caption || '', p.time || '']]));
  if (!saved) await putOne('meta', { k: 'caps', v: S.caps });
}
// The import joined these comments into the try-on's. A caption that isn't in there is something else, such as a product name.
const photoNote = (x, p) => { const c = !x.checked && S.caps[p]?.[0]; return c && (x.note || '').includes(c) ? c : ''; };
const photoNotes = x => (x.photoIds || []).map(p => photoNote(x, p)).filter(Boolean);
const sizeWords = s => uniq(String(s || '').toUpperCase().split(/[^A-Z'’]+/).filter(w => SIZES.includes(w)));

// The size a comment is about, or '' when that isn't clear. It is the size the comment starts with ("S is too tight").
// Elsewhere another size is usually a comparison ("much better than XL"), so the size on the scanned tag stands.
function sizeIn(text, own) {
  const words = sizeWords(text), first = sizeWords(text.trim().split(/[^A-Za-z'’]/)[0])[0];
  // "L M" or "L out M in" is about two pieces worn together.
  const layered = words.length > 1 && !text.toUpperCase().split(/[^A-Z'’\u3400-\u9fff]+/).some(w => w && !SIZES.includes(w) && !['IN', 'OUT'].includes(w));
  if (layered) return '';
  return first || own || (words.length === 1 ? words[0] : '');
}
// True when comments on the photos name a size that isn't the one noted.
const isMixed = x => !x.checked && photoNotes(x).some(c => sizeWords(c).length && sizeIn(c, x.size?.toUpperCase()) !== (x.size || '').toUpperCase() || (!x.size && sizeWords(c).length > 1));
const needsSorting = it => (it.tries || []).some(isMixed);

/* ---------- suggestion for a mixed try-on ----------
   A photo without a comment goes with a commented one taken within 30 seconds, otherwise with the last one before it. The second is a guess. */
function suggestParts(x) {
  const time = p => Date.parse(S.caps[p]?.[1]) || 0;
  const pids = (x.photoIds || []).slice().sort((a, b) => time(a) - time(b)), noted = pids.filter(p => photoNote(x, p));
  const parts = [], partOf = new Map(), blank = () => ({ size: '', color: x.color || '', note: '', photoIds: [], guess: [] });
  for (const p of noted) {
    const text = photoNote(x, p), size = sizeIn(text, x.size?.toUpperCase());
    let part = size && parts.find(g => g.size === size);
    if (!part) parts.push(part = { ...blank(), size });
    if (text.trim().toUpperCase() !== size) part.note = [part.note, text.trim()].filter(Boolean).join('\n');
    partOf.set(p, part);
  }
  let loose = null;
  for (const p of pids) {
    if (partOf.has(p)) { partOf.get(p).photoIds.push(p); continue; }
    const near = noted.map(q => [Math.abs(time(q) - time(p)), q]).sort((a, b) => a[0] - b[0])[0], sure = time(p) && near[0] <= 30000;
    const before = noted.filter(q => time(q) <= time(p)).pop();
    const part = sure ? partOf.get(near[1]) : before ? partOf.get(before) : loose ||= blank();
    part.photoIds.push(p); if (!sure) part.guess.push(p);
  }
  if (loose) parts.push(loose);
  // What the user wrote on the try-on itself and not on a photo.
  const rest = restOfNote(x); if (rest) parts[0].note = [parts[0].note, rest].filter(Boolean).join('\n');
  return parts;
}
function restOfNote(x) {
  const onPhotos = new Set(photoNotes(x).flatMap(c => c.split('\n')).map(l => l.trim()));
  return (x.note || '').split('\n').filter(l => !onPhotos.has(l.trim())).join('\n').trim();
}

/* ---------- showing it ---------- */
const comboText = (size, color) => [sizeText(size), color].filter(Boolean).join(', ');
const tryColor = (it, x) => valueIn(langFor(tryPlace(it, x)), 'color', x.color);
const notesOn = (it, x) => (it.notes || []).filter(n => n.tryId === x.id);
const looseNotes = it => (it.notes || []).filter(n => !(it.tries || []).some(x => x.id === n.tryId));
const noteHTML = (text, date, after = '') => `<div class="note">${esc(showNote(text))}${date ? ` <span class="muted small-text">${esc(dateText(date))}</span>` : ''}${after}</div>`;
// The comment and the photos of a try-on. In a mixed one, each comment stands under its own photo.
// editable: with a button to edit each added note, on the item's page.
function tryBodyHTML(it, x, editable = false) {
  const mixed = isMixed(x), note = mixed ? restOfNote(x) : x.note, pids = x.photoIds || [];
  const photo = p => mixed ? `<figure>${photoBtn(p)}<figcaption>${esc(photoNote(x, p))}</figcaption></figure>` : photoBtn(p);
  return `${note ? noteHTML(note) : ''}${notesOn(it, x).map(n => noteHTML(n.text, n.date, editable ? noteBtn(it, n) : '')).join('')}
    ${pids.length ? `<div class="strip" data-of="${esc(it.id)}">${pids.map(photo).join('')}</div>` : ''}`;
}
const sortAskHTML = () => `<div class="summary warn"><b>${t('These photos may show more than one size.')}</b><div class="small-text">${t('Your comments name different sizes. Check a suggested split.')}</div><button type="button" class="btn" data-sort>${t('Sort these photos')}</button></div>`;
// One size and color on the item's page.
function comboHTML(it, x) {
  const place = tryPlace(it, x), mixed = isMixed(x);
  const line = [matchFor(it, x.size, place), money(x.price, place), dateText(x.date)].filter(Boolean).join(', ');
  return `<section class="combo" data-try="${esc(x.id)}"><div class="combohead">${sticker(x.size)}<span><b>${esc(tryColor(it, x) || (x.size ? t('No color noted') : t('No size or color noted')))}</b><span class="muted small-text">${esc(line)}</span></span>
      <button type="button" class="textbtn" data-sort>${t('Edit')}</button></div>
    ${mixed ? sortAskHTML() : ''}
    ${tryBodyHTML(it, x, true)}</section>`;
}
function bindCombos(it) {
  $$('.combo[data-try]').forEach(box => $$('[data-sort]', box).forEach(b => b.onclick = () => sortSheet(it, it.tries.find(x => x.id === box.dataset.try))));
}
// What the item's own comment is about, for a record that covers several pieces.
const aboutHTML = it => { const s = comboText(it.size, sizeText(show(it, 'color'))); return s ? `<div class="muted small-text about">${t('About {what}', { what: esc(s) })}</div>` : ''; };

const tryOf = (it, p) => (it.tries || []).find(x => (x.photoIds || []).includes(p));
const gallerySticker = (it, p) => { const x = tryOf(it, p); return x && !isMixed(x) ? sticker(comboText(x.size, tryColor(it, x))) : ''; };
// Under a full-screen photo.
function photoInfoHTML(it, p) {
  const x = tryOf(it, p);
  if (!x) return `${it.size || it.color ? `<b>${esc(comboText(it.size, show(it, 'color')))}</b>` : ''}${it.comment && (it.photoIds || []).includes(p) ? `<div class="note">${esc(showNote(it.comment))}</div>` : ''}`;
  const mixed = isMixed(x), notes = mixed ? [photoNote(x, p)] : [x.note, ...notesOn(it, x).map(n => n.text)];
  const what = mixed ? t('Size not checked yet') : comboText(x.size, tryColor(it, x));
  return `${what ? `<b>${esc(what)}</b>` : ''} <span class="small-text">${esc(dateText(x.date))}</span>${notes.filter(Boolean).map(n => `<div class="note">${esc(showNote(n))}</div>`).join('')}`;
}

/* ---------- picking what a new note is about ---------- */
function aboutPickHTML(it) {
  const tries = (it.tries || []).slice().sort(newestFirst); if (!tries.length) return '';
  return `<label for="nAbout">${t('About')}</label><select id="nAbout"><option value="">${t('The whole item')}</option>${tries.map(x => `<option value="${esc(x.id)}">${esc([comboText(x.size, tryColor(it, x)) || t('Try-on'), dateText(x.date)].filter(Boolean).join(', '))}</option>`).join('')}</select>`;
}

/* ---------- editing and splitting a try-on ---------- */
function sortSheet(it, x) {
  const mixed = isMixed(x), day = localStamp(x.date).slice(0, 10); let place = tryPlace(it, x);
  let parts = mixed ? suggestParts(x) : [{ size: x.size || '', color: x.color || '', note: x.note || '', photoIds: [...(x.photoIds || [])], guess: [] }];
  const blank = () => ({ size: '', color: x.color || '', note: '', photoIds: [], guess: [] });
  const title = (g, i) => `${i + 1}: ${comboText(g.size, g.color) || t('no size yet')}`;
  const partHTML = (g, i) => `<section class="combo" data-part="${i}">${parts.length > 1 ? `<div class="combohead"><b>${esc(t('Group {n}', { n: i + 1 }))}</b>${g.photoIds.length ? '' : `<button type="button" class="textbtn" data-drop>${t('Remove')}</button>`}</div>` : ''}
    <div class="two"><div><label for="ps${i}">${t('Size')}</label><input id="ps${i}" data-k="size" value="${esc(g.size)}" autocomplete="off"></div><div><label for="pc${i}">${t('Color')}</label><input id="pc${i}" data-k="color" value="${esc(g.color)}" autocomplete="off"></div></div>
    <div class="picks">${SIZES.map(s => `<button type="button" class="chip ${g.size.trim().toUpperCase() === s ? 'on' : ''}" data-size="${s}">${s}</button>`).join('')}</div>
    <label for="pn${i}">${t('Comment about this size and color')}</label><textarea id="pn${i}" data-k="note">${esc(g.note)}</textarea>
    ${g.photoIds.length ? `<div class="strip" data-of="${esc(it.id)}">${g.photoIds.map(p => `<figure>${photoBtn(p)}${g.guess.includes(p) ? `<span class="guess">${t('Guess')}</span>` : ''}
      <select data-pic="${esc(p)}" aria-label="${t('Group for this photo')}">${parts.map((q, k) => `<option value="${k}" ${k === i ? 'selected' : ''}>${esc(title(q, k))}</option>`).join('')}<option value="new">${t('New group')}</option></select></figure>`).join('')}</div>` : `<p class="muted small-text">${t('No photos in this group.')}</p>`}</section>`;
  openSheet(t(mixed ? 'Sort photos' : 'Edit try-on'), `<form class="f" id="sf">
    <p class="muted small-text hint">${t(mixed ? 'This split is a suggestion from your comments and the times of the photos. Nothing changes until you save.' : 'If the photos show another size or color, move them to a new group.')}</p>
    <div id="sParts"></div><button type="button" class="btn wide ghost" id="sAdd">${t('Add another size or color')}</button>
    <div class="two"><div><label for="sDate">${t('Date')}</label><input id="sDate" type="date" value="${esc(day)}"></div><div><label for="sPrice">${t('Price')}</label><input id="sPrice" autocomplete="off" value="${esc(x.price || '')}"></div></div>
    <span class="lbl">${t('Tried in')}</span>${placeSeg('sPlace', place)}
    <button class="btn wide save">${t('Save')}</button></form><button type="button" class="btn small danger wide pieceadd" id="sDel">${t('Delete try-on')}</button>`, () => {
    const box = $('#sParts');
    const draw = () => {
      const at = $$('.strip', box).map(s => [s.closest('[data-part]').dataset.part, s.scrollLeft]);
      box.innerHTML = parts.map(partHTML).join(''); lazyImgs(box);
      at.forEach(([i, left]) => { const s = $(`[data-part="${i}"] .strip`, box); if (s) s.scrollLeft = left; });
    };
    const part = e => parts[e.target.closest('[data-part]').dataset.part];
    // The names in the photo menus follow what is typed.
    const retitle = () => {
      $$('[data-pic] option:not([value=new])', box).forEach(o => { o.textContent = title(parts[o.value], +o.value); });
      parts.forEach((g, i) => $$(`[data-part="${i}"] [data-size]`, box).forEach(b => b.classList.toggle('on', b.dataset.size === g.size.trim().toUpperCase())));
    };
    box.oninput = e => { const k = e.target.dataset.k; if (k) { part(e)[k] = e.target.value; retitle(); } };
    box.onchange = e => {
      const p = e.target.dataset.pic; if (!p) return;
      const from = part(e); let to = parts[e.target.value]; if (!to) parts.push(to = blank());
      from.photoIds = from.photoIds.filter(q => q !== p); from.guess = from.guess.filter(q => q !== p); to.photoIds.push(p);
      draw();
    };
    box.onclick = e => {
      const size = e.target.closest('[data-size]')?.dataset.size, drop = e.target.closest('[data-drop]'); if (!size && !drop) return;
      sheetOpts.dirty = true;
      if (drop) { parts = parts.filter(g => g !== part(e)); return draw(); }
      const g = part(e); g.size = g.size.trim().toUpperCase() === size ? '' : size;
      $('[data-k=size]', e.target.closest('[data-part]')).value = g.size; retitle();
    };
    $('#sAdd').onclick = () => { parts.push(blank()); sheetOpts.dirty = true; draw(); $(`#ps${parts.length - 1}`).focus(); };
    $('#sf').onsubmit = async e => { e.preventDefault(); 
      const date = $('#sDate').value, price = $('#sPrice').value.trim();
      Object.assign(x, date !== day ? { date } : {}, price !== (x.price || '') ? { price } : {}, place !== tryPlace(it, x) || price !== (x.price || '') ? { place } : {});
      await splitTry(it, x, parts); toast(t('Saved')); showItem(it.id); };
    bindSeg('sPlace', v => { place = v; sheetOpts.dirty = true; });
    $('#sDel').onclick = async () => {
      if (!confirm(t(x.photoIds?.length ? 'Delete this try-on? Its photos stay on the item.' : 'Delete this try-on?'))) return;
      it.photoIds = [...new Set([...(it.photoIds || []), ...(x.photoIds || [])])]; it.tries = it.tries.filter(y => y !== x);
      await saveItem(it); toast(t('Try-on deleted')); showItem(it.id);
    };
    draw();
  }, { form: true, back: () => showItem(it.id), action: saveAction('sf') });
}
// The part that still has the scanned size and color keeps the try-on's id and tag code, since a tag belongs to one size and color.
async function splitTry(it, x, parts) {
  const same = (a, b) => (a || '').trim().toUpperCase() === (b || '').trim().toUpperCase();
  const keep = parts.filter(g => g.photoIds.length || g.note.trim() || g.size.trim()), list = keep.length ? keep : parts.slice(0, 1);
  const match = list.find(g => same(g.size, x.size) && same(g.color, x.color)), main = match || list[0];
  const made = list.map(g => ({ ...x, ...(g === main ? {} : { id: uid() }), barcode: g === main && (match || list.length === 1) ? x.barcode || '' : '',
    size: g.size.trim(), color: g.color.trim(), note: g.note.trim(), photoIds: g.photoIds, checked: true }));
  it.tries = it.tries.flatMap(y => y === x ? made : [y]);
  await saveItem(it);
}
