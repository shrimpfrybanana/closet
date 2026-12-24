/* Underwear, bras and Heattech layers stay out of the closet and Try-ons lists until the eye button is tapped.
   item.private (true or false) is the user's own choice for an item; without it, the item's name and type decide.
   The switch is never saved: closing or leaving the app hides them again. This is not a passcode. */
'use strict';
Object.assign(ZH, {
  'Show hidden items': '顯示隱藏的項目', 'Hidden items': '隱藏的項目', 'Hidden': '隱藏', 'Showing': '顯示中',
  'Underwear, bras and Heattech layers stay out of your closet and try-ons until you show them, here or with the eye button. They hide again when you leave the app.': '內褲、內衣和 Heattech 發熱衣褲不會出現在衣櫃和試穿裡。要看的時候，在這裡或按眼睛按鈕顯示。離開 App 後會再次隱藏。',
  'To hide or show one item, open it and use "Keep off the front page".': '要單獨隱藏或顯示某一件，請打開它，使用「不要顯示在首頁」。',
  'Keep off the front page': '不要顯示在首頁', 'Hidden from the front page': '已從首頁隱藏', 'Back on the front page': '已放回首頁',
  '1 hidden item matches.': '有 1 件隱藏的項目符合。', '{n} hidden items match.': '有 {n} 件隱藏的項目符合。',
});

const UNDERWEAR = /\b(bras?|bralettes?|underwear|undershirts?|panty|panties|briefs?|boxers?|lingerie|shapewear)\b|內衣|內褲|胸罩|文胸|塑身|衛生衣|衛生褲/i;
// A T-shirt or dress with a built-in bra is worn as a top.
const WORN_OUTSIDE = /t-?shirt|t恤|dress|洋裝/i;
const HEATTECH = /heat\s?tech|發熱衣|發熱褲/i;
const HEATTECH_OUTER = /\b(socks?|gloves?|mittens?|hats?|caps?|beanies?|scarf|scarves|snood|blankets?|slippers?|jeans|denim|coats?|jackets?|parkas?|skirts?|trousers|pants)\b|襪|手套|帽|圍巾|脖圍|毯|拖鞋|牛仔|外套|裙|長褲|寬褲/i;
function looksPrivate(it) {
  if (UNDERWEAR.test(it.type || '')) return true;
  const name = `${it.name || ''} ${otherName(it.name || '')}`;
  if (HEATTECH.test(name)) return !HEATTECH_OUTER.test(`${name} ${it.type || ''}`);
  return UNDERWEAR.test(name) && !WORN_OUTSIDE.test(name);
}
const isPrivate = it => it.private ?? it._p; // _p: looksPrivate, kept by indexItem
const isHidden = it => !S.showPrivate && isPrivate(it);
const visibleItems = () => S.items.filter(it => !isHidden(it));

function setShowPrivate(on) { S.showPrivate = on; render(); }
function renderEye() {
  const b = $('#eyeBtn');
  b.classList.toggle('hidden', !S.items.some(isPrivate));
  b.classList.toggle('on', S.showPrivate); b.setAttribute('aria-pressed', S.showPrivate);
}
// When nothing shown matches a search, say that something hidden does.
function hiddenMatchHTML(n) {
  return n ? `<p>${n === 1 ? t('1 hidden item matches.') : t('{n} hidden items match.', { n })}</p><button class="btn" data-show-private>${t('Show hidden items')}</button><br>` : '';
}
const privateRowsHTML = () => `<h3>${t('Hidden items')}</h3>
    ${segHTML('privSeg', ['Hidden', 'Showing'], S.showPrivate ? 'Showing' : 'Hidden')}
    <p class="muted small-text">${t('Underwear, bras and Heattech layers stay out of your closet and try-ons until you show them, here or with the eye button. They hide again when you leave the app.')} ${t('To hide or show one item, open it and use "Keep off the front page".')}</p>`;
const privateSwitchHTML = it => `<div class="rows"><button type="button" class="row" id="aPriv" role="switch" aria-checked="${!!isPrivate(it)}"><span>${t('Keep off the front page')}</span><span class="switch"></span></button></div>`;
function bindPrivateSwitch(it) {
  $('#aPriv').onclick = async () => {
    it.private = !isPrivate(it); await saveItem(it);
    $('#aPriv').setAttribute('aria-checked', it.private);
    toast(t(it.private ? 'Hidden from the front page' : 'Back on the front page'));
  };
}
document.addEventListener('visibilitychange', () => { if (document.hidden && S.showPrivate) setShowPrivate(false); });
document.addEventListener('click', e => { if (e.target.closest('[data-show-private]')) setShowPrivate(true); });
