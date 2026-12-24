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
  'Scan to find': '掃描搜尋', 'Scan tag to log a try-on or comment': '掃描吊牌記錄試穿或備註',
  'All types': '所有款式', 'All brands': '所有品牌', 
  'Name': '名稱', 'Brand': '品牌', 'Price': '價格',
  '{n} of {total}': '{n} / {total} 件', 
  'Import closet file': '匯入衣櫃檔案',
  // categories and statuses
  'Tops': '上衣', 'Bottoms': '下身', 'Others': '其他', 'Owned': '擁有', 'Tried': '試穿過', 'Wishlist': '想買', 'Recycled': '已回收',
  // language
  'Language': '語言', 'By place': '依地點', 'All Chinese': '全中文',
  'By place shows each item in the language of where you tried or bought it: Chinese for Taiwan, English for the US.': '「依地點」會用試穿或購買地點的語言顯示每件衣物：台灣用中文，美國用英文。',
  'Taiwan': '台灣', 'US': '美國', 'Tried in': '試穿地點', 'Tried / bought in': '試穿／購買地點',
  '中文名稱 or English name': '中文名稱或英文名稱',
  // Taiwan and US sizes
  '(rough)': '（粗估）', 'Taiwan and US sizes': '台灣與美國尺寸', 'Size in the US': '美國尺寸', 'Size in Taiwan': '台灣尺寸', "Women's": '女裝', "Men's": '男裝', 'Waist': '腰圍', 'Hip': '臀圍',
  'The same letter is about one size smaller in Taiwan than in the US.': '同樣的字母尺寸，台灣版大約比美國版小一號。',
  'Checked brands': '已確認的品牌', "Uniqlo women's, body size": 'Uniqlo 女裝，身體尺寸', '3 cm': '3 公分',
  'Anything else is marked rough: it uses the same one-size step, but no comparison was found for that brand or cut.': '其他品牌會標示「粗估」：同樣以差一號計算，但找不到該品牌或版型的比較資料。',
  'US hips run about {n} bigger even after the one-size step, and Taiwan tops can be shorter in the body and sleeves.': '換算一號後，美國版臀圍仍大約多 {n}，台灣版上衣的衣長和袖長可能較短。',
  'If a label prints both sizes, type the other one when you edit the item. It is used instead of this guide.': '如果標籤上印有兩種尺寸，編輯項目時填入另一個，就會優先使用標籤上的尺寸。',
  'Size on the label for the other place': '標籤上另一地的尺寸', 'Only if the label prints both': '標籤印有兩種尺寸才填',
  // more
  'Items': '件數', 'Protected from cleanup': '防止系統清除', 'Yes': '是', 
  'Last backup': '上次備份', 'Never': '從未', 
  'Open on Uniqlo': '開啟 Uniqlo',
  "Code {code} isn't linked to an item yet. Type the 6-digit product number printed above the color code on the tag (e.g. 251-485303).": '條碼 {code} 還沒有連結到任何項目。請輸入吊牌上色號上方的 6 位數商品編號（例如 251-485303）。',
  'Product number': '商品編號', 'Open': '開啟',
  // item page
  'Close': '關閉', 'Edit': '編輯', 'Item': '項目', 
  'Add note': '新增備註', 'Log try-on': '記錄試穿', 'Add photos': '新增照片', 'Scan to link tag': '掃描連結吊牌', 
  'Status': '狀態', 'Product no.': '商品編號', 'Type': '款式', 'Size': '尺寸', 'Color': '顏色', 'Material': '材質', 'Gender': '性別', 'Date': '日期', 'Tag codes': '吊牌條碼',
  'Notes': '備註', 'Delete item': '刪除項目',
  'Saving photos…': '儲存照片中…', 'Tag linked': '已連結吊牌',
  // forms
  'Note': '備註', 'What do you think of it?': '你覺得怎麼樣？', 'Save note': '儲存備註', 'Note saved': '已儲存備註',
  'Size tried': '試穿尺寸', 'Tag code': '吊牌條碼', 'How did it fit?': '合身嗎？', 
  'Save try-on': '儲存試穿', 'Try-on saved': '已儲存試穿', 'Add item': '新增項目', 'Edit item': '編輯項目', 'Scan tag': '掃描吊牌',
  'Category': '類別', 'Where': '放在哪裡', 'Home / US': 'Home / US', 'Comment': '評語',
  'Link': '連結',
  'Save': '儲存', 'Scan tag for new item': '掃描新項目的吊牌', 
  // scanner
  'Cancel': '取消', 'Go': '確定', 
  'Point at the barcode on the tag': '對準吊牌上的條碼', 
  'Camera not available ({why}). Type the code below.': '無法使用相機（{why}）。請在下方輸入條碼。',
  'Code: {code}': '條碼：{code}', 
  'New item with this code': '用這個條碼新增項目',
  'Find in closet': '在衣櫃中尋找', 'Scan results': '掃描結果', 'What you have': '已有的紀錄',
  'Open item': '開啟項目', 'Which item is this?': '這是哪一件？',
  // backup and import
  'Preparing backup…': '準備備份中…', 'Reading {name} ({mb} MB)…': '讀取 {name}（{mb} MB）…', 'Importing…': '匯入中…',
  '"{name}" is not a closet file. Pick closet-import.closet.': '「{name}」不是衣櫃檔案。請選擇 .closet 檔案。',
  'Saving photos… {n} of {total}': '儲存照片中… {n} / {total}', 'Saving items…': '儲存項目中…',
  'Imported {n} items, {p} photos': '已匯入 {n} 件、{p} 張照片', 'Added {n} translations': '已加入 {n} 筆翻譯', 'Import failed: {why}': '匯入失敗：{why}',
  // matched to a product or not
  'Not matched': '未配對商品', 'Matched to a product': '已配對商品', 'Not matched to a product': '未配對商品',
  'These have no product number or product link. Open one to add it.': '這些項目沒有商品編號或商品連結。點開即可加入。',
  'Add its product number, or paste the link to its page.': '輸入商品編號，或貼上商品頁面的連結。', '485303 or https://…': '485303 或 https://…',
  "That isn't a product number or a full link. Check it and try again.": '這不是商品編號或完整連結，請檢查後再試一次。',
  // redesigned screens
  'Name, color, size, code…': '名稱、顏色、尺寸、編號…',
  'Search': '搜尋',
  'All': '全部',
  'Filter': '篩選',
  'Filter and sort': '篩選與排序',
  'Reset': '重設',
  'Sort by': '排序方式',
  'Newest first': '最新在前',
  'Price, high to low': '價格由高到低',
  'Show 1 item': '顯示 1 件',
  'Show {n} items': '顯示 {n} 件',
  '{n} items': '{n} 件',
  '1 try-on': '1 次試穿',
  '{n} try-ons': '{n} 次試穿',
  'No date': '沒有日期',
  'Untitled': '未命名',
  'Your closet is empty': '衣櫃是空的',
  'Import your closet file, or add your first item.': '匯入衣櫃檔案，或新增第一件。',
  'Nothing matches': '找不到符合的項目',
  'Try a shorter search or fewer filters.': '試試更短的關鍵字，或減少篩選條件。',
  'Try a shorter search.': '試試更短的關鍵字。',
  'Clear search and filters': '清除搜尋與篩選',
  'No try-ons yet': '還沒有試穿紀錄',
  'In a store, tap the scan button and point it at the tag.': '在店裡按掃描按鈕，對準吊牌即可。',
  'Backup': '備份',
  'Back up': '備份',
  'Import': '匯入',
  'Your last backup is more than a month old.': '上次備份已超過一個月。',
  'You have no backup yet.': '還沒有備份。',
  'Your closet is only on this device, so save a copy to iCloud Drive or Files.': '衣櫃資料只存在這台裝置上，請存一份到 iCloud 雲碟或「檔案」。',
  'Importing adds the file to your closet. If an item is in both, the file\'s version replaces yours.': '匯入會把檔案加進衣櫃。如果兩邊有同一件，會以檔案裡的版本取代。',
  'In the store': '在店裡',
  'Scan a tag to open it on Uniqlo': '掃描吊牌，開啟 Uniqlo 頁面',
  'Scan to open on Uniqlo': '掃描開啟 Uniqlo',
  'Storage': '儲存空間',
  'Space used': '已用空間',
  'Unknown': '不明',
  'No, add the app to your Home Screen': '否，請把 App 加入主畫面',
  'Back': '返回',
  'Leave without saving? What you entered will be lost.': '不儲存就離開嗎？輸入的內容會消失。',
  'Measurements': '尺寸測量',
  'Details': '詳細資料',
  'Look up online': '上網查',
  'Moved to {status}': '已改為「{status}」',
  'Delete this item? You can only get it back from a backup.': '要刪除這個項目嗎？之後只能從備份檔還原。',
  'Item deleted': '已刪除項目',
  'Open photo': '開啟照片',
  'Photos': '照片',
  'Use as cover': '設為封面',
  'Cover photo changed': '已更換封面照片',
  'Tap a size or type one': '點選或輸入尺寸',
  'Fit, length, fabric, verdict': '版型、長度、布料、結論',
  'Fits well': '合身',
  'Too small': '太小',
  'Too big': '太大',
  'Too short': '太短',
  'Too long': '太長',
  'Name in the other language': '另一種語言的名稱',
  'More details': '更多資料',
  'Tag codes, separated by commas': '吊牌條碼，用逗號分隔',
  'Save item': '儲存項目',
  'Item saved': '已儲存項目',
  'You already have this.': '你已經有這件。',
  'Tap it to open it, or keep going to add a new item.': '點一下即可開啟，或繼續新增。',
  'Tag {code} added.': '已加入吊牌 {code}。',
  'Or type the code, e.g. 485303': '或輸入條碼，例如 485303',
  'The camera scanner isn\'t available. Type the code below.': '無法使用相機掃描，請在下方輸入條碼。',
  'Nothing in your closet has this code yet.': '衣櫃裡還沒有這個條碼。',
  'Find an item to link this tag to': '找一件來連結這個吊牌',
  'Name or 6-digit product no.': '名稱或 6 位數商品編號',
  'Scan to log a try-on': '掃描記錄試穿',
  'New tag. Pick the item it belongs to, and next time this tag finds it. Or add a new item.': '新吊牌。請選擇它屬於哪一件，下次掃描就會找到。或新增一件。',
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
