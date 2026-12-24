/* Taiwan ↔ US sizes. Works offline: everything it knows is in this file.
   Taiwan shops sell the Asian size run, which is cut about one letter smaller than the US run (Taiwan L ≈ US M).
   How sure that is depends on the brand, so every match carries a level:
     label  printed on the garment itself (item.labelSizes), so it is used as is
     chart  this model (models.js) or its brand was checked: the brand's own measurements, or a side-by-side comparison, show the one-letter step
     rough  no comparison found for this brand or cut; the usual one-letter step is assumed */
'use strict';
const SIZE_RUN = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];
const SIZE_ALIAS = { '2XS': 'XXS', '2XL': 'XXL', 'XXXL': '3XL', 'XXXXL': '4XL' };

// Brands where the step was checked, and for which cut. Body measurements are in cm.
const SIZE_BRANDS = [
  // Garment measurements on uniqlo.com/us and /jp for the same products, women's, men's and unisex: US M = Japan L.
  // Tops measured in Taiwan matched Japan's chart. Men's US XXL and 3XL run about 1 cm narrower than Japan's 3XL and 4XL.
  { re: /uniqlo|優衣庫/i, name: 'Uniqlo', cuts: ['women', 'men'] },
  // nike.com "Asian" and standard size charts, women's and men's tops.
  { re: /\bnike\b|耐吉/i, name: 'Nike', cuts: ['women', 'men'] },
  // Garment measurements, Japan S = US XS (newdenizen.com).
  { re: /muji|無印良品/i, name: 'MUJI', cuts: ['women'] },
  // Retailer's Asia-to-US chart, not split by cut (rushfaster.com.au).
  { re: /north face|北臉|北面/i, name: 'The North Face', cuts: ['women', 'men'] },
];

// "XL *2" → XL. Anything that isn't a plain letter size (EU41, US9.5, 25-28cm, W34, E80) has no letter to match.
function letterSize(s) {
  const m = String(s || '').trim().toUpperCase().match(/^(\d?X*[SML])(?:\s*[*×]\s*\d+)?$/);
  if (!m) return '';
  const z = SIZE_ALIAS[m[1]] || m[1];
  return SIZE_RUN.includes(z) ? z : '';
}
// Uniqlo's unisex pieces are men's sizes, so unisex counts as men's.
const cutOf = it => /\b(male|men|unisex)\b|男/i.test(`${it.gender || ''} ${it.name || ''}`) ? 'men' : 'women';
const otherPlace = place => place === 'TW' ? 'US' : 'TW';

// The same garment's size in the other place, as { place, size, level }, or null when there is nothing sensible to say.
function matchSize(it, size, place) {
  const to = otherPlace(place), labels = it.labelSizes || {};
  const printed = to === 'TW' ? labels.TW || labels.JP : labels.US;
  const own = String(size || '').trim();
  if (!own) return null;
  if (printed && (own === String(it.size || '').trim())) return { place: to, size: printed, level: 'label' };
  const step = modelOf(it)?.step;
  // Bras, shoes, socks and gloves live in Others and don't follow the clothing letters, unless this model was checked.
  if (it.cat === 'Others' && step === undefined) return null;
  const i = SIZE_RUN.indexOf(letterSize(own));
  const size2 = i < 0 ? '' : SIZE_RUN[i + (to === 'US' ? -1 : 1) * (step ?? 1)];
  if (!size2) return null;
  const b = SIZE_BRANDS.find(x => x.re.test(it.brand || ''));
  return { place: to, size: size2, level: step !== undefined || b && b.cuts.includes(cutOf(it)) ? 'chart' : 'rough' };
}
// "US M", "≈ US M" or "≈ US M (rough)"
function matchText(m, lang) {
  if (!m) return '';
  const s = `${tIn(lang, PLACES[m.place])} ${m.size}`;
  return m.level === 'label' ? s : '≈ ' + s + (m.level === 'rough' ? ' ' + tIn(lang, '(rough)') : '');
}
const matchFor = (it, size, place, lang = langFor(place)) => matchText(matchSize(it, size, place), lang);

function sizeGuideHTML() {
  const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const cut = { women: t("Women's"), men: t("Men's") };
  return `<p>${t('The same letter is about one size smaller in Taiwan than in the US.')}</p>
    <table class="sizes"><tr><th>${t('Taiwan')}</th><th>${t('US')}</th></tr>${SIZE_RUN.slice(1, 8).map((s, i) => row(s, SIZE_RUN[i])).join('')}</table>
    <h3>${t('Checked brands')}</h3>
    <table class="sizes">${SIZE_BRANDS.map(b => row(esc(b.name), b.cuts.map(c => cut[c]).join(' · '))).join('')}</table>
    <p class="muted">${t('Anything else is marked rough: it uses the same one-size step, but no comparison was found for that brand or cut.')}</p>
    <div class="unithead"><h3>${t("Uniqlo women's, body size")}</h3>${unitButton()}</div>
    <table class="sizes"><tr><th></th><th>${t('Taiwan')}</th><th>${t('US')}</th></tr>
      <tr><td>${t('Waist')} ${cmHTML('75–81')}</td><td>XL</td><td>L</td></tr>
      <tr><td>${t('Hip')}</td><td>XL ${cmHTML('98–104')}</td><td>L ${cmHTML('101–107')}</td></tr></table>
    <p class="muted">${t('US hips run about {n} bigger even after the one-size step, and Taiwan tops can be shorter in the body and sleeves.', { n: cmHTML(t('3 cm')) })}</p>
    <p class="muted">${t('If a label prints both sizes, type the other one when you edit the item. It is used instead of this guide.')}</p>`;
}
