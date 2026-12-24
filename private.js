/* Photos that may show the user's body are covered until the eye button is tapped. The items themselves always show.
   Covered by default: every photo of underwear, bras and Heattech layers, except shop pictures and
   label photos. Marks come first:
     S.photoMarks[photo id] = true (cover) or false (show), in meta "photoMarks" and in backups
     item.private = true or false, for all photos of an item
   Covering happens in coverPhotos, which every list and page goes through before loading its images (lazyImgs), so a new screen
   needs nothing extra. The eye is never saved: leaving the app covers the photos again. This is not a passcode. */
'use strict';
Object.assign(ZH, {
  'Show hidden photos': '顯示隱藏的照片', 'Hidden photos': '隱藏的照片', 'Hidden': '隱藏', 'Showing': '顯示中', 'Photo hidden': '照片已隱藏',
  'Your photos of underwear, bras and Heattech layers are covered until you show them, here or with the eye button. Shop pictures always show. Yours are covered again when you leave the app.': '內褲、內衣和 Heattech 發熱衣褲的個人照片會先遮住，商品圖片照常顯示。要看的時候，在這裡或按眼睛按鈕顯示。離開 App 後會再次遮住。',
  'To cover or show one photo, open it full screen. To do it for a whole item, use "Hide my photos of this item" on its page.': '要遮住或顯示單張照片，請把照片放大。要處理整件，請在該項目頁面使用「隱藏這件的個人照片」。',
  'Hide my photos of this item': '隱藏這件的個人照片', 'Your photos of this item are hidden': '已隱藏這件的個人照片', 'Your photos of this item are showing': '已顯示這件的個人照片',
  'Hide this photo': '隱藏這張照片', 'Always show this photo': '一律顯示這張照片', 'This photo will always show': '這張照片會一律顯示',
  'Checked {n} photos': '已核對 {n} 張照片',
  'Some photos here are hidden.': '這裡有些照片已隱藏。',
});

const UNDERWEAR = /\b(bras?|bralettes?|underwear|undershirts?|panty|panties|briefs?|boxers?|lingerie|shapewear)\b|內衣|內褲|胸罩|文胸|塑身|衛生衣|衛生褲/i;
// A T-shirt or dress with a built-in bra is worn as a top.
const WORN_OUTSIDE = /t-?shirt|t恤|dress|洋裝/i;
const HEATTECH = /heat\s?tech|發熱衣|發熱褲/i;
const HEATTECH_OUTER = /\b(socks?|gloves?|mittens?|hats?|caps?|beanies?|scarf|scarves|snood|blankets?|slippers?|jeans|denim|coats?|jackets?|parkas?|skirts?|trousers|pants)\b|襪|手套|帽|圍巾|脖圍|毯|拖鞋|牛仔|外套|裙|長褲|寬褲/i;
function looksPrivate(it) {
  if (UNDERWEAR.test(it.type || '')) return true;
  const name = `${it.name || ''} ${otherName(it)}`;
  if (HEATTECH.test(name)) return !HEATTECH_OUTER.test(`${name} ${it.type || ''}`);
  return UNDERWEAR.test(name) && !WORN_OUTSIDE.test(name);
}
// Pictures from the first import that came from a shop's page have ids of this form. Photos added in the app never do (see uid).
const isShopPicture = p => /^p[0-9a-f]{12}$/.test(p);
const isPrivate = it => it.private ?? it._p; // _p: looksPrivate, kept by indexItem
const ownPhotos = it => [...(it.photoIds || []), ...(it.tries || []).flatMap(x => x.photoIds || [])];

/* ---------- which photos are covered ---------- */
let privatePids = null; // photos of private items; worked out when needed, and again after any item changes (indexItem)
function isPrivatePhoto(p) {
  privatePids ||= new Set(S.items.filter(isPrivate).flatMap(ownPhotos).filter(p => !isShopPicture(p)));
  return S.photoMarks[p] ?? privatePids.has(p);
}
const isCovered = p => !S.showPrivate && isPrivatePhoto(p);
// The photo for a card: the cover, or another one if the cover is hidden. Only when all are hidden is it a covered one.
function cardPhoto(it) {
  const c = coverId(it);
  return c && isCovered(c) ? ownPhotos(it).find(p => !isCovered(p)) || c : c;
}

const savePhotoMarks = () => putOne('meta', { k: 'photoMarks', v: S.photoMarks });
async function loadPhotoMarks() { S.photoMarks = (await getOne('meta', 'photoMarks'))?.v || {}; }
// From a backup or a file of checked photos. What was marked on this phone stays.
async function mergePhotoMarks(marks) {
  const add = Object.entries(marks || {}).filter(([p, v]) => typeof v === 'boolean' && !(p in S.photoMarks));
  if (add.length) { Object.assign(S.photoMarks, Object.fromEntries(add)); await savePhotoMarks(); }
  return add.length;
}
// Before photos move to another item: hidden ones stay hidden there, whatever that item is.
async function keepHidden(pids) {
  const pin = pids.filter(p => !(p in S.photoMarks) && isPrivatePhoto(p)); if (!pin.length) return;
  pin.forEach(p => { S.photoMarks[p] = true; }); await savePhotoMarks();
}

/* ---------- covering them on screen ---------- */
const EYE_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>';
// Swaps images for covers and back, in place, so forms and scroll positions stay as they are.
function coverPhotos(root) {
  $$('img[data-pid]', root).filter(i => isCovered(i.dataset.pid)).forEach(i => {
    const c = document.createElement('span'); Object.assign(c.dataset, { covered: i.dataset.pid, kind: i.dataset.kind || 'thumb' });
    c.className = 'covered'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', t('Photo hidden')); c.innerHTML = EYE_OFF;
    i.replaceWith(c);
  });
  $$('[data-covered]', root).filter(c => !isCovered(c.dataset.covered)).forEach(c => {
    const i = document.createElement('img'); i.alt = ''; Object.assign(i.dataset, { pid: c.dataset.covered, kind: c.dataset.kind });
    c.replaceWith(i);
  });
}
function setShowPrivate(on) {
  S.showPrivate = on; render();
  lazyImgs(document); markViewer?.();
}
function renderEye() {
  const b = $('#eyeBtn');
  b.classList.toggle('hidden', !S.showPrivate && !S.items.some(it => ownPhotos(it).some(isPrivatePhoto)));
  b.classList.toggle('on', S.showPrivate); b.setAttribute('aria-pressed', S.showPrivate);
}
const showPhotosBtn = () => `<button type="button" class="btn small ghost" data-show-private>${t('Show hidden photos')}</button>`;

/* ---------- marking them ---------- */
async function markPhoto(p, hide) {
  S.photoMarks[p] = hide; await savePhotoMarks();
  lazyImgs(document); renderEye(); toast(t(hide ? 'Photo hidden' : 'This photo will always show'));
}
// The button under a full-screen photo.
function photoMarkHTML(p, hidden = isPrivatePhoto(p)) {
  if (isCovered(p)) return showPhotosBtn();
  return `<button type="button" class="btn small ghost" id="viewerMark" data-stage>${t(hidden ? 'Always show this photo' : 'Hide this photo')}</button>`;
}
const privateRowsHTML = () => `<h3>${t('Hidden photos')}</h3>
    ${segHTML('privSeg', ['Hidden', 'Showing'], S.showPrivate ? 'Showing' : 'Hidden')}
    <p class="muted small-text">${t('Your photos of underwear, bras and Heattech layers are covered until you show them, here or with the eye button. Shop pictures always show. Yours are covered again when you leave the app.')} ${t('To cover or show one photo, open it full screen. To do it for a whole item, use "Hide my photos of this item" on its page.')}</p>`;
const privateSwitchHTML = it => `<div class="rows"><button type="button" class="row" id="aPriv" data-stage role="switch" aria-checked="${!!isPrivate(it)}"><span>${t('Hide my photos of this item')}</span><span class="switch"></span></button></div>`;
// Switching the whole item starts over: marks on its single photos are dropped.
function bindPrivateSwitch(it) {
  const b = $('#aPriv'), draw = on => b.setAttribute('aria-checked', !!on);
  b.onclick = () => {
    const on = !(staged('private') ?? isPrivate(it)); draw(on);
    if (on === !!isPrivate(it)) return unstage('private');
    stage('private', { value: on, text: t(on ? 'Hide my photos of this item' : 'Show my photos of this item'), undo: () => draw(isPrivate(it)), apply: async () => {
      it.private = on; ownPhotos(it).forEach(p => { delete S.photoMarks[p]; });
      await savePhotoMarks(); await saveItem(it); lazyImgs(document);
      toast(t(on ? 'Your photos of this item are hidden' : 'Your photos of this item are showing'));
    } });
  };
}
document.addEventListener('visibilitychange', () => { if (document.hidden && S.showPrivate) setShowPrivate(false); });
document.addEventListener('click', e => { if (e.target.closest('[data-show-private]')) setShowPrivate(true); });
