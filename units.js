/* cm or inches. Measurements are always stored in cm; the unit only changes what is shown and how typed numbers are read.
   A bare number or range ("68.5", "75–81") is cm. Inside longer text, only numbers that carry a unit are converted.
   cmHTML(s) is the way to put a measurement on screen: it switches in place, so the page keeps its scroll position. */
'use strict';
Object.assign(ZH, { 'Switch between cm and inches': '切換公分與英吋', 'Measurements in cm, one per line': '尺寸測量（公分），每行一項', 'Measurements in inches, one per line': '尺寸測量（英吋），每行一項' });
const Units = { unit: 'cm' };
try { if (localStorage.getItem('unit') === 'in') Units.unit = 'in'; } catch (_) {}

const FRACTIONS = { '¼': .25, '½': .5, '¾': .75, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875 };
const NUM = '(?:\\d+\\s+\\d+/\\d+|\\d+(?:\\.\\d+)?\\s*[¼½¾⅛⅜⅝⅞]?|[¼½¾⅛⅜⅝⅞])';
const RANGE = `${NUM}(?:\\s*[-–~]\\s*${NUM})?`;
const CM_UNIT = 'cm|公分', IN_UNIT = 'inches|inch|in(?![a-z])|英吋|吋|"|″|”';
const BARE = new RegExp(`^${RANGE}$`), ONE = new RegExp(NUM, 'g');
const WITH_CM = new RegExp(`(${RANGE})(\\s*)(${CM_UNIT})`, 'gi'), WITH_IN = new RegExp(`(${RANGE})(\\s*)(${IN_UNIT})`, 'gi');

function numberOf(s) {
  const f = s.match(/^(\d+)\s+(\d+)\/(\d+)$/); if (f) return +f[1] + f[2] / f[3];
  const last = FRACTIONS[s.slice(-1)]; return last ? Number(s.slice(0, -1)) + last : Number(s);
}
// Quarter inches, as on Uniqlo's US tags (75–81 cm is printed as 29½–32 in).
function inches(cm) { const q = Math.round(cm / 2.54 * 4); return (q > 3 || !(q % 4) ? Math.floor(q / 4) : '') + ['', '¼', '½', '¾'][q % 4]; }
const rangeToIn = s => s.replace(ONE, n => inches(numberOf(n.trim())));
const rangeToCm = s => s.replace(ONE, n => String(Math.round(numberOf(n.trim()) * 25.4) / 10));

// A stored measurement in the chosen unit. A bare number stays bare; "20cm" becomes "7¾ in".
function cmText(v) {
  const s = String(v ?? '');
  if (Units.unit === 'in') return BARE.test(s.trim()) ? rangeToIn(s.trim()) : s.replace(WITH_CM, (m, r, gap, u) => `${rangeToIn(r)} ${u === '公分' ? '吋' : 'in'}`);
  return s.replace(WITH_IN, (m, r, gap, u) => `${rangeToCm(r)} ${/吋/.test(u) ? '公分' : 'cm'}`);
}
// A typed measurement, ready to store: a bare number is in the chosen unit unless it says otherwise.
function toStored(v) {
  const s = String(v ?? '').trim(), m = s.match(new RegExp(`^(${RANGE})\\s*(${CM_UNIT}|${IN_UNIT})?$`, 'i'));
  if (!m) return s;
  const inch = m[2] ? !new RegExp(`^(${CM_UNIT})$`, 'i').test(m[2]) : Units.unit === 'in';
  return inch ? rangeToCm(m[1]) : m[1].trim();
}
const cmHTML = v => `<span data-cm="${esc(v)}">${esc(cmText(v))}</span>`;

const unitButton = () => `<button type="button" class="chip units" data-units aria-label="${t('Switch between cm and inches')}" data-t-label="Switch between cm and inches"><span data-unit="cm">cm</span><span data-unit="in">in</span></button>`;
function setUnit(unit) {
  Units.unit = unit === 'in' ? 'in' : 'cm';
  try { localStorage.setItem('unit', Units.unit); } catch (_) {}
  document.documentElement.dataset.unitNow = Units.unit;
  document.querySelectorAll('[data-cm]').forEach(e => { e.textContent = cmText(e.dataset.cm); });
  document.dispatchEvent(new Event('unitchange'));
}
document.documentElement.dataset.unitNow = Units.unit;
document.addEventListener('click', e => { if (e.target.closest('[data-units]')) setUnit(Units.unit === 'cm' ? 'in' : 'cm'); });

/* The measurements box in the item form: one "name: value" per line, in the chosen unit.
   Lines that weren't edited give back exactly what was stored, so opening or switching never rounds anything. */
function measureLines(stored) {
  const kept = new Map();
  const line = (k, v) => { const l = `${k}: ${(BARE.test(String(v).trim()) ? cmText(v) : String(v)).replace(/\n/g, ' ')}`; kept.set(l, v); return l; };
  const parse = l => { const i = l.search(/[:：]/); return i > 0 ? [l.slice(0, i).trim(), kept.has(l) ? kept.get(l) : toStored(l.slice(i + 1))] : null; };
  let unit = Units.unit;
  return {
    text: () => Object.entries(stored).map(([k, v]) => line(k, v)).join('\n'),
    read: text => Object.fromEntries(text.split('\n').map(parse).filter(Boolean)),
    // Rewrites the box after a switch. Numbers typed before it are read in the unit they were typed in.
    switched: text => {
      const now = Units.unit; Units.unit = unit; const rows = text.split('\n').map(l => [l, parse(l)]);
      Units.unit = unit = now; kept.clear();
      return rows.map(([l, p]) => p && p[1] ? line(...p) : l).join('\n');
    },
  };
}
