// Shared spelling helpers and the Sindarin form builders: {f: form, name, gram, rule: [rule ids]}.
// They suggest; the person building the card decides. Quenya lives in quenya.js.

const V = 'aeiouáéíóúëäöüyâêîôûŷ';
const LONG = { a: 'á', e: 'é', ë: 'é', i: 'í', o: 'ó', u: 'ú' };
const plain = s => s.replace(/ë/g, 'e').replace(/ä/g, 'a').replace(/ö/g, 'o');
export const clean = s => s.replace(/[¹²³⁴⁵⁶⁷⁸⁹*†!^#?]/g, '').replace(/[()]/g, '').trim();
/** Eldamo's Quenya spelling: ë at the end of a word, before a/o, and in ië; plain e elsewhere. */
export const dots = s => s.replace(/e$/, 'ë').replace(/e(?=[ao])/g, 'ë').replace(/ier$/, 'iër')
  .replace(/^([^aeiouáéíóú]*)ë$/, '$1é');

const DIPH = /^(ai|au|eu|iu|oi|ui)/;
/** Syllable nuclei with their following consonant count. */
function syllables(w) {
  w = plain(w).replace(/qu/g, 'kw');
  const out = [];
  for (let i = 0; i < w.length;) {
    if (!'aeiouáéíóú'.includes(w[i])) { i++; continue; }
    const d = DIPH.test(w.slice(i)), n = d ? 2 : 1;
    let j = i + n; while (j < w.length && !'aeiouáéíóú'.includes(w[j])) j++;
    out.push({ long: d || 'áéíóú'.includes(w[i]), cons: j - i - n });
    i = j;
  }
  return out;
}
/** Three or more syllables with a light second-to-last one (course §11.3). */
export function isLong(w) {
  const s = syllables(w); if (s.length < 3) return false;
  const p = s[s.length - 2]; return !p.long && p.cons <= 1;
}
// ---- Sindarin
const CL = /^(bl|br|dr|gl|gr|gw)/;
/** kind: soft | nasal | stop | mixed. old: 'mb-' | 'nd-' | 'ng-' marks an ancient nasalized stop. */
export function mutate(word, kind, old) {
  const w = clean(word), l = w.toLowerCase(), cap = w[0] !== l[0];
  const put = (n, to) => { const r = to + l.slice(n); return cap ? r.replace(/[a-zâêîôûáéíóú]/, c => c.toUpperCase()) : r; };
  const nas = old && { 'mb-': 'b', 'nd-': 'd', 'ng-': 'g' }[old] === l[0];
  if (nas) {
    if (kind === 'soft' || kind === 'nasal') return put(1, { b: 'm', d: 'n', g: 'ng' }[l[0]]);
    return put(1, { b: 'mb', d: 'nd', g: 'ng' }[l[0]]);
  }
  if (/^(th|ph|ch|dh)/.test(l)) return w;
  if (/^(hw|wh)/.test(l)) return put(2, kind === 'soft' || kind === 'nasal' ? 'chw' : '’w');
  if (/^(lh|rh)/.test(l)) return kind === 'soft' || kind === 'nasal' ? w : put(2, '’' + l[0]);
  const t = {
    soft: { p: 'b', t: 'd', c: 'g', b: 'v', d: 'dh', g: '’', m: 'v', s: 'h', h: 'ch' },
    nasal: { p: 'ph', t: 'th', c: 'ch', b: 'm', d: 'n', g: 'ng', h: 'ch' },
    stop: { p: 'ph', t: 'th', c: 'ch', h: 'ch' },
    mixed: { p: 'b', t: 'd', c: 'g', s: 'h', h: 'ch' },
  }[kind];
  if (kind === 'nasal' && CL.test(l)) return w;
  if (kind === 'soft' && /^gw/.test(l)) return put(1, '');
  if ((kind === 'soft' || kind === 'mixed') && /^s[^aeiouyâêîôûŷáéíóúý]/.test(l)) return w;
  return l[0] in t ? put(1, t[l[0]]) : w;
}

const SV = 'aeiouyâêîôûŷáéíóúý';
export function sPlural(word) {
  const w = clean(word), low = w.toLowerCase();
  const parts = low.match(new RegExp(`[${SV}]+|[^${SV}]+`, 'g')) || [];
  const idx = parts.map((p, i) => SV.includes(p[0]) ? i : -1).filter(i => i >= 0);
  if (!idx.length) return w;
  const last = idx[idx.length - 1], coda = parts[last + 1] || '', mono = idx.length === 1;
  const one = /^(|[^aeiou]|th|dh|ch|ph|ss|ll|nn)$/.test(coda) && !/^(m|ng)$/.test(coda);
  idx.forEach(i => {
    const p = parts[i];
    if (i !== last) { parts[i] = { a: 'e', o: 'e', u: 'y' }[p] || p; return; }
    const m = { a: one ? 'ai' : 'e', â: 'ai', á: 'ai', e: 'i', ê: 'î', é: 'í', o: 'y', u: 'y', au: 'oe', ô: mono ? 'ui' : 'y', û: mono ? 'ui' : 'y', ó: mono ? 'ui' : 'y', ú: mono ? 'ui' : 'y', oe: 'ui', eu: 'ŷ',
      ie: 'i', ia: one ? 'iai' : 'ie', io: 'y', iu: 'y', ea: 'ei' }[p];
    if (m) parts[i] = m;
    if (m === 'ai' && /^(ss|ll|nn)$/.test(coda)) parts[i + 1] = coda[0];
  });
  const r = parts.join('');
  return w[0] !== low[0] ? r[0].toUpperCase() + r.slice(1) : r;
}

export function sNoun(word, old) {
  const w = clean(word), pl = sPlural(w), out = [{ f: w, name: 'singular', gram: 'singular', rule: [] }];
  const add = (f, name, gram, rule) => { if (!out.some(x => x.f === f && x.name === name)) out.push({ f, name, gram, rule }); };
  add(mutate(w, 'soft', old), 'after i “the”, or as an object', 'singular, soft mutation', ['s-soft', 's-where']);
  add(pl, 'plural', 'plural', ['s-plural']);
  add(mutate(pl, 'nasal', old), 'plural, after in “the”', 'plural, nasal mutation', ['s-plural', 's-nasal']);
  add(mutate(w, 'nasal', old), 'after an “to, for”', 'singular, nasal mutation', ['s-nasal']);
  add(mutate(w, 'stop', old), 'after o “from” or ed “out of”', 'singular, stop mutation', ['s-stop']);
  add(mutate(w, 'mixed', old), 'after en “of the”', 'singular, mixed mutation', ['s-mixed']);
  return out;
}
export function sAdj(word, old) {
  const w = clean(word), pl = sPlural(w);
  return [{ f: w, name: 'basic form', gram: 'singular', rule: [] },
    { f: mutate(w, 'soft', old), name: 'after a singular noun', gram: 'singular, soft mutation', rule: ['s-soft', 's-where'] },
    { f: mutate(pl, 'soft', old), name: 'after a plural noun', gram: 'plural, soft mutation', rule: ['s-plural', 's-soft', 's-where'] }];
}
export function sOther(word, old) {
  const w = clean(word).replace(/-$/, '');
  return [{ f: w, name: 'basic form', gram: '', rule: [] }, { f: mutate(w, 'soft', old), name: 'softened', gram: 'soft mutation', rule: ['s-soft'] }];
}

/** Which mutation a small word causes on the next one. */
export const TRIGGERS = { i: ['soft', 's-article'], in: ['nasal', 's-article'], an: ['nasal', 's-nasal'], a: ['soft', 's-soft'], o: ['stop', 's-stop'], ed: ['stop', 's-stop'], e: ['stop', 's-stop'], en: ['mixed', 's-mixed'] };
