/* Products sold under more than one number, and the size step confirmed for one model.
   The list itself lives only on the phone (meta "models") and in backups: this file is public, and the list would show what is in the closet.
   Each entry: { nos: ['123456', …], step?: letters smaller in the US than in Taiwan (1, or 0 for none), fit?: a FIT_NOTES key } */
'use strict';
Object.assign(ZH, {
  'Other product numbers, separated by commas': '其他商品編號，用逗號分隔',
  'Also sold as': '其他編號',
  'Same product, saved under number {no}': '同一商品，已用編號 {no} 儲存',
  'You may already have this under another number.': '你可能已經有這件，只是編號不同。',
  'Added numbers and sizes for {n} products': '已加入 {n} 款商品的編號與尺寸',
  'US fit': '美國版型',
  'Cut larger in the US. For the same tightness, go one more size down.': '美國版較大，想要一樣貼身請再小一號。',
  'Cut narrower in the US. For the same width, keep the same letter.': '美國版較窄，想要一樣寬請選同尺寸。',
});
const FIT_NOTES = {
  usLarger: 'Cut larger in the US. For the same tightness, go one more size down.',
  usNarrower: 'Cut narrower in the US. For the same width, keep the same letter.',
};

const saveModels = () => putOne('meta', { k: 'models', v: S.models });
async function loadModels() { S.models = (await getOne('meta', 'models'))?.v || []; }
// Adds the entries of an imported file. An entry that shares a number with one already here joins it.
async function mergeModels(list) {
  const add = (Array.isArray(list) ? list : [])
    .map(m => ({ ...m, nos: (Array.isArray(m?.nos) ? m.nos : []).map(productDigits).filter(Boolean) })).filter(m => m.nos.length);
  for (const m of add) {
    const joined = S.models.filter(x => x.nos.some(n => m.nos.includes(n)));
    const nos = [...new Set([...joined.flatMap(x => x.nos), ...m.nos])];
    S.models = [...S.models.filter(x => !joined.includes(x)), { ...Object.assign({}, ...joined), ...m, nos }];
  }
  if (add.length) await saveModels();
  return add.length;
}

// The 6-digit product number, without the prefix printed on tags (251-485303 → 485303). Shorter codes have none.
const productDigits = no => { const d = digitsOf(no); return d.length < 6 ? '' : d.slice(-6); };
// One box can hold two numbers, such as "450189 / 455400".
const splitNos = no => String(no || '').split(/[\/,，、]/);
const itemNos = it => [it.productNo, ...(it.otherNos || [])].flatMap(splitNos).map(productDigits).filter(Boolean);
const modelOf = it => { const nos = itemNos(it); return S.models.find(m => m.nos.some(n => nos.includes(n))); };
// Every number an item is sold under, its own first.
function allNos(it) {
  const nos = itemNos(it);
  return [...new Set([...nos, ...S.models.filter(m => m.nos.some(n => nos.includes(n))).flatMap(m => m.nos)])];
}
const otherNumbers = it => allNos(it).filter(n => !splitNos(it.productNo).map(productDigits).includes(n));
// Other items that are the same product, by any of their numbers.
function sameModelItems(it) {
  const nos = allNos(it);
  return nos.length ? S.items.filter(x => x.id !== it.id && allNos(x).some(n => nos.includes(n))) : [];
}
const fitNote = it => FIT_NOTES[modelOf(it)?.fit] || '';
// The product number in what was typed or scanned. A long barcode is a size and color, not a product number.
const typedNo = code => digitsOf(code).length > 9 ? '' : productDigits(code);
// Says so when a number found an item that is saved under a different one.
function linkedToast(it, code) {
  const no = typedNo(code);
  if (no && productDigits(it.productNo) !== no && allNos(it).includes(no)) toast(t('Same product, saved under number {no}', { no: it.productNo }));
}
