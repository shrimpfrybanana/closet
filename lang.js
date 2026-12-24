/* Languages. The app itself is always in English. Two modes, chosen by the button in the header or in More, decide
   which language product names are in:
   'place': the language of where the item was tried or bought (Taiwan → Chinese, US → English).
   'zh':    the official Chinese name wherever one is known, otherwise the name as it was recorded.
   Only names change. Colors, notes and everything else stay as the user recorded them.
   This file is public. The names of the user's own products are data: they live in IndexedDB (meta 'tr'), and travel in
   backup files as header.tr = { names: { product number: official Chinese name }, zh / en: { recorded name: other name } }. */
'use strict';
// Not shown any more. Other files still add their Chinese interface text to it.
const ZH = {};

/* Generic words used inside item values. The colors are only for searching in Chinese. */
const COLORS = { 'OFF WHITE': '米白', 'WHITE': '白色', 'LIGHT GRAY': '淺灰', 'DARK GRAY': '深灰', 'GRAY': '灰色', 'BLACK': '黑色', 'LIGHT PINK': '淺粉', 'PINK': '粉紅', 'RED': '紅色', 'WINE': '酒紅',
  'ORANGE': '橘色', 'NATURAL': '自然色', 'LIGHT BEIGE': '淺米', 'BEIGE': '米色', 'WHITE BEIGE': '米白', 'LIGHT BROWN': '淺棕', 'BROWN': '棕色', 'DARK BROWN': '深棕', 'KHAKI': '卡其', 'CREAM': '奶油色', 'YELLOW': '黃色',
  'LIGHT GREEN': '淺綠', 'GREEN': '綠色', 'DARK GREEN': '深綠', 'OLIVE': '橄欖綠', 'LIGHT BLUE': '淺藍', 'BLUE': '藍色', 'DARK BLUE': '深藍', 'NAVY': '海軍藍', 'LIGHT PURPLE': '淺紫', 'PURPLE': '紫色',
  'TNF BLACK': 'TNF 黑', 'WHITE DUNE': '沙丘白' };
const TYPES = { 'Tops:Short': 'Short sleeve', 'Tops:Long': 'Long sleeve' };
const MEASURES = { '胸寬': 'Chest width', '連肩袖長': 'Sleeve (from neck)', '身長': 'Body length', '臀圍': 'Hip', '肩寬': 'Shoulder width', '腰圍': 'Waist', '褲襠 Rise / 內褲側邊長': 'Rise / side length',
  '下擺寬度 Hem': 'Hem width', '大腿寬': 'Thigh width', '褲內襠長 Inseam': 'Inseam', '全長': 'Full length' };

const hasZh = s => /[\u3400-\u9fff]/.test(s || '');
const Lang = { mode: 'place', tr: { zh: {}, en: {}, names: {} } };
try { if (localStorage.getItem('langMode') === 'zh') Lang.mode = 'zh'; } catch (_) {}
const uiLang = () => 'en';
const dateLocale = () => 'en-US';

// `lang` is unused: interface text has only one language.
function tIn(lang, text, vars = {}) {
  return text.replace(/\{(\w+)\}/g, (m, k) => k in vars ? vars[k] : m);
}
const t = (text, vars) => tIn(uiLang(), text, vars);

/* ---------- where an item is from ---------- */
const PLACES = { TW: 'Taiwan', US: 'US' };
const herePlace = () => { try { return /^Asia\//.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? 'TW' : 'US'; } catch (_) { return 'US'; } };
// An explicit place wins. Otherwise the currency paid says more than `location`, which is where the item is kept now.
function placeOf(it) {
  if (PLACES[it.place]) return it.place;
  const price = String(it.price || ''), url = it.url || '';
  if (/NT/i.test(price)) return 'TW';
  if (/^\s*(US)?\$/.test(price)) return 'US';
  if (/\/us\/en\b/.test(url)) return 'US';
  if (/^(us|usa|美國)$/i.test(it.location || '')) return 'US';
  if (/\/tw\/|zh-hant-tw|\.tw\//i.test(url) || it.location) return 'TW';
  return hasZh([it.name, it.color, it.material].join('')) ? 'TW' : 'US';
}
const tryPlace = (it, x) => PLACES[x.place] ? x.place : (/NT/i.test(x.price || '') ? 'TW' : (x.price ? 'US' : placeOf(it)));
const langFor = place => Lang.mode === 'zh' || place === 'TW' ? 'zh' : 'en';
const itemLang = it => langFor(placeOf(it));
const placeOptions = sel => Object.entries(PLACES).map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${t(l)}</option>`).join('');

/* ---------- item values ---------- */
const colorZh = s => String(s || '').split(' / ').map(p => p.replace(/^(\d+\s+)?([A-Za-z][A-Za-z ]*?)(\s*\*\d+)?$/, (m, code, name) => COLORS[name.toUpperCase()] || '')).join(' ');
const nameKey = it => String(it.productNo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function nameIn(lang, it) {
  const s = it.name || '';
  if (lang === 'zh' && hasZh(s) || lang === 'en' && s && !hasZh(s)) return s;
  return lang === 'zh' && Lang.tr.names[nameKey(it)] || Lang.tr[lang][s] || s;
}
function valueIn(lang, field, text, cat) {
  const s = String(text ?? '');
  if (field === 'measure') return MEASURES[s] || s;
  if (field === 'type') return TYPES[cat + ':' + s] || s;
  return s;
}
const show = (it, field) => field === 'name' ? nameIn(itemLang(it), it) : valueIn(itemLang(it), field, it[field], it.cat);
const showNote = s => s || '';
function money(price, place) {
  const p = String(price || ''); if (!p) return '';
  return /^\s*[\d.]/.test(p) ? (place === 'TW' ? 'NT$' : '$') + p : p;
}
// Both names, and colors in Chinese, so search finds an item whichever language is typed.
function searchWords(it) {
  const place = placeOf(it);
  return [nameIn('zh', it), nameIn('en', it), valueIn('en', 'type', it.type, it.cat), colorZh(it.color), ...(it.tries || []).map(x => colorZh(x.color)),
    PLACES[place], { TW: '台灣', US: '美國' }[place]];
}

/* ---------- the user's product names ---------- */
// An earlier version had a file of unofficial translations to import. These are fingerprints of its entries, so that
// they are dropped from phones and backups that have them, while names the user typed are kept.
const UNOFFICIAL = new Set('12nmcpe 13oo8v6 1482xvo 14dpwis 15pxf08 163tv8s 16astm0 16nll7y 16nwbz1 17g9mod 17jqka5 18owt82 1bgo6ah 1bjn51r 1c0u1a0 1dwdpy1 1ee7oz9 1h1n595 1h722bj 1i0a0dd 1i41ove 1i6hx0m 1ix2ery 1jno720 1kq1hqj 1kxdhty 1kxo9jp 1moq3kl 1mp1uj0 1n1oqac 1ou4irp 1p8w48x 1pf97vc 1q3q10t 1q7y0cp 1qbvc4j 1rogrxr 1rx6tem 1scikqi 1sx3n73 1te7iwv 1tz4o0s 1u4g1hp 3mt0hi 4cvvws 4d1fs3 4xva02 62rrx8 94526c abmezj amkiw avipc7 b9zjhc cbih7r cdswcy dc4ih8 djowoh e1vxx5 ew7mpz h7fk3x isq9rv jh6li7 ky90wu pim8od pssel1 q7mllp qs0rce rg89l3 rjhan5 sib4ik t3w5un t7ehzr u8xnxm uti6ix wh6rcz whmhvq wo5ksw xbl2zm xfb1mr xu0y5x y397zp y67vg1 z6d23t'.split(' '));
function fingerprint(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}
function mergeTranslations(x) {
  let n = 0;
  for (const l of ['zh', 'en', 'names']) for (const [k, v] of Object.entries(x?.[l] || {})) {
    if (typeof v !== 'string' || !v || l === 'zh' && UNOFFICIAL.has(fingerprint(k + '\n' + v))) continue;
    Lang.tr[l][k] = v; n++;
  }
  return n;
}
const otherLang = it => hasZh(it.name) ? 'en' : 'zh';
// Takes an item, or just a recorded name.
const otherName = x => { const it = typeof x === 'string' ? { name: x } : x, s = nameIn(otherLang(it), it); return s === (it.name || '') ? '' : s; };
// A Chinese name belongs to the product number when there is one, because recorded names can be shared by several products.
function setOtherName(it, value) {
  if (value === otherName(it)) return;
  const l = otherLang(it), byNo = l === 'zh' && nameKey(it);
  if (byNo) delete Lang.tr.names[byNo];
  delete Lang.tr[l][it.name];
  if (value) { if (byNo) Lang.tr.names[byNo] = value; else Lang.tr[l][it.name] = value; }
}

/* ---------- switching ---------- */
function applyStatic() {
  for (const [attr, set] of [['data-t', (e, s) => { e.textContent = s; }], ['data-t-ph', (e, s) => { e.placeholder = s; }], ['data-t-label', (e, s) => e.setAttribute('aria-label', s)]])
    document.querySelectorAll(`[${attr}]`).forEach(e => set(e, t(e.getAttribute(attr))));
  const b = document.getElementById('langBtn');
  if (b) b.textContent = t(Lang.mode === 'zh' ? 'By place' : 'Chinese');
}
function setLangMode(mode) {
  Lang.mode = mode === 'zh' ? 'zh' : 'place';
  try { localStorage.setItem('langMode', Lang.mode); } catch (_) {}
  applyStatic();
}
