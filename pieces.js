/* Several pieces of the same item, such as two identical T-shirts or one pair of shorts in three colors.
   item.pieces = [{ id, size, color, location, note, n }]. A row with n above 1 is that many pieces nobody needs to tell apart.
   item.size, item.color and item.location stay filled in as a summary ("M *2 / L"), so cards, search, sizes and charts work as before.
   The location is left empty in the summary when the pieces are in different places; use locsOf (location.js) to get them all.
   Records written before this, such as size "XL *4" with color "WHITE / BLACK *3", are read as pieces but only saved that way
   once the user edits them. item.piecesGuess = that reading was unclear and the user hasn't confirmed it. */
'use strict';
const MAX_PIECES = 99;
const totalOf = list => list.reduce((n, p) => n + p.n, 0);
const hasPieces = it => totalOf(it.pieces || []) > 1;

// "09 BLACK *2 / 00 WHITE" → [{ v: '09 BLACK', n: 2, counted: true }, { v: '00 WHITE', n: 1 }]
function countedParts(text) {
  return String(text || '').split(' / ').map(s => {
    const n = +(s.match(/[*×]\s*(\d+)\s*$/) || [])[1];
    return { v: noCount(s), n: Math.min(MAX_PIECES, n || 1), counted: !!n };
  });
}
// "EU41 / US9.5" is one shoe with two size systems, not two pairs.
const oneSizeTwoSystems = parts => parts.length > 1 && new Set(parts.map(p => (p.v.match(/^(TW|US|JP|EU|UK|CN|KR)/i) || [])[1]?.toUpperCase())).size === parts.length && parts.every(p => /^(TW|US|JP|EU|UK|CN|KR)/i.test(p.v));
// The pieces a size and a color text describe, and whether that is a guess.
function readPieces(it) {
  let sizes = countedParts(it.size); const colors = countedParts(it.color);
  if (oneSizeTwoSystems(sizes)) sizes = [{ v: String(it.size).trim(), n: 1 }];
  const nS = totalOf(sizes), nC = totalOf(colors), total = Math.max(nS, nC);
  const spread = parts => parts.length === 1 ? Array(total).fill(parts[0].v) : parts.flatMap(p => Array(p.n).fill(p.v));
  const s = spread(sizes), c = spread(colors), list = [];
  for (let i = 0; i < total; i++) list.push({ size: s[i] || '', color: c[i] || '', location: it.location || '', note: '', n: 1 });
  // Unclear: which size goes with which color, two different counts, or two colors that may be on one garment.
  const guess = sizes.length > 1 && colors.length > 1 || nS !== nC && nS > 1 && nC > 1 || colors.length > 1 && nS === 1 && !colors.some(p => p.counted);
  return { list: joinSame(list), guess };
}
// Pieces that nothing tells apart are one row with a count.
const samePiece = (a, b) => ['size', 'color', 'note'].every(k => sameText(a[k], b[k])) && locKey(a.location) === locKey(b.location);
function joinSame(list) {
  const out = [];
  for (const p of list) { const same = out.find(q => samePiece(p, q)); if (same) same.n = Math.min(MAX_PIECES, same.n + p.n); else out.push({ ...p }); }
  return out;
}
// Copies, so a form can change them freely. A single piece is described by the item's own size, color and location.
function piecesOf(it) {
  if (hasPieces(it)) return it.pieces.map(p => ({ ...p }));
  if (it.pieces?.length) return [{ ...it.pieces[0], size: it.size || '', color: it.color || '', location: it.location || '', n: 1 }];
  return it.status === 'Owned' ? readPieces(it).list : [{ size: it.size || '', color: it.color || '', location: it.location || '', note: '', n: 1 }];
}
const isGuess = it => it.pieces ? !!it.piecesGuess : it.status === 'Owned' && readPieces(it).guess;

function summaryOf(list, k) {
  const m = new Map();
  list.forEach(p => { const v = (p[k] || '').trim(), key = v.toLowerCase(); if (!v) return; const e = m.get(key) || m.set(key, { v, n: 0 }).get(key); e.n += p.n; });
  return [...m.values()].map(e => e.n > 1 ? `${e.v} *${e.n}` : e.v).join(' / ');
}
// Writes the summary. Like setLocation, it first pins down where the item was bought, which older items guess from the location.
function syncPieces(it) {
  if (!it.pieces?.length) return;
  it.place = placeOf(it);
  it.size = summaryOf(it.pieces, 'size'); it.color = summaryOf(it.pieces, 'color');
  it.location = new Set(it.pieces.map(p => locKey(p.location))).size === 1 ? it.pieces[0].location : '';
}
async function savePieces(it, list, guess = isGuess(it)) {
  it.pieces = joinSame(list.filter(p => p.n > 0)).map(p => ({ ...p, id: p.id || uid() }));
  if (guess && hasPieces(it)) it.piecesGuess = true; else delete it.piecesGuess;
  syncPieces(it); await saveItem(it);
}

/* ---------- showing them ---------- */
const pieceText = p => p.color || (p.size ? t('No color noted') : t('No size or color noted'));
const pieceRowHTML = (p, i) => `<button type="button" class="piece" data-piece="${i}"><span class="piecesize">${sticker(p.size)}</span>
    <span class="rowtext"><b>${esc(pieceText(p))}</b>${locKey(p.location) ? `<span class="sub loc">${PIN}<span>${esc(locText(p.location))}</span></span>` : ''}${p.note ? `<span class="small-text piecenote">${esc(p.note)}</span>` : ''}</span>
    ${p.n > 1 ? `<span class="count">×${p.n}</span>` : ''}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
// For summaries, one line each.
const pieceLinesHTML = it => piecesOf(it).map(p => `<div class="past">${sticker(p.size)} ${esc([pieceText(p) + (p.n > 1 ? ` ×${p.n}` : ''), locKey(p.location) && locText(p.location), p.note].filter(Boolean).join(', '))}</div>`).join('');
const ownsSeveral = it => it.status === 'Owned' && !isGuess(it) && totalOf(piecesOf(it)) > 1;

function guessHTML(it, total) {
  const wrote = [it.size, it.color].filter(Boolean).map(s => `“${sizeText(s)}”`).join(', ');
  return `<div class="summary warn"><b>${t('Do you have {n} of these?', { n: total })}</b><div class="small-text">${t('This is a guess from what was noted: {what}. Correct any piece below, then confirm.', { what: esc(wrote) })}</div>
    <div class="btnrow even" data-stage><button type="button" class="btn" id="pcYes">${t('Yes, {n} pieces', { n: total })}</button><button type="button" class="btn ghost" id="pcOne">${t('No, only one')}</button></div></div>`;
}
// The part of an item's page about its pieces and where they are. With one piece it is only the location.
function drawPieces(it) {
  const box = $('#aPieces'), list = piecesOf(it), total = totalOf(list), guess = isGuess(it), owned = it.status === 'Owned';
  const rows = total > 1 || !!list[0].note;
  box.innerHTML = rows ? `<div class="unithead"><h3>${t('Pieces')} <span class="muted">${total}</span></h3>${total > 1 && it.status !== 'Returned' ? `<button type="button" class="textbtn" id="pcMove">${t('Move all')}</button>` : ''}</div>
      ${guess ? guessHTML(it, total) : ''}${list.map(pieceRowHTML).join('')}${owned ? `<button type="button" class="btn ghost wide pieceadd" id="pcAdd">${t('Add another one')}</button>` : ''}`
    : locRowHTML(it) + (owned ? `<button type="button" class="textbtn" id="pcAdd">${t('I have more than one')}</button>` : '');
  $$('[data-piece]', box).forEach(b => b.onclick = () => pieceSheet(it, +b.dataset.piece));
  const on = (id, f) => { if ($(id, box)) $(id, box).onclick = f; };
  on('#aLoc', () => locSheet(it)); on('#pcMove', () => locSheet(it)); on('#pcAdd', () => pieceSheet(it));
  const mark = () => ['#pcYes', '#pcOne'].forEach(id => { const b = $(id, box); if (!b) return; b.classList.toggle('picked', staged('guess') === id); b.setAttribute('aria-pressed', staged('guess') === id); });
  const answer = (id, f) => on(id, () => {
    if (staged('guess') === id) unstage('guess');
    else stage('guess', { value: id, text: $(id, box).textContent, undo: mark, done: to => refreshItem(it, to), apply: async () => { await f(); toast(t('Saved')); } });
    mark();
  });
  answer('#pcYes', () => savePieces(it, list, false));
  answer('#pcOne', () => { it.pieces = [{ id: uid(), note: '', n: 1 }]; delete it.piecesGuess; return saveItem(it); });
}

/* ---------- one piece ----------
   No index: a new piece, starting from the last one. split: one of a counted row, to follow on its own.
   list: the pieces with changes typed just before a split. They are saved together with it. */
function pieceSheet(it, index = -1, split = false, list = piecesOf(it)) {
  const isNew = index < 0 || split, row = list[isNew && !split ? list.length - 1 : index];
  const p = isNew ? { ...row, id: '', note: '', n: 1, ...(split ? {} : { location: it.location || '' }) } : row, several = totalOf(list) > 1, back = () => showItem(it.id);
  const chips = it.cat === 'Others' ? [] : SIZES;
  openSheet(t(split ? 'Track one separately' : isNew ? 'Add another one' : 'Piece'), `<div class="muted">${esc(show(it, 'name') || t('Untitled'))}</div><form class="f" id="pcF">
    <div class="two"><div><label for="pcS">${t('Size')}</label><input id="pcS" autocomplete="off" value="${esc(p.size)}"></div><div><label for="pcC">${t('Color')}</label><input id="pcC" autocomplete="off" value="${esc(p.color)}"></div></div>
    ${chips.length ? `<div class="picks" id="pcSizes">${chips.map(s => `<button type="button" class="chip" data-v="${s}">${s}</button>`).join('')}</div>` : ''}
    ${split ? '' : `<label for="pcN">${t('How many like this')}</label><div class="stepper"><button type="button" class="btn ghost" data-step="-1" aria-label="${t('One fewer')}">−</button><input id="pcN" inputmode="numeric" autocomplete="off" value="${p.n}"><button type="button" class="btn ghost" data-step="1" aria-label="${t('One more')}">+</button></div>`}
    <label for="pcL">${t('Where it is now')}</label><input id="pcL" autocomplete="off" value="${esc(locText(p.location))}" placeholder="${t('Home, suitcase, storage…')}">
    <div class="picks places" id="pcLocs">${locList().slice(0, 8).map(e => `<button type="button" class="chip" data-v="${esc(locText(e.name))}">${esc(locText(e.name))}</button>`).join('')}</div>
    <label for="pcT">${t('Note')}</label><textarea id="pcT" placeholder="${t('What tells this one apart')}">${esc(p.note)}</textarea>
    <button class="btn wide save">${t('Save')}</button></form>
    ${isNew || !several ? '' : `<div class="pieceacts">${p.n > 1 ? `<button type="button" class="btn small ghost wide" id="pcSplit">${t('Track one separately')}</button>` : ''}
      <button type="button" class="btn small ghost wide" id="pcGone">${t(p.n > 1 ? 'Move one to Recycled' : 'Move to Recycled')}</button>
      <button type="button" class="btn small danger wide" id="pcDel">${t(p.n > 1 ? 'Remove these {n}' : 'Remove this piece', { n: p.n })}</button></div>`}`, () => {
    const pick = (box, input) => {
      const mark = () => $$(`${box} button`).forEach(b => { const on = locKey(b.dataset.v) === locKey($(input).value); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $$(`${box} button`).forEach(b => b.onclick = () => { $(input).value = b.classList.contains('on') ? '' : b.dataset.v; sheetOpts.dirty = true; mark(); });
      $(input).oninput = mark; mark();
    };
    pick('#pcSizes', '#pcS'); pick('#pcLocs', '#pcL');
    const count = () => Math.min(MAX_PIECES, Math.max(1, parseInt($('#pcN')?.value, 10) || 1));
    $$('[data-step]').forEach(b => b.onclick = () => { $('#pcN').value = Math.min(MAX_PIECES, Math.max(1, count() + +b.dataset.step)); sheetOpts.dirty = true; });
    const read = () => ({ ...p, size: $('#pcS').value.trim(), color: $('#pcC').value.trim(), location: knownLoc($('#pcL').value), note: $('#pcT').value.trim(), n: count() });
    const done = async (l, text) => { await savePieces(it, l); toast(text); back(); };
    $('#pcF').onsubmit = e => { e.preventDefault();
      if (split) row.n--;
      done(isNew ? [...list, read()] : list.map(x => x === row ? read() : x), t(isNew && !split ? 'Added, you have {n}' : 'Saved', { n: totalOf(list) + count() })); };
    if ($('#pcSplit')) $('#pcSplit').onclick = () => {
      const dirty = sheetOpts.dirty, now = dirty ? read() : row; // what was typed counts too
      pieceSheet(it, list.indexOf(row), true, list.map(x => x === row ? now : x)); sheetOpts.dirty = dirty;
    };
    if (!$('#pcGone')) return;
    const without = n => list.map(x => x === row ? { ...x, n: x.n - n } : x).filter(x => x.n > 0);
    $('#pcGone').onclick = async () => { if (!confirm(t(p.n > 1 ? 'Move one to Recycled?' : 'Move this piece to Recycled?'))) return; await saveItem(recycledCopy(it, read())); await done(without(1), t('Moved to {status}', { status: t('Recycled') })); };
    $('#pcDel').onclick = () => { if (confirm(t('Remove from this item? If you gave it away, use Recycled instead to keep a record.'))) done(without(row.n), t('Removed')); };
  }, { form: true, back, action: saveAction('pcF') });
}
// A status belongs to a whole record, so a piece that is gone gets its own. It is grouped with this one as the same product (groups.js).
// The tag stays with the pieces still here, so a scan finds those.
function recycledCopy(it, p) {
  const keep = ['name', 'cat', 'type', 'brand', 'productNo', 'otherNos', 'url', 'price', 'material', 'gender', 'date', 'measurements', 'private'];
  const c = coverId(it);
  return { id: 'i' + uid(), created: new Date().toISOString(), ...Object.fromEntries(keep.filter(k => it[k] !== undefined).map(k => [k, structuredClone(it[k])])),
    place: placeOf(it), size: p.size, color: p.color, location: '', comment: p.note, status: 'Recycled', photoIds: (it.photoIds || []).includes(c) ? [c] : [] };
}

/* ---------- after a scan ----------
   Identical pieces have identical tags, so the user says which one is in hand. */
const needsPicking = it => ownsSeveral(it) && piecesOf(it).length > 1;
function whichPiece(it, code) {
  // A try-on logged with this tag says its size and color; those pieces come first.
  const x = (it.tries || []).find(y => y.barcode && y.barcode === code), fits = p => !!x && sameText(p.size, x.size) && sameText(p.color, x.color);
  const rows = piecesOf(it).map((p, i) => [p, i]).sort((a, b) => fits(b[0]) - fits(a[0]));
  openSheet(t('Which one is it?'), `<div class="itemhead"><h2>${esc(show(it, 'name') || t('Untitled'))}</h2></div>
    <p class="muted small-text">${t('You have {n}, and their tags can be the same.', { n: totalOf(piecesOf(it)) })}</p>
    ${rows.map(([p, i]) => pieceRowHTML(p, i)).join('')}<button type="button" class="btn ghost wide pieceadd" id="wpAll">${t('Open the whole item')}</button>`, () => {
    $$('#sheetBody [data-piece]').forEach(b => b.onclick = () => pieceSheet(it, +b.dataset.piece));
    $('#wpAll').onclick = () => showItem(it.id);
  });
}
