/* Languages. Two modes, chosen by the button in the header or in More:
   'place': menus in English, each item in the language of where it was tried or bought (Taiwan → Chinese, US → English).
   'zh':    everything in Traditional Chinese.
   t(text) translates interface text. show(it, field) gives an item's value in the language it should be displayed in.
   This file is public, so it holds only generic words. Translations of the user's own item names and notes are
   data: they live in IndexedDB (meta 'tr'), and travel in backup files as header.tr. */
'use strict';
const ZH = {
  // navigation, search, filters
  'Closet': '衣櫃', 'Try-ons': '試穿', 'Add': '新增', 'More': '更多',
  'Search name, color, size, code, notes…': '搜尋名稱、顏色、尺寸、編號、備註…',
  'Scan to find': '掃描搜尋', 'Scan tag to log a try-on or comment': '掃描吊牌記錄試穿或備註',
  'All types': '所有類別', 'Any status': '所有狀態', 'All brands': '所有品牌', 'Sort: {by}': '排序：{by}',
  'Recent': '最近', 'Name': '名稱', 'Brand': '品牌', 'Price': '價格',
  '{n} of {total}': '{n} / {total} 件', '{n} tries': '{n} 次試穿',
  'No photo': '沒有照片', '(untitled)': '（未命名）', 'No matches.': '找不到符合的項目。',
  'Your closet is empty.': '衣櫃是空的。', 'Import closet file': '匯入衣櫃檔案',
  'No try-ons yet. Tap the scan button in a store.': '還沒有試穿紀錄。在店裡按掃描按鈕開始。',
  // categories and statuses
  'Tops': '上衣', 'Bottoms': '下身', 'Others': '其他', 'Owned': '擁有', 'Tried': '試穿過', 'Wishlist': '想買', 'Recycled': '已回收',
  // language
  'Language': '語言', 'By place': '依地點', 'All Chinese': '全中文',
  'By place shows each item in the language of where you tried or bought it: Chinese for Taiwan, English for the US.': '「依地點」會用試穿或購買地點的語言顯示每件衣物：台灣用中文，美國用英文。',
  'Taiwan': '台灣', 'US': '美國', 'Tried in': '試穿地點', 'Tried / bought in': '試穿／購買地點',
  'Name in the other language (optional)': '另一種語言的名稱（選填）', '中文名稱 or English name': '中文名稱或英文名稱',
  // more
  'Items': '件數', 'Storage used': '已用空間', 'Protected from cleanup': '防止系統清除', 'Yes': '是', 'No — add to Home Screen': '否，請加入主畫面',
  'Last backup': '上次備份', 'Never': '從未', 'Back up closet': '備份衣櫃', 'Import / restore file': '匯入／還原檔案',
  "Everything is stored only on this device. Back up regularly and keep the file in iCloud Drive or Files. Importing a file merges it into your closet; items with the same ID are replaced by the file's version.": '所有資料只存在這台裝置上。請定期備份，並把檔案存到 iCloud 雲碟或「檔案」。匯入時會合併到現有衣櫃，ID 相同的項目會被檔案裡的版本取代。',
  'Scan tag → open on Uniqlo': '掃描吊牌 → 開啟 Uniqlo', 'Scan → Uniqlo page': '掃描 → Uniqlo 頁面', 'Open on Uniqlo': '開啟 Uniqlo',
  "Code {code} isn't linked to an item yet. Type the 6-digit product number printed above the color code on the tag (e.g. 251-485303).": '條碼 {code} 還沒有連結到任何項目。請輸入吊牌上色號上方的 6 位數商品編號（例如 251-485303）。',
  'Product number': '商品編號', 'Open': '開啟',
  // item page
  'Close': '關閉', 'Edit': '編輯', 'Item': '項目', 'Tried before:': '之前試穿：', 'size {size}': '尺寸 {size}',
  'Add note': '新增備註', 'Log try-on': '記錄試穿', 'Add photos': '新增照片', 'Scan to link tag': '掃描連結吊牌', 'Uniqlo page': 'Uniqlo 頁面', 'Look up': '上網查',
  'Status': '狀態', 'Product no.': '商品編號', 'Type': '款式', 'Size': '尺寸', 'Color': '顏色', 'Material': '材質', 'Gender': '性別', 'Date': '日期', 'Tag codes': '吊牌條碼',
  'Try-ons ({n})': '試穿（{n}）', 'Notes': '備註', 'Delete item': '刪除項目',
  'Delete this item? Its photos stay in backups until the next backup.': '要刪除這個項目嗎？照片會留在現有的備份檔裡，直到下次備份。',
  'Saving photos…': '儲存照片中…', 'Link a tag to this item': '把吊牌連結到這個項目', 'Tag linked': '已連結吊牌',
  // forms
  'Note': '備註', 'What do you think of it?': '你覺得怎麼樣？', 'Save note': '儲存備註', 'Note saved': '已儲存備註',
  'Size tried': '試穿尺寸', 'Tag code': '吊牌條碼', 'How did it fit?': '合身嗎？', 'fit, length, fabric, verdict…': '版型、長度、布料、結論…',
  'Save try-on': '儲存試穿', 'Try-on saved': '已儲存試穿', 'Add item': '新增項目', 'Edit item': '編輯項目', 'Scan tag': '掃描吊牌',
  'Category': '類別', 'Where': '放在哪裡', 'Home / US': 'Home / US', 'Comment': '評語',
  'Measurements (one per line, e.g. 身長: 64)': '尺寸測量（每行一項，例如 身長: 64）', 'Tag codes (comma separated)': '吊牌條碼（用逗號分隔）', 'Link': '連結',
  'Save': '儲存', 'Saved': '已儲存', 'Scan tag for new item': '掃描新項目的吊牌', 'You already have this:': '你已經有這件：',
  'Tap one to open it, or keep filling in to add a new item.': '點一下即可開啟，或繼續填寫來新增項目。',
  // scanner
  'Cancel': '取消', 'Go': '確定', 'or type code / product no. (e.g. 485303)': '或輸入條碼／商品編號（例如 485303）',
  'Point at the barcode on the tag': '對準吊牌上的條碼', 'Camera scanner unavailable — type the code below.': '無法使用相機掃描，請在下方輸入條碼。',
  'Camera not available ({why}). Type the code below.': '無法使用相機（{why}）。請在下方輸入條碼。',
  'Code: {code}': '條碼：{code}', 'Nothing in your closet matches yet.': '衣櫃裡還沒有符合的項目。', 'Search your closet to link this tag': '搜尋衣櫃來連結這個吊牌',
  'name or 6-digit product no.': '名稱或 6 位數商品編號', 'New item with this code': '用這個條碼新增項目',
  'Find in closet': '在衣櫃中尋找', 'Scan results': '掃描結果', 'Scan tag to log try-on / note': '掃描吊牌記錄試穿／備註', 'What you have': '已有的紀錄',
  'Open item': '開啟項目', 'Which item is this?': '這是哪一件？',
  "New tag. Pick the item it belongs to (it'll remember this code) or create a new one.": '新吊牌。請選擇它屬於哪一件（會記住這個條碼），或新增一件。',
  // backup and import
  'Preparing backup…': '準備備份中…', 'Reading {name} ({mb} MB)…': '讀取 {name}（{mb} MB）…', 'Importing…': '匯入中…',
  '"{name}" is not a closet file. Pick closet-import.closet.': '「{name}」不是衣櫃檔案。請選擇 .closet 檔案。',
  'Saving photos… {n} of {total}': '儲存照片中… {n} / {total}', 'Saving items…': '儲存項目中…',
  'Imported {n} items, {p} photos': '已匯入 {n} 件、{p} 張照片', 'Added {n} translations': '已加入 {n} 筆翻譯', 'Import failed: {why}': '匯入失敗：{why}',
};

/* Generic words used inside item values. */
const COLORS = { 'OFF WHITE': '米白', 'WHITE': '白色', 'LIGHT GRAY': '淺灰', 'DARK GRAY': '深灰', 'GRAY': '灰色', 'BLACK': '黑色', 'LIGHT PINK': '淺粉', 'PINK': '粉紅', 'RED': '紅色', 'WINE': '酒紅',
  'ORANGE': '橘色', 'NATURAL': '自然色', 'LIGHT BEIGE': '淺米', 'BEIGE': '米色', 'WHITE BEIGE': '米白', 'LIGHT BROWN': '淺棕', 'BROWN': '棕色', 'DARK BROWN': '深棕', 'KHAKI': '卡其', 'CREAM': '奶油色', 'YELLOW': '黃色',
  'LIGHT GREEN': '淺綠', 'GREEN': '綠色', 'DARK GREEN': '深綠', 'OLIVE': '橄欖綠', 'LIGHT BLUE': '淺藍', 'BLUE': '藍色', 'DARK BLUE': '深藍', 'NAVY': '海軍藍', 'LIGHT PURPLE': '淺紫', 'PURPLE': '紫色',
  'TNF BLACK': 'TNF 黑', 'WHITE DUNE': '沙丘白' };
const WORDS = { 'Female': '女', 'Male': '男', 'Unisex': '男女通用', 'Home': '家', 'US': '美國', 'Socks': '襪子', 'Bra': '內衣', 'Underwear': '內褲', 'Shoes': '鞋子', 'Jacket': '外套', 'Details': '細節',
  'Mid': '中長', 'Long': '長', 'Short': '短' };
const TYPES = { 'Tops:Short': ['Short sleeve', '短袖'], 'Tops:Long': ['Long sleeve', '長袖'], 'Bottoms:Short': ['Short', '短褲'], 'Bottoms:Long': ['Long', '長褲'] };
const MEASURES = { '胸寬': 'Chest width', '連肩袖長': 'Sleeve (from neck)', '身長': 'Body length', '臀圍': 'Hip', '肩寬': 'Shoulder width', '腰圍': 'Waist', '褲襠 Rise / 內褲側邊長': 'Rise / side length',
  '下擺寬度 Hem': 'Hem width', '大腿寬': 'Thigh width', '褲內襠長 Inseam': 'Inseam', '全長': 'Full length' };
const MEASURES_ZH = { '褲襠 Rise / 內褲側邊長': '褲襠／內褲側邊長', '下擺寬度 Hem': '下擺寬度', '褲內襠長 Inseam': '褲內襠長' };
// Longest first, so "Pocket Lining" is matched before "Lining".
const FABRIC = [['Waist & Inner Pants', '腰部與內褲'], ['Cotton - Recycled Fiber', '棉（再生纖維）'], ['uses recycled polyester fiber', '使用再生聚酯纖維'], ['Pocket Lining', '口袋布'], ['Hood Lining', '連帽襯裏'], ['Minimum', '至少'],
  ['Polyurethane', '聚氨酯纖維'], ['Polyester', '聚酯纖維'], ['Polyamide', '聚醯胺纖維'], ['Elastane', '彈性纖維'], ['Spandex', '彈性纖維'], ['Acrylic', '壓克力纖維'], ['Cashmere', '喀什米爾羊絨'], ['Cotton', '棉'], ['Rayon', '嫘縈'],
  ['Nylon', '聚醯胺纖維'], ['Modal', '莫代爾纖維'], ['Lyocell', '萊賽爾纖維'], ['Linen', '亞麻'], ['Wool', '羊毛'], ['Silk', '蠶絲'], ['Filling', '填充物'], ['Lining', '襯裏'], ['Outer', '外側'], ['Shell', '表布'], ['Down', '羽絨'],
  ['Face', '表面'], ['Back', '背面'], ['Body', '大身'], ['Tape', '織帶'], ['Rib', '羅紋部分']];

const hasZh = s => /[\u3400-\u9fff]/.test(s || '');
const Lang = { mode: 'place', tr: { zh: {}, en: {} } };
try { if (localStorage.getItem('langMode') === 'zh') Lang.mode = 'zh'; } catch (_) {}
const uiLang = () => Lang.mode === 'zh' ? 'zh' : 'en';
const dateLocale = () => Lang.mode === 'zh' ? 'zh-TW' : undefined;

function tIn(lang, text, vars = {}) {
  const s = lang === 'zh' ? ZH[text] || text : text;
  return s.replace(/\{(\w+)\}/g, (m, k) => k in vars ? vars[k] : m);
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
function colorIn(lang, s) {
  if (lang !== 'zh') return s;
  return s.split(' / ').map(p => p.replace(/^(\d+\s+)?([A-Za-z][A-Za-z ]*?)(\s*\*\d+)?$/, (m, code, name, n) => {
    const z = COLORS[name.toUpperCase()]; return z ? (code || '') + z + (n || '') : m;
  })).join(' / ');
}
const fabricIn = (lang, s) => lang !== 'zh' ? s : FABRIC.reduce((a, [en, zh]) => a.replace(new RegExp(`\\b${en}\\b`, 'gi'), zh), s);
function valueIn(lang, field, text, cat) {
  const s = String(text ?? ''); if (!s) return '';
  const own = Lang.tr[lang][s]; if (own) return own;
  if (field === 'color') return colorIn(lang, s);
  if (field === 'material') return fabricIn(lang, s);
  if (field === 'measure') return (lang === 'zh' ? MEASURES_ZH[s] || WORDS[s] : MEASURES[s]) || s;
  if (field === 'type') { const y = TYPES[cat + ':' + s]; if (y) return y[lang === 'zh' ? 1 : 0]; }
  if (field === 'type' || field === 'location') return (lang === 'zh' && WORDS[s]) || s;
  if (field === 'gender') return lang === 'zh' ? s.split(', ').map(g => WORDS[g] || g).join('、') : s;
  return tIn(lang, s);
}
const show = (it, field) => valueIn(itemLang(it), field, it[field], it.cat);
// Notes and comments are the user's own words, so they're translated only in all-Chinese mode.
const showNote = s => Lang.mode === 'zh' ? Lang.tr.zh[s] || (s || '').replace(/^Tags: /m, '標籤：') : s || '';
function money(price, place) {
  const p = String(price || ''); if (!p) return '';
  return /^\s*[\d.]/.test(p) ? (place === 'TW' ? 'NT$' : '$') + p : p;
}
// Both languages, so search finds an item whichever one is showing.
function searchWords(it) {
  const out = [];
  for (const l of ['zh', 'en']) {
    for (const f of ['name', 'color', 'type', 'material', 'cat', 'status', 'location', 'gender']) out.push(valueIn(l, f, it[f], it.cat));
    for (const x of it.tries || []) out.push(valueIn(l, 'color', x.color));
  }
  for (const s of [it.comment, ...(it.tries || []).map(x => x.note), ...(it.notes || []).map(n => n.text)]) out.push(Lang.tr.zh[s]);
  out.push(tIn('zh', PLACES[placeOf(it)]), PLACES[placeOf(it)]);
  return out;
}

/* ---------- the user's translations ---------- */
function mergeTranslations(x) {
  let n = 0;
  for (const l of ['zh', 'en']) for (const [k, v] of Object.entries(x?.[l] || {})) if (typeof v === 'string' && v) { Lang.tr[l][k] = v; n++; }
  return n;
}
const otherLang = name => hasZh(name) ? 'en' : 'zh';
const otherName = name => Lang.tr[otherLang(name)][name] || '';
function setOtherName(name, value) { const m = Lang.tr[otherLang(name)]; if (value) m[name] = value; else delete m[name]; }

/* ---------- switching ---------- */
function applyStatic() {
  document.documentElement.lang = Lang.mode === 'zh' ? 'zh-Hant' : 'en';
  for (const [attr, set] of [['data-t', (e, s) => { e.textContent = s; }], ['data-t-ph', (e, s) => { e.placeholder = s; }], ['data-t-label', (e, s) => e.setAttribute('aria-label', s)]])
    document.querySelectorAll(`[${attr}]`).forEach(e => set(e, t(e.getAttribute(attr))));
  const b = document.getElementById('langBtn');
  if (b) b.textContent = Lang.mode === 'zh' ? '依地點' : '全中文';
}
function setLangMode(mode) {
  Lang.mode = mode === 'zh' ? 'zh' : 'place';
  try { localStorage.setItem('langMode', Lang.mode); } catch (_) {}
  applyStatic();
}
