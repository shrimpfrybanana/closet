/* Where each piece is right now: item.location, any words the user likes. It is separate from item.place, where it was tried or bought.
   The list of places to pick from is whatever the items already use, so no place names are kept in this public file. */
'use strict';
Object.assign(ZH, {
  'Where it is now': '現在放在哪裡', 'Set where it is': '設定放在哪裡', 'Where is it now?': '現在放在哪裡？', 'Change': '更改',
  'A new place': '新的地點', 'Type a place': '輸入地點', 'Home, suitcase, storage…': '家、行李箱、收納箱…', 'Clear location': '清除地點',
  'Now in {place}': '已改放在「{place}」', 'Location cleared': '已清除地點',
  'Anywhere': '所有地點', 'Owned, no location yet': '擁有但未設定地點',
});
const NO_LOC = '?'; // the filter for owned pieces without a location; a real place key can't clash, see locKey
const locKey = s => { const k = String(s || '').trim().toLowerCase(); return k && '=' + k; };
// One name per place wherever it appears, so it follows the menus and not the item's own language.
const locText = s => valueIn(uiLang(), 'location', String(s || '').trim());
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';

// Every place an item's pieces are in. '' stands for a piece without one.
const locsOf = it => hasPieces(it) ? [...new Map(it.pieces.map(p => [locKey(p.location), (p.location || '').trim()])).values()] : [(it.location || '').trim()];
// Every place in use, the one with the most pieces first. "home" and "Home" are one place. Recycled and returned pieces are no longer there.
function locList() {
  const m = new Map();
  S.items.forEach(it => piecesOf(it).forEach(p => { const name = (p.location || '').trim(), k = locKey(name); if (!k) return; const e = m.get(k) || m.set(k, { k, name, n: 0 }).get(k); if (!['Recycled', 'Returned'].includes(it.status)) e.n += p.n; }));
  return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
// What was typed, in the spelling already used for that place, in either language.
function knownLoc(typed) {
  const k = locKey(typed);
  return locList().find(e => [e.name, valueIn('zh', 'location', e.name), valueIn('en', 'location', e.name)].some(n => locKey(n) === k))?.name || String(typed || '').trim();
}
const matchesLoc = it => S.loc === 'All' || (S.loc === NO_LOC ? it.status === 'Owned' && locsOf(it).includes('') : locsOf(it).some(l => locKey(l) === S.loc));
function locOptions() {
  const list = locList().map(e => [e.k, `${locText(e.name)} (${nPieces(e.n)})`]);
  if (S.loc !== 'All' && S.loc !== NO_LOC && !list.some(([k]) => k === S.loc)) list.push([S.loc, `${locText(S.loc.slice(1))} (${nPieces(0)})`]);
  return [['All', t('Anywhere')], ...list, [NO_LOC, t('Owned, no location yet')]];
}

/* Moving a piece must not change where it was bought. Older items have no place of their own and placeOf guesses it
   partly from the location, so the guess is written down before the location changes. */
function setLocation(it, loc) {
  loc = knownLoc(loc); if (locsOf(it).every(l => l === loc)) return;
  it.place = placeOf(it); it.location = loc; it.pieces?.forEach(p => { p.location = loc; });
}

const cardLocHTML = it => { const l = locsOf(it).filter(Boolean); return l.length ? `<span class="sub loc">${PIN}<span>${esc(l.map(locText).join(', '))}</span></span>` : ''; };
// Pieces that aren't owned have no location to keep, unless one is already there.
const wantsLoc = it => it.status === 'Owned' || !!locKey(it.location);
const locRowHTML = it => `<button type="button" class="locrow${wantsLoc(it) ? '' : ' hidden'}" id="aLoc">${PIN}<span>${locKey(it.location) ? `<span class="muted small-text">${t('Where it is now')}</span><b>${esc(locText(it.location))}</b>` : `<b>${t('Set where it is')}</b>`}</span>${locKey(it.location) ? `<span class="do">${t('Change')}</span>` : ''}</button>`;

function locSheet(it) {
  // Pieces in different places have no location in common. Then an empty box means nothing was chosen, unless Clear was tapped.
  const mixed = locsOf(it).length > 1, back = () => showItem(it.id); let clear = false;
  openSheet(t('Where is it now?'), `<div class="muted">${esc(show(it, 'name') || t('Untitled'))}</div>
    <form class="f" id="locF"><div class="picks places" id="locPick">${locList().map(locChipHTML).join('')}</div>
      <label for="locIn">${t(locList().length ? 'Or type a new place' : 'Type a place')}</label><input id="locIn" autocomplete="off" enterkeyhint="done" value="${esc(locText(it.location))}" placeholder="${t('Home, suitcase, storage…')}">
      <div class="btnrow even"><button type="button" class="btn ghost" id="locCancel">${t('Cancel')}</button><button class="btn">${t('Save')}</button></div></form>
    ${locsOf(it).some(Boolean) ? `<button type="button" class="btn small danger wide" id="locClear">${t('Clear location')}</button>` : ''}`, () => {
    const box = $('#locIn');
    const mark = () => {
      $$('#locPick button').forEach(b => { const on = locKey(b.dataset.v) === locKey(box.value); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('#locClear')?.classList.toggle('picked', clear);
    };
    const set = (v, clearing = false) => { box.value = v; clear = clearing; sheetOpts.dirty = true; mark(); };
    $$('#locPick button').forEach(b => b.onclick = () => set(b.classList.contains('on') ? '' : b.dataset.v));
    box.oninput = () => { clear = false; mark(); }; mark();
    if ($('#locClear')) $('#locClear').onclick = () => set(clear ? locText(it.location) : '', !clear);
    $('#locCancel').onclick = () => leaveSheet(true);
    $('#locF').onsubmit = async e => { e.preventDefault(); const v = box.value.trim();
      if (!v && mixed && !clear || !mixed && locKey(v) === locKey(locText(it.location))) return back();
      setLocation(it, v); await saveItem(it); back(); toast(it.location ? t('Now in {place}', { place: locText(it.location) }) : t('Location cleared')); };
  }, { form: true, back, fit: true });
}
