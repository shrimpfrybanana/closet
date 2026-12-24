/* Sewn-in labels, for clothes whose tags are gone.
   Photographing a label saves a draft right away (meta 'labels', photos in the photos store), so it works offline and
   nothing is lost if the app closes. A draft becomes an item only when the user checks the details and saves the form.
   Draft: { id, created, photoIds, name2, fields }, where fields holds item fields typed so far. */
'use strict';
Object.assign(ZH, {
  'No tag? Photograph the label': '沒有吊牌？拍衣服上的標籤', 'Photograph label': '拍標籤',
  'Label': '標籤', 'Label saved. Finish now or later.': '已儲存標籤，可以現在或稍後完成。', 'Label added': '已加入標籤',
  'Copy the brand, size, material and product number from the label. Tap a photo to enlarge it. Uniqlo labels show the 6-digit product number.': '請照著標籤填寫品牌、尺寸、材質和商品編號。點照片可以放大。Uniqlo 的標籤上有 6 位數商品編號。',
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
