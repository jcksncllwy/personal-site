// Quenya and Sindarin form builders. Each returns {f: form, name, gram, rule: [rule ids], note?}.
// They suggest; the person building the card decides. Rules: data/rules.json.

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
const lengthen = s => s.replace(/[aeëiou]$/, c => LONG[c]);
const lengthenLast = s => s.replace(/([aeiou])([^aeiouáéíóú]+)$/, (m, v, c) => LONG[v] + c);

const Q = [
  ['', 'nominative singular', []],
  ['pl', 'nominative plural', ['q-plural']],
  ['gen', 'genitive singular', ['q-genitive']], ['genpl', 'genitive plural', ['q-genitive', 'q-plural']],
  ['pos', 'possessive singular', ['q-possessive']], ['pospl', 'possessive plural', ['q-possessive', 'q-plural']],
  ['dat', 'dative singular', ['q-dative']], ['datpl', 'dative plural', ['q-dative', 'q-plural']],
  ['all', 'allative singular', ['q-allative']], ['allpl', 'allative plural', ['q-allative', 'q-plural']],
  ['abl', 'ablative singular', ['q-ablative']], ['ablpl', 'ablative plural', ['q-ablative', 'q-plural']],
  ['loc', 'locative singular', ['q-locative']], ['locpl', 'locative plural', ['q-locative', 'q-plural']],
  ['ins', 'instrumental singular', ['q-instrumental']], ['inspl', 'instrumental plural', ['q-instrumental', 'q-plural']],
];
export const CASE_GLOSS = { gen: 'of', pos: '’s', dat: 'to, for', all: 'to, towards', abl: 'from', loc: 'in, at, on', ins: 'with, by' };

function qCases(word, stemHint) {
  const w = plain(clean(word));
  const stem = stemHint ? plain(clean(stemHint)).replace(/-$/, '') : w;
  const L = isLong(w), o = {};
  if (/[aeiou]$/.test(w) && !(stemHint && /[^aeiou]$/.test(stem))) {
    const end = w.slice(-1), base = w.slice(0, -1), wl = L ? lengthen(w) : w;
    const rPlural = !(end === 'e') || /ie$|le$/.test(w);
    o[''] = w;
    o.pl = rPlural ? w + 'r' : base + 'i';
    o.gen = /oa$/.test(w) ? w.slice(0, -2) + 'uo' : end === 'a' || end === 'o' ? base + 'o' : w + 'o';
    o.genpl = !rPlural ? base + 'ion' : /ri$/.test(w) ? w + 'on' : wl + 'ron';
    o.pos = (end === 'i' ? lengthen(w) : wl) + 'va';
    o.dat = w + 'n';
    o.all = w + 'nna'; o.allpl = w + 'nnar'; o.abl = w + 'llo'; o.ablpl = w + 'llon';
    o.loc = w + 'sse'; o.locpl = w + 'ssen';
    o.ins = (end === 'i' ? lengthen(w) : wl) + 'nen';
    const pi = /ie$/.test(w) ? base + 'ai' : end === 'e' ? base + 'i' : end === 'i' ? w : w + 'i';
    const pl = /[^aou]i$/.test(pi) && !/ai$/.test(pi) ? lengthen(pi) : pi;
    o.datpl = pi + 'n'; o.pospl = pl + 'va'; o.inspl = pl + 'nen';
  } else {
    const single = /[aeiouáéíóú][^aeiouáéíóú]$/.test(stem), sl = L && single && stem === w ? lengthenLast(stem) : stem;
    o[''] = w;
    o.pl = sl + 'i'; o.gen = sl + 'o'; o.genpl = sl + 'ion'; o.dat = sl + 'en'; o.datpl = sl + 'in';
    o.pos = single ? stem + 'wa' : stem + 'ua'; o.pospl = stem + 'íva';
    o.all = stem + 'enna'; o.allpl = stem + 'innar'; o.abl = stem + 'ello'; o.ablpl = stem + 'illon';
    o.loc = stem + 'esse'; o.locpl = stem + 'issen'; o.inspl = stem + 'ínen';
    o.ins = stem + (!single ? 'anen' : /[rl]$/.test(stem) ? 'men' : /[ntc]$/.test(stem) ? 'wen' : 'anen');
  }
  return o;
}

export function qNoun(word, stem) {
  const o = qCases(word, stem), L = isLong(clean(word));
  return Q.map(([k, gram, rule]) => {
    const r = { f: k ? dots(o[k]) : clean(word), key: k, gram, rule: [...rule] };
    if (stem && k) r.rule.push('q-stem');
    if (L && k && /[áéíóú]/.test(o[k].slice(plain(clean(word)).length - 2)) && !/pl$/.test(k)) r.rule.push('q-lengthen');
    if (/ie$/.test(plain(clean(word))) && ['datpl', 'pospl', 'inspl'].includes(k)) r.note = 'Eldamo marks this ending as speculative.';
    if (k === 'ins' && !/[aeiouë]$/.test(clean(word))) r.note = 'The course marks these consonant endings as speculative.';
    if (k === 'pos' && /ua$/.test(o[k])) r.note = 'The course marks -ua as speculative.';
    return r;
  });
}

// person: [label, ending after a vowel, ending after a consonant]
const POSS = [['my', 'nya', 'inya'], ['your (familiar)', 'tya', 'etya'], ['your (polite)', 'lya', 'elya'], ['his, her', 'rya', 'ya'],
  ['our (not yours)', 'lma', 'elma'], ['our (yours too)', 'lva', 'elva'], ['your (plural)', 'lda', 'elda'], ['their', 'nta', 'inta']];
export function qPossessed(word, stem) {
  const w = plain(clean(word)), st = stem ? plain(clean(stem)).replace(/-$/, '') : w;
  const vowel = /[aeiou]$/.test(w) && !(stem && /[^aeiou]$/.test(st));
  return POSS.map(([who, v, c]) => ({ f: dots(vowel ? w + v : st + c), key: 'poss', who, gram: `singular, with “${who}”`, rule: ['q-poss-suffix'] }));
}

const SUBJ = [['I', 'n'], ['you (polite)', 'l'], ['he, she', 's'], ['we (not you)', 'lme'], ['we (you too)', 'lve'], ['you (plural)', 'lde'], ['they', 'nte']];
export function qVerb(word) {
  const v = plain(clean(word)).replace(/-$/, ''), out = [];
  if (!v) return out;
  if (v === 'na' || v === 'ná') return [
    { f: 'ná', name: 'is', gram: 'present, 3rd person singular', rule: ['q-copula'] }, { f: 'nár', name: 'are', gram: 'present, plural', rule: ['q-copula', 'q-verb-plural'] },
    { f: 'nauva', name: 'will be', gram: 'future', rule: ['q-copula', 'q-future'] }];
  const kind = /a$/.test(v) ? 'a' : /u$/.test(v) ? 'u' : 'b';
  const root = kind === 'b' ? v : v.slice(0, -1);
  // The base vowel can lengthen only if one consonant follows it.
  const longRoot = root.replace(/^([^aeiou]*(?:qu)?)([aeiou])((?:qu|[^aeiou]))$/, (m, a, b, c) => a + LONG[b] + c);
  const aor = kind === 'b' ? v + 'e' : v, aorS = kind === 'b' ? v + 'i' : v;
  const pres = kind === 'b' ? longRoot + 'a' : kind === 'a' ? longRoot + 'ea' : longRoot + 'ua';
  const fut = kind === 'u' ? root + 'úva' : /uv$/.test(root) ? root + 'ua' : /v$/.test(root) ? root.slice(0, -1) + 'uva' : root + 'uva';
  const add = (f, name, gram, rule, note) => out.push({ f: dots(f), name, gram, rule, note });
  add(aor, 'simple present', 'aorist, singular', ['q-aorist']);
  add(aorS + 'r', 'simple present, plural', 'aorist, plural', ['q-aorist', 'q-verb-plural']);
  for (const [who, e] of SUBJ) add(aorS + e, `simple present: ${who}`, `aorist, with “${who}”`, ['q-aorist', 'q-subject']);
  add(pres, 'ongoing present', 'present, singular', ['q-present']);
  add(pres + 'r', 'ongoing present, plural', 'present, plural', ['q-present', 'q-verb-plural']);
  add(fut, 'future', 'future, singular', ['q-future']);
  add(fut + 'r', 'future, plural', 'future, plural', ['q-future', 'q-verb-plural']);
  for (const [who, e] of SUBJ) add(fut + e, `future: ${who}`, `future, with “${who}”`, ['q-future', 'q-subject']);
  if (kind !== 'u') add(root.replace(/y$/, '') + 'ie', 'gerund', 'gerund, “-ing”', ['q-gerund']);
  return out;
}

export function qAdj(word) {
  const w = plain(clean(word));
  const pl = /ea$/.test(w) ? w.slice(0, -2) + 'ie' : /a$/.test(w) ? w.slice(0, -1) + 'e' : /e$/.test(w) ? w.slice(0, -1) + 'i' : /[^aeiou]$/.test(w) ? w + 'i' : null;
  const out = [{ f: clean(word), name: 'singular', gram: 'singular', rule: ['q-adjective'] }];
  if (pl) out.push({ f: dots(pl), name: 'plural', gram: 'plural', rule: ['q-adjective', 'q-plural'] });
  return out;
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
