/* Sewn-in labels, for clothes whose tags are gone.
   Photographing a label saves a draft right away (meta 'labels', photos in the photos store), so it works offline and
   nothing is lost if the app closes. A draft becomes an item only when the user checks the details and saves the form.
   Draft: { id, created, photoIds, name2, fields }, where fields holds item fields typed so far. */
'use strict';
Object.assign(ZH, {
  'No tag? Photograph the label': '沒有吊牌？拍衣服上的標籤', 'Photograph label': '拍標籤',
  'Label': '標籤', 'Label saved. Finish now or later.': '已儲存標籤，可以現在或稍後完成。', 'Label added': '已加入標籤',
  'Copy the brand, size, material and product number from the label. Tap a photo to enlarge it.': '請照著標籤填寫品牌、尺寸、材質和商品編號。點照片可以放大。',
  'To have Claude read labels for you, add a key in More.': '想讓 Claude 自動讀標籤，請到「更多」加入金鑰。',
  'Reading the label…': '讀取標籤中…', 'Filled in from the label. Check it against the photo before saving.': '已照標籤填好，儲存前請對照照片確認。',
  "The label will be read when you're online.": '連上網路後會自動讀取標籤。', "Couldn't read this label. Type the details in, or try a closer photo.": '無法讀取這個標籤。請自行輸入，或拍近一點再試。',
  'Claude is busy. Try again in a minute.': 'Claude 忙線中，請稍後再試。', 'Your Claude key was not accepted. Check it in More.': 'Claude 金鑰無效，請到「更多」檢查。',
  'Claude says: {why}': 'Claude 回覆：{why}', 'Try again': '再試一次',
  'Read labels with Claude': '用 Claude 讀標籤', 'Claude key': 'Claude 金鑰', 'On': '已開啟', 'Off': '未開啟', 'Saved key ending in {end}': '已儲存的金鑰，結尾為 {end}',
  'Label photos you take are sent to Claude to be read, and each one costs a few cents or less. Nothing else in your closet is sent.': '你拍的標籤照片會傳給 Claude 讀取，每張約幾美分或更少。衣櫃裡的其他資料不會傳送。',
  'The key stays on this phone and is left out of backups. Anyone who gets it can spend your credit, so set a low monthly limit.': '金鑰只存在這支手機，不會放進備份。任何人拿到金鑰都能花用你的額度，請設定較低的每月上限。',
  'Get a key': '取得金鑰', 'Set a spend limit': '設定花費上限', 'Paste your key': '貼上金鑰', 'Save key': '儲存金鑰', 'Checking the key…': '檢查金鑰中…', 'Key saved. Labels will be read for you.': '已儲存金鑰，之後會自動讀取標籤。',
  'Remove key': '移除金鑰', 'Remove the key from this phone?': '要從這支手機移除金鑰嗎？', 'Key removed': '已移除金鑰', 'No Claude API key found. It starts with sk-ant-, but this starts with “{start}”.': '找不到 Claude API 金鑰。金鑰開頭應為 sk-ant-，但這段開頭是「{start}」。', 'That is a shortened key. The full key is only shown once, when you create it, so create a new one and copy it then.': '這是縮短過的金鑰。完整金鑰只會在建立時顯示一次，請建立新的金鑰並當場複製。', 'That is an admin key, which can\'t read labels. Create a regular API key instead.': '這是管理員金鑰，無法讀取標籤。請改為建立一般的 API 金鑰。',
  'Workspace ID': '工作區 ID', 'Find it in the ID column of the Workspaces page.': '可在「Workspaces」頁面的 ID 欄找到。', 'Open Workspaces': '開啟 Workspaces', 'This key covers several workspaces. Enter the ID of the one to use, then save again.': '這組金鑰可用於多個工作區。請輸入要使用的工作區 ID，再儲存一次。', 'Paste your key first.': '請先貼上金鑰。', 'Show key': '顯示金鑰', 'Hide key': '隱藏金鑰',
  "You're offline. Try again when you're connected.": '目前沒有網路，連線後再試。',
  'Labels to finish: {n}': '待完成的標籤：{n}', 'Labels to finish': '待完成的標籤', 'Not filled in yet': '尚未填寫', 'No labels waiting.': '沒有待完成的標籤。',
  'Discard': '捨棄', 'Discard this label and its photos?': '要捨棄這個標籤和照片嗎？', 'Add label to this item': '把標籤加到這件',
  "Couldn't save the photo: {why}": '無法儲存照片：{why}',
});

const LABEL_PX = 2000; // small print needs more detail than outfit photos
const saveLabels = () => putOne('meta', { k: 'labels', v: S.labels });
async function loadLabels() { S.labels = (await getOne('meta', 'labels'))?.v || []; }

async function takeLabelPhotos() {
  const files = await pickPhotos(); if (!files.length) return [];
  toast(t('Saving photos…'));
  try { return await addPhotos(files, '', LABEL_PX); }
  catch (e) { toast(t("Couldn't save the photo: {why}", { why: e?.message || e })); return []; }
}
async function newLabelDraft(photoIds, fields = {}) {
  const d = { id: 'l' + uid(), created: new Date().toISOString(), photoIds, fields };
  S.labels.push(d); await saveLabels();
  return d;
}
async function removeLabelDraft(d) { S.labels = S.labels.filter(x => x.id !== d.id); await saveLabels(); }
async function scanLabel() {
  const ids = await takeLabelPhotos(); if (!ids.length) return;
  const d = await newLabelDraft(ids);
  itemForm(null, {}, d); toast(t('Label saved. Finish now or later.'));
  readDraft(d);
}
async function addLabelTo(it, d) {
  it.labelPhotoIds = [...new Set([...(it.labelPhotoIds || []), ...d.photoIds])];
  await saveItem(it); await removeLabelDraft(d);
  toast(t('Label added')); showItem(it.id);
}
// A restored backup must not bring back labels that have since become items.
async function mergeLabels(list) {
  const used = new Set(S.items.flatMap(i => i.labelPhotoIds || [])), have = new Set(S.labels.map(d => d.id));
  S.labels.push(...(list || []).filter(d => !have.has(d.id) && !d.photoIds.some(p => used.has(p))));
  await saveLabels();
}

const labelStripHTML = ids => ids.length ? `<div class="strip labels">${ids.map(p => `<button type="button" class="photo" data-label-photo="${esc(p)}" aria-label="${t('Open photo')}"><img data-pid="${esc(p)}" data-kind="full" alt=""></button>`).join('')}</div>` : '';
function bindLabelStrip(root, ids) { $$('[data-label-photo]', root).forEach(b => b.onclick = () => viewer({ labelPhotoIds: ids }, b.dataset.labelPhoto)); lazyImgs(root); }

const labelBannerHTML = () => S.labels.length ? `<button class="summary labelbar" id="labelBar">${t('Labels to finish: {n}', { n: S.labels.length })}<span aria-hidden="true">›</span></button>` : '';
function labelsSheet() {
  const rows = S.labels.slice().reverse().map(d => `<div class="labelrow"><button type="button" class="result" data-label="${esc(d.id)}"><img data-pid="${esc(d.photoIds[0])}" alt="">
    <span><b>${esc(d.fields.name || [d.fields.brand, d.fields.size].filter(Boolean).join(', ') || t('Not filled in yet'))}</b><br><span class="muted small-text">${esc(dateText(d.created))}</span></span></button>
    <button type="button" class="btn ghost small" data-discard="${esc(d.id)}">${t('Discard')}</button></div>`).join('');
  openSheet(t('Labels to finish'), rows || `<div class="empty">${t('No labels waiting.')}</div>`, () => {
    const find = id => S.labels.find(d => d.id === id);
    $$('#sheetBody [data-label]').forEach(r => r.onclick = () => { const d = find(r.dataset.label); itemForm(null, d.fields, d); });
    $$('#sheetBody [data-discard]').forEach(b => b.onclick = async () => {
      const d = find(b.dataset.discard);
      if (!confirm(t('Discard this label and its photos?'))) return;
      await removeLabelDraft(d);
      for (const p of [...d.photoIds, ...(d.fields.photoIds || [])]) await delOne('photos', p);
      labelsSheet();
    });
  });
}

/* ---------- reading labels with Claude ----------
   The key is typed in by the user and kept in meta 'aiKey'. It must never go into this code, which is public, or into a backup.
   Called straight from the page because there is no server. Only label photos are sent. */
const AI_MODEL = 'claude-opus-5-6';
const getKey = async () => await getOne('meta', 'aiKey'); // { v: the key, ws: workspace ID, only for a key that covers several }
const aiHeaders = key => ({ 'content-type': 'application/json', authorization: 'Bearer ' + key.v, ...(key.ws ? { 'anthropic-workspace-id': key.ws } : {}), 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' });

const REGIONS = ['US', 'TW', 'JP', 'CN', 'KR', 'EU', 'UK'];
const orNull = description => ({ anyOf: [{ type: 'string' }, { type: 'null' }], description });
const LABEL_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['readable', 'brand', 'size', 'regionSizes', 'material', 'productNo', 'color'],
  properties: {
    readable: { type: 'boolean', description: 'false if the photos show no clothing label, or none of it can be read' },
    brand: orNull('Brand name as the brand writes it in English'),
    size: orNull('The main size, such as M or 27. Without a region prefix.'),
    regionSizes: { type: 'array', description: 'Every size printed with a region or country, such as US M or JP L. Empty if none.',
      items: { type: 'object', additionalProperties: false, required: ['region', 'size'], properties: { region: { type: 'string', enum: REGIONS }, size: { type: 'string' } } } },
    material: orNull('Fabric in English, such as "60% Cotton, 40% Polyester". Name each part if there are several, such as "Body: 100% Cotton. Rib: 95% Cotton, 5% Spandex".'),
    productNo: orNull('Product, style or item number. On Uniqlo and GU labels it is 6 digits, often after a 2 or 3 digit prefix, such as 329-485303; leave out anything after it. Not an RN or CA number, which identifies the company.'),
    color: orNull('Color name or number, only if printed'),
  },
};
const LABEL_PROMPT = 'These photos show the sewn-in labels of one piece of clothing. The text may be in English, Chinese, Japanese or another language. Copy only what is printed. Use null for anything that is missing, cut off or too blurred to be sure of, because a wrong value is worse than an empty one.';

class LabelError extends Error { constructor(message, wait) { super(message); this.wait = wait; } } // wait: leave it to be read later
const base64 = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result.split(',')[1]); f.onerror = () => rej(f.error); f.readAsDataURL(blob); });

async function askClaude(key, photoIds) {
  const images = [];
  for (const id of photoIds) { const p = await getOne('photos', id); if (p) images.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await base64(p.full) } }); }
  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: aiHeaders(key), signal: AbortSignal.timeout(120000),
      body: JSON.stringify({ model: AI_MODEL, max_tokens: 8000, output_config: { effort: 'medium', format: { type: 'json_schema', schema: LABEL_SCHEMA } },
        messages: [{ role: 'user', content: [...images, { type: 'text', text: LABEL_PROMPT }] }] }) });
  } catch (_) { throw new LabelError(t("The label will be read when you're online."), true); }
  const body = await r.json().catch(() => ({}));
  if (r.status === 401) throw new LabelError(t('Your Claude key was not accepted. Check it in More.'), true);
  if (r.status === 429 || r.status >= 500) throw new LabelError(t('Claude is busy. Try again in a minute.'), true);
  // Other refusals, such as no credit left, are explained best by the service itself.
  if (!r.ok) throw new LabelError(t('Claude says: {why}', { why: body.error?.message || r.status }), true);
  const text = (body.content || []).filter(b => b.type === 'text').pop()?.text;
  let x = null; if (body.stop_reason === 'end_turn') try { x = JSON.parse(text); } catch (_) {}
  if (!x?.readable) throw new LabelError(t("Couldn't read this label. Type the details in, or try a closer photo."));
  return x;
}

const LABEL_BOXES = { brand: '#iBrand', size: '#iSize', color: '#iColor', material: '#iMat', productNo: '#iPn' };
function labelFields(x, place) {
  const sizes = Object.fromEntries(x.regionSizes.map(s => [s.region, s.size.trim()]).filter(([, v]) => v));
  let no = (x.productNo || '').trim();
  if (/uniqlo|^gu$/i.test(x.brand || '')) no = (no.match(/(?:\d{2,3}-)?\d{6}(?!\d)/) || [''])[0];
  return { brand: x.brand, size: sizes[place] || x.size, color: x.color, material: x.material, productNo: no, ...(Object.keys(sizes).length ? { labelSizes: sizes } : {}) };
}

const reading = new Set(), readErrors = new Map(); let watching = null;
// Reads a draft's photos and fills in its empty fields. Reads again if photos were added meanwhile.
async function readDraft(d) {
  if (reading.has(d)) return true;
  const key = await getKey(); if (!key) return false;
  reading.add(d); readErrors.delete(d); showReading(d);
  try {
    let n;
    do {
      n = d.photoIds.length;
      const got = labelFields(await askClaude(key, d.photoIds), d.fields.place || herePlace());
      for (const [k, v] of Object.entries(got)) if (v && !Object.keys(d.fields[k] || {}).length) d.fields[k] = v;
    } while (d.photoIds.length !== n);
    d.read = 'done';
  } catch (e) { readErrors.set(d, e.message); if (!e.wait) d.read = 'failed'; }
  reading.delete(d);
  if (S.labels.includes(d)) await saveLabels();
  showReading(d);
  return d.read === 'done' || d.read === 'failed';
}
// Labels photographed offline or before a key was added. Stops at the first problem, so a bad key or empty balance isn't tried over and over.
async function readPending() {
  if (!navigator.onLine) return;
  for (const d of S.labels.filter(d => !d.read)) if (!await readDraft(d)) return;
}

function watchReading(d, form, fill) { watching = { d, form, fill }; showReading(d); }
async function showReading(d) {
  const w = watching; if (!w || w.d !== d || $('#if') !== w.form) return;
  const hasKey = !!await getKey(); if ($('#if') !== w.form) return;
  if (d.read === 'done' && !reading.has(d)) w.fill();
  const err = readErrors.get(d) || (d.read === 'failed' ? t("Couldn't read this label. Type the details in, or try a closer photo.") : '');
  const typeIt = t('Copy the brand, size, material and product number from the label. Tap a photo to enlarge it.');
  $('#iRead').innerHTML = reading.has(d) ? t('Reading the label…') : d.read === 'done' ? t('Filled in from the label. Check it against the photo before saving.')
    : !hasKey ? `${typeIt} ${t('To have Claude read labels for you, add a key in More.')}`
    : `<p>${esc(err || t("The label will be read when you're online."))}</p><button type="button" class="btn ghost small" id="iRetry">${t('Try again')}</button>`;
  if ($('#iRetry')) $('#iRetry').onclick = () => { delete d.read; readDraft(d); };
}

/* ---------- the key ---------- */
const keyRowHTML = async () => `<h3>${t('Read labels with Claude')}</h3>
    <div class="rows"><button class="row" id="keyRow"><span>${t('Claude key')}</span><span class="muted">${await getKey() ? t('On') : t('Off')}</span></button></div>`;
// Finds the key in whatever was pasted: other text around it, invisible characters, curly dashes, or a line break in the middle.
// A space can end the key or sit inside it, so both readings are returned, to be tried in order.
function keysIn(text) {
  const s = text.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/\u2014/g, '--').replace(/[\u2010-\u2013\u2212]/g, '-');
  return [...new Set([s, s.replace(/\s+/g, '')].map(x => x.match(/sk-ant-[a-z]+\d*-[\w-]+(\.{2,}|\*{2,})?/)).filter(Boolean).map(m => m[0]))];
}
async function keySheet() {
  const key = await getKey();
  const link = (url, text) => `<a class="btn ghost" href="${url}" target="_blank" rel="noopener">${t(text)}</a>`;
  openSheet(t('Read labels with Claude'), `<p>${t('Label photos you take are sent to Claude to be read, and each one costs a few cents or less. Nothing else in your closet is sent.')}</p>
    <p>${t('The key stays on this phone and is left out of backups. Anyone who gets it can spend your credit, so set a low monthly limit.')}</p>
    <div class="btnrow even">${link('https://platform.claude.com/keys/api-keys', 'Get a key')}${link('https://platform.claude.com/spending/spend-limits', 'Set a spend limit')}</div>
    ${key ? `<div class="summary">${t('Saved key ending in {end}', { end: esc(key.v.slice(-4)) })}</div>` : ''}
    <form class="f" id="kf"><label for="kIn">${t('Paste your key')}</label><input id="kIn" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…">
    <button type="button" class="btn ghost small" id="kShow">${t('Show key')}</button>
    <div id="kWs"${key?.ws ? '' : ' hidden'}><label for="kWsIn">${t('Workspace ID')}</label><input id="kWsIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="wrkspc_…" value="${esc(key?.ws || '')}">
    <p class="muted small-text">${t('Find it in the ID column of the Workspaces page.')}</p>${link('https://platform.claude.com/settings/workspaces', 'Open Workspaces')}</div>
    <div class="muted small-text" id="kMsg" role="status"></div><button class="btn wide save">${t('Save key')}</button></form>
    ${key ? `<button class="btn danger wide" id="kDel">${t('Remove key')}</button>` : ''}`, () => {
    const say = m => { if ($('#kMsg')) $('#kMsg').textContent = m; };
    $('#kIn').oninput = () => say('');
    $('#kShow').onclick = () => { const i = $('#kIn'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; $('#kShow').textContent = t(show ? 'Hide key' : 'Show key'); };
    $('#kf').onsubmit = async e => { e.preventDefault();
      const raw = $('#kIn').value.trim(); if (!raw) return say(t('Paste your key first.'));
      const found = keysIn(raw); if (!found.length) return say(t('No Claude API key found. It starts with sk-ant-, but this starts with “{start}”.', { start: raw.slice(0, 10) }));
      if (/^sk-ant-admin/.test(found[0])) return say(t("That is an admin key, which can't read labels. Create a regular API key instead."));
      if (/[.*]$/.test(found[0])) return say(t('That is a shortened key. The full key is only shown once, when you create it, so create a new one and copy it then.'));
      say(t('Checking the key…'));
      const ws = $('#kWs').hidden ? '' : $('#kWsIn').value.replace(/[^\w-]/g, '');
      let r, k; try { for (const v of found) { k = { v, ws }; r = await fetch('https://api.anthropic.com/v1/models/' + AI_MODEL, { headers: aiHeaders(k) }); if (r.status !== 401) break; } } catch (_) { return say(t("You're offline. Try again when you're connected.")); }
      if (r.status === 401) return say(t('Your Claude key was not accepted. Check it in More.'));
      if (!r.ok) {
        const why = (await r.json().catch(() => ({}))).error?.message || r.status;
        if (!ws && /anthropic-workspace-id/.test(why)) { $('#kWs').hidden = false; $('#kWsIn').focus(); return say(t('This key covers several workspaces. Enter the ID of the one to use, then save again.')); }
        return say(t('Claude says: {why}', { why }));
      }
      await putOne('meta', { k: 'aiKey', ...k }); closeSheet(); toast(t('Key saved. Labels will be read for you.')); readPending(); };
    if (key) $('#kDel').onclick = async () => { if (!confirm(t('Remove the key from this phone?'))) return; await delOne('meta', 'aiKey'); closeSheet(); toast(t('Key removed')); };
  });
}
