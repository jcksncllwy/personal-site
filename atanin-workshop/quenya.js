// Quenya: a dictionary entry plus choices (a "spec") in, a finished form with its build steps out.
// Nothing here is final: every form is a suggestion the person can override. Rules: data/rules.json.
import { clean, dots, isLong } from './grammar.js?v=32acfd0a';

const LONG = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }, SHORT = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };
const V = /[aeiou]$/, AV = 'aeiouáéíóú';
const plain = s => clean(s).replace(/ë/g, 'e').replace(/ä/g, 'a').replace(/ö/g, 'o');
const lenEnd = s => s.replace(/[aeiou]$/, c => LONG[c]);
const lenLast = s => s.replace(/([aeiou])([^aeiouáéíóú]+)$/, (m, v, c) => LONG[v] + c);
/** Tolkien's many spellings brought to one: k > c, macrons > accents. */
export const respell = s => clean(s).replace(/[\[\]{}·]/g, '').replace(/^-|-$/g, '').normalize('NFC').replace(/[āâ]/g, 'á').replace(/[ēê]/g, 'é').replace(/[īî]/g, 'í').replace(/[ōô]/g, 'ó').replace(/[ūû]/g, 'ú')
  .replace(/[ăĭĕŏŭ]/g, c => c.normalize('NFD')[0]).replace(/kw|q(?!u)/g, 'qu').replace(/k/g, 'c').replace(/K/g, 'C').replace(/ks/g, 'x');
export const same = s => plain(respell(s)).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f‘’'\- ]/g, '').replace(/þ/g, 's').replace(/ñ/g, 'n');
const spell = (s, noun) => { const r = noun ? dots(s) : s.replace(/e$/, 'ë').replace(/e(?=[ao])/g, 'ë').replace(/^([^aeiouáéíóú]*)ë$/, '$1é'); return r; };

// ---------- choices shown in the builder
export const NUM = [['sg', 'One'], ['pl', 'Plural'], ['du', 'Pair'], ['part', 'Some, many']];
export const CASE = [['', 'No ending', ''], ['gen', 'Genitive', 'of'], ['pos', 'Possessive', '’s'], ['dat', 'Dative', 'to, for'], ['all', 'Allative', 'to, towards'], ['abl', 'Ablative', 'from'], ['loc', 'Locative', 'in, at, on'], ['ins', 'Instrumental', 'with, by']];
const NUMNAME = { sg: 'singular', pl: 'plural', du: 'dual', part: 'partitive plural' };
const CASERULE = { gen: 'q-genitive', pos: 'q-possessive', dat: 'q-dative', all: 'q-allative', abl: 'q-ablative', loc: 'q-locative', ins: 'q-instrumental' };
const NUMRULE = { pl: 'q-plural', du: 'q-dual', part: 'q-partitive' };
// key: [English subject, owner, object, independent, short ending, long ending, noun ending, its joining vowel, emphatic, name]
export const PERSON = {
  '1s': ['I', 'my', 'me', 'ni', 'n', 'nye', 'nya', 'i', 'inye', '1st person singular'],
  '2f': ['you (familiar)', 'your (familiar)', 'you (familiar)', 'tye', 'tye', 'tye', 'tya', 'e', 'etye', '2nd person singular, familiar'],
  '2p': ['you (polite)', 'your (polite)', 'you (polite)', 'lye', 'l', 'lye', 'lya', 'e', 'elye', '2nd person singular, polite'],
  '3s': ['he, she', 'his, her', 'him, her', 'se', 's', 'sse', 'rya', '', 'isse', '3rd person singular'],
  '3n': ['it', null, 'it', 'sa', 's', 'sse', null, '', null, '3rd person singular, for things'],
  '1x': ['we (not you)', 'our (not yours)', 'us (not you)', 'me', 'lme', 'lme', 'lma', 'e', 'elme', '1st person plural, excluding you'],
  '1i': ['we (you too)', 'our (yours too)', 'us (you too)', 've', 'lve', 'lve', 'lva', 'e', 'elve', '1st person plural, including you'],
  '2l': ['you (plural)', 'your (plural)', 'you (plural)', 'le', 'lde', 'lde', 'lda', 'e', 'elde', '2nd person plural'],
  '3l': ['they', 'their', 'them', 'te', 'nte', 'nte', 'nta', 'i', 'inte', '3rd person plural'],
  '1e': ['we two (not you)', 'our (us two, not you)', 'us two (not you)', 'met', 'mme', 'mme', 'mma', 'e', 'emme', '1st person dual, excluding you'],
  '1b': ['we two (you and I)', 'our (yours and mine)', 'us two (you and I)', 'vet', 'nque', 'nque', 'nqua', 'i', 'inque', '1st person dual, including you'],
  '2d': ['you two', 'your (you two)', 'you two', 'let', 'ste', 'ste', 'sta', 'e', 'este', '2nd person dual'],
  '3d': ['they two', 'their (those two)', 'them two', 'tu', 'tte', 'tte', 'tta', 'e', 'ette', '3rd person dual'],
};
export const TENSE = [['aor', 'Simple present'], ['pres', 'Ongoing present'], ['past', 'Past'], ['perf', 'Perfect'], ['fut', 'Future'], ['inf', 'Infinitive'], ['ita', 'Infinitive with endings'], ['ger', 'Gerund'], ['act', 'Active participle'], ['pas', 'Passive participle'], ['imp', 'Command']];
export const FINITE = ['aor', 'pres', 'past', 'perf', 'fut'];
export const DEGREE = [['', 'Plain'], ['int', 'Very'], ['sup', 'Most']];
/** Points where Tolkien or his readers disagree. First option is the course's default. */
export const SETTINGS = [
  ['they', '“They” and “their”', [['nte', '-ntë, -nta'], ['lte', '-ltë, -lta']], 'q-they'],
  ['long', '“I” and “you” on verbs', [['', 'Short: matin, matil'], ['1', 'Long: matinyë, matilyë']], 'q-subject'],
  ['aug', 'Perfect tense', [['', 'With the extra vowel: amátië'], ['no', 'Without it: mátië']], 'q-perfect'],
  ['ya', 'Ongoing present of -ya verbs', [['', 'Keep the y: oryëa'], ['drop', 'Drop it: órëa']], 'q-present'],
  ['ins', '“With, by” after a consonant', [['', 'Blended: atarmen'], ['anen', 'Plain: ataranen']], 'q-instrumental'],
];
const ending = (per, i, set = {}) => { const e = PERSON[per][i]; return per === '3l' && set.they === 'lte' && e ? e.replace(/nt/, 'lt') : e; };

// ---------- nouns
/** Decline a noun. long=false leaves out prosodic lengthening, so the builder can show it as its own step. */
export function decline(word, stem, num = 'sg', cs = '', { set = {}, long = true, owned = false } = {}) {
  const w = plain(word).replace(/-$/, ''), st = stem ? plain(respell(stem)).replace(/-$/, '') : w;
  if (num === 'sg' && !cs) return w;
  if (!V.test(st) && !/[áéíóú]$/.test(st)) return consonantal(w, st, num, cs, set, long && !owned);
  if (/^[^aeiouáéíóú]*[áéíóú]$/.test(w)) return mono(w, num, cs);
  return vocalic(w, st, num, cs, long && !owned, owned);
}
const onPart = (p, cs) => { const b = p.slice(0, -1); return { '': p, gen: p + 'on', pos: b + 'íva', dat: p + 'n', all: p + 'nnar', abl: p + 'llon', loc: p + 'ssen', ins: b + 'ínen' }[cs]; };
const onU = (u, cs) => { const b = u.slice(0, -1); return { '': u, gen: u + 'o', pos: b + 'úva', dat: u + 'n', all: u + 'nna', abl: u + 'llo', loc: u + 'sse', ins: b + 'únen' }[cs]; };
const onT = (v, lv, cs) => ({ '': v + 't', gen: lv + 'to', pos: v + 'twa', dat: v + 'nt', all: v + 'nta', abl: v + 'lto', loc: v + 'tse', ins: v + 'nten' }[cs]);
function vocalic(w, st, num, cs, long, owned) {
  const e = w.slice(-1), s = st.slice(-1), ei = e === 'e' && s === 'i', ou = e === 'o' && s === 'u', y = /[áéíóú]ri$/.test(st) && ei;
  const v = ei || ou ? st : w, b = v.slice(0, -1), k = v.slice(-1);
  // i- and u-nouns lengthen their vowel whatever their length (course §11.3).
  const L = long && !ei && !ou && (k === 'i' || k === 'u' || isLong(w)), lv = L ? lenEnd(v) : v, ie = /ie$/.test(w);
  const yb = b.replace(/[áéíóú](?=r$)/, c => SHORT[c]), wi = ou && (/[cg]$/.test(b) || /[aeiouáéíóú][^aeiouáéíóú]$/.test(b)), gl = /c$/.test(b) ? b.slice(0, -1) + 'qu' : b + 'w', ru = /ru$/.test(w);
  if (num === 'du') return !owned && !ei && !ou && /[td][aeiou]$/.test(w) ? onU(b + 'u', cs) : y && !cs ? yb + 'yat' : y && cs === 'gen' ? yb + 'yato' : onT(v, lv, cs);
  if (num === 'part') return cs && 'pos all abl loc ins'.includes(cs) ? onPart(v + 'li', cs) : onPart(lv + 'li', cs);
  if (num === 'sg') return { gen: wi ? gl + 'o' : y ? yb + 'yo' : /oa$/.test(w) ? w.slice(0, -2) + 'uo' : k === 'a' || k === 'o' ? b + 'o' : v + 'o', pos: lv + 'va', dat: wi ? gl + 'en' : y ? yb + 'yen' : ei ? v + 'en' : v + 'n',
    all: v + 'nna', abl: v + 'llo', loc: v + 'sse', ins: lv + 'nen' }[cs];
  if (cs === 'all' || cs === 'abl' || cs === 'loc') return v + { all: 'nnar', abl: 'llon', loc: 'ssen' }[cs];
  if (wi || k === 'e' && !/ie$|le$/.test(w) || ei) { const p = wi ? gl + 'i' : b + 'i', q = p.slice(0, -1); return { '': p, gen: p + 'on', dat: p + 'n', pos: q + 'íva', ins: q + 'ínen' }[cs]; }
  if (k === 'i') return { '': v + 'r', gen: v + 'on', dat: v + 'n', pos: b + 'íva', ins: b + 'ínen' }[cs];
  const i = ie ? b + 'ai' : k === 'e' ? b + 'i' : v + 'i', iL = /[^aou]i$/.test(i) ? lenEnd(i) : i;
  return { '': ru ? b + 'uvi' : v + 'r', gen: ru ? v + 'ion' : lv + 'ron', dat: i + 'n', pos: iL + 'va', ins: iL + 'nen' }[cs];
}
function consonantal(w, st, num, cs, set, long) {
  const single = /[aeiouáéíóú][^aeiouáéíóú]$/.test(st), sl = long && single && st === w && isLong(w) ? lenLast(st) : st, c = st.slice(-1);
  if (num === 'pl') return { '': sl + 'i', gen: sl + 'ion', dat: sl + 'in', pos: st + 'íva', ins: st + 'ínen', all: st + 'innar', abl: st + 'illon', loc: st + 'issen' }[cs];
  if (num === 'du') return cs === 'pos' || cs === 'ins' || cs === 'all' || cs === 'abl' || cs === 'loc' ? onU(st + 'u', cs) : onU(sl + 'u', cs);
  if (num === 'part') return onPart(single && /[nrl]/.test(c) ? st.slice(0, -1) + 'lli' : st + 'eli', cs);
  const wa = c === 'c' ? st.slice(0, -1) + 'qua' : !single ? st + 'ua' : (c === 'm' ? st.slice(0, -1) + 'n' : st) + 'wa';
  const ins = set.ins === 'anen' ? st + 'anen' : !single ? st + (c === 'n' ? 'amen' : 'anen') : /[rl]/.test(c) ? st + 'men' : c === 'm' ? st + 'nen' : c === 'c' ? st.slice(0, -1) + 'quen' : /[nts]/.test(c) ? st + 'wen' : st + 'anen';
  return { gen: sl + 'o', pos: wa, dat: sl + 'en', all: single && c === 'n' ? st + 'na' : st + 'enna', abl: single && c === 'l' ? st + 'lo' : st + 'ello', loc: st + 'esse', ins }[cs];
}
function mono(w, num, cs) {
  const b = w.slice(0, -1), L = w.slice(-1), s = SHORT[L], S = b + s;
  if (num === 'part') return onPart(w + 'li', cs);
  if (num === 'du' && s === 'e') return cs === 'pos' ? S + 'uva' : cs === 'ins' ? S + 'unen' : onU(S + 'u', cs);
  if (num === 'du') return { '': w + 't', gen: w + 'to', pos: w + 'twa', dat: S + 'nt', all: S + 'nta', abl: S + 'lto', loc: S + 'tse', ins: S + 'nten' }[cs];
  if (num === 'sg') return { gen: (s === 'o' ? b + 'ú' : w) + 'o', pos: w + 'va', dat: w + 'n', all: S + 'nna', abl: S + 'llo', loc: S + 'sse', ins: w + 'nen' }[cs];
  const d = 'ei'.includes(s) ? b + 'í' : S + 'i';
  return { '': s === 'u' ? w + 'vi' : w + 'r', gen: s === 'u' ? S + 'ion' : w + 'ron', dat: d + 'n', pos: d + 'va', ins: d + 'nen', all: S + 'nnar', abl: S + 'llon', loc: S + 'ssen' }[cs];
}
/** Add "my", "your"… to a noun. The result declines like any noun in -a. */
export function possess(word, stem, per, set = {}) {
  const w = plain(word), st = stem ? plain(respell(stem)).replace(/-$/, '') : w, end = ending(per, 6, set), j = PERSON[per][7];
  if (V.test(st) || /[áéíóú]$/.test(st)) return (V.test(w) ? st : w) + end;
  return per === '3s' ? st + 'ya' : st + j + end;
}

// ---------- verbs
const IRR = { 'ná': { aor: 'ná', past: 'náne', perf: 'anaie', fut: 'nauva' }, 'ea': { aor: 'ea', past: 'enge', perf: 'engie', fut: 'euva' }, 'ui': { aor: 'ui', past: 'úne', perf: 'uie', fut: 'úva' }, 'auta': { perf: 'avánie' }, 'ista': { perf: 'isintie' } };
const verbStem = v => plain(v).replace(/-$/, '');
const longRoot = r => r.replace(/^((?:[^aeiou]*?(?:qu)?))([aeiou])((?:qu|[^aeiou])?)$/, (m, a, b, c) => a + LONG[b] + c);
/** The past tense, and how sure it is: tolkien | course | guess. */
export function past(e) {
  const v = verbStem(e.v), own = (e.f || []).filter(f => f[1] === 'past').map(f => plain(respell(f[0])));
  if (IRR[v]?.past) return { f: IRR[v].past, how: 'tolkien' };
  if (e.pt && !e.pt[1].includes('†')) { const p = plain(e.pt[0]); return { f: p, how: own.some(x => same(x) === same(p)) ? 'tolkien' : 'course' }; }
  if (own.length && !e.e) return { f: own[0], how: 'tolkien' };
  if (/[au]$/.test(v)) return { f: v + 'ne', how: 'guess' };
  const c = v.slice(-1), b = v.slice(0, -1);
  const f = /qu$/.test(v) ? v.slice(0, -2) + 'nque' : c === 'p' ? b + 'mpe' : /[tc]/.test(c) ? b + 'n' + c + 'e' : c === 'f' ? b + 'ppe' : c === 'h' ? b + 'cce' : c === 's' ? b + 'nse' : c === 'v' ? longRoot(v) + 'e' : c === 'l' ? v + 'le' : v + 'ne';
  return { f, how: 'guess' };
}
export function tense(e, t, set = {}) {
  const v = verbStem(e.v), irr = IRR[v], kind = /a$/.test(v) ? 'a' : /u$/.test(v) && !/qu$/.test(v) ? 'u' : 'b', r = kind === 'b' ? v : v.slice(0, -1), ya = /[^aeiou]ya$/.test(v);
  if (irr?.[t]) return irr[t];
  if (irr && irr.aor && !['ger'].includes(t)) return null;
  switch (t) {
    case 'aor': case 'inf': return kind === 'b' ? v + 'e' : v;
    case 'imp': return 'á ' + (kind === 'b' ? v + 'e' : v);
    case 'pres': return kind === 'b' ? longRoot(v) + 'a' : kind === 'u' ? longRoot(r) + 'ua' : ya && set.ya === 'drop' ? longRoot(r.slice(0, -1)) + 'ea' : longRoot(r) + 'ea';
    case 'past': return past(e).f;
    case 'fut': return kind === 'u' ? r + 'úva' : /uv$/.test(r) ? r + 'ua' : /v$/.test(r) ? r.slice(0, -1) + 'uva' : /gw$/.test(r) ? r.slice(0, -1) + 'uva' : r + 'uva';
    case 'perf': {
      const b = ya ? r.slice(0, -1) : r, root = longRoot(b) + 'ie', a = (b.match(/[aeiou]/) || [''])[0];
      if (set.aug === 'no' || !a) return root;
      return /^[aeiou]/.test(b) ? (/^[aeiou][^aeiou]/.test(b) ? b.slice(0, 2) : '') + root : a + root;
    }
    case 'ita': return (kind === 'b' ? v : r) + 'ita';
    case 'ger': return kind === 'u' ? v + 'ye' : (ya ? r.slice(0, -1) : r) + 'ie';
    case 'act': return v + 'ila';
    case 'pas': return kind === 'b' ? v + 'ina' : kind === 'u' ? v + 'na' : ya ? r.slice(0, -1) + 'ina' : /^[^aeiou]*[aeiouáéíóú][^aeiou]a$/.test(v) || same(past(e).f) !== same(v + 'ne') ? r + 'ina' : v + 'ina';
  }
}
const T_RULE = { aor: 'q-aorist', pres: 'q-present', past: 'q-past', perf: 'q-perfect', fut: 'q-future', inf: 'q-infinitive', ita: 'q-infinitive', ger: 'q-gerund', act: 'q-participle', pas: 'q-participle', imp: 'q-command' };
const T_NAME = { aor: 'aorist (simple present)', pres: 'present (ongoing)', past: 'past', perf: 'perfect', fut: 'future', inf: 'infinitive', ita: 'infinitive', ger: 'gerund', act: 'active participle', pas: 'passive participle', imp: 'command' };

// ---------- adjectives
export function adjective(word, { num, deg, adv } = {}) {
  let w = plain(word);
  if (deg === 'int') w = (/^[mp]/.test(w) ? 'am' : /^(h?[lr])/.test(w) ? 'ana' : 'an') + w;
  if (deg === 'sup') w = 'ar' + w;
  if (adv) return w.replace(/([^aeiouáéíóú])$/, '$1') + 've';
  if (num === 'pl') w = /ea$/.test(w) ? w.slice(0, -2) + 'ie' : /a$/.test(w) ? w.slice(0, -1) + 'e' : /e$/.test(w) ? w.slice(0, -1) + 'i' : /[cg]o$/.test(w) ? w.slice(0, -2) + (/co$/.test(w) ? 'qui' : 'gwi') : /o$/.test(w) ? w.slice(0, -1) + 'ui' : /[^aeiouáéíóú]$/.test(w) ? w + 'i' : w;
  return w;
}

// ---------- English, for the word-for-word line
const EPAST = { eat: 'ate', come: 'came', go: 'went', see: 'saw', do: 'did', make: 'made', give: 'gave', say: 'said', speak: 'spoke', find: 'found', know: 'knew', have: 'had', hold: 'held', keep: 'kept', stand: 'stood', sit: 'sat', sing: 'sang', rise: 'rose', fall: 'fell', fly: 'flew', run: 'ran', write: 'wrote', read: 'read', hear: 'heard', feel: 'felt', think: 'thought', leave: 'left', lead: 'led', send: 'sent', bring: 'brought', bear: 'bore', wear: 'wore', lie: 'lay', lose: 'lost', win: 'won', fight: 'fought', slay: 'slew', shine: 'shone', begin: 'began', bind: 'bound', break: 'broke', build: 'built', choose: 'chose', drink: 'drank', forget: 'forgot', forgive: 'forgave', get: 'got', grow: 'grew', hide: 'hid', let: 'let', meet: 'met', put: 'put', seek: 'sought', shut: 'shut', sleep: 'slept', take: 'took', teach: 'taught', tell: 'told', understand: 'understood', weep: 'wept', dwell: 'dwelt', cut: 'cut', burn: 'burned', flee: 'fled', buy: 'bought', catch: 'caught', set: 'set', cast: 'cast', become: 'became' };
const EPART = { eat: 'eaten', come: 'come', go: 'gone', see: 'seen', do: 'done', give: 'given', speak: 'spoken', know: 'known', sing: 'sung', rise: 'risen', fall: 'fallen', fly: 'flown', run: 'run', write: 'written', bear: 'borne', wear: 'worn', lie: 'lain', slay: 'slain', begin: 'begun', break: 'broken', choose: 'chosen', drink: 'drunk', forget: 'forgotten', forgive: 'forgiven', grow: 'grown', hide: 'hidden', take: 'taken', become: 'become' };
const first = (m, f) => m.replace(/^\S+/, f);
const ed = x => /e$/.test(x) ? x + 'd' : /[^aeiou]y$/.test(x) ? x.slice(0, -1) + 'ied' : x + 'ed';
const ing = x => /^(be|see|flee)$/.test(x) ? x + 'ing' : /ie$/.test(x) ? x.slice(0, -2) + 'ying' : /[^eo]e$/.test(x) ? x.slice(0, -1) + 'ing' : /^[^aeiou]*[aeiou][ptngdmbr]$/.test(x) ? x + x.slice(-1) + 'ing' : x + 'ing';
const thirds = x => x === 'have' ? 'has' : /(s|x|ch|sh|o)$/.test(x) ? x + 'es' : /[^aeiou]y$/.test(x) ? x.slice(0, -1) + 'ies' : x + 's';
function englishVerb(gloss, s) {
  const m = gloss.replace(/^to /, ''), v = m.split(' ')[0], who = s.subj ? PERSON[s.subj][0] : '', one = !s.num || s.num === 'sg' ? !who || /^(3s|3n)$/.test(s.subj) : false, I = s.subj === '1s';
  if (v === 'be' || v === 'exist' && m === 'exist') { const be = { aor: I ? 'am' : one ? 'is' : 'are', past: one || I ? 'was' : 'were', perf: one ? 'has been' : 'have been', fut: 'will be' }[s.form]; if (be && v === 'be') return [who, be + m.slice(2)].filter(Boolean).join(' '); }
  const p = EPAST[v] || ed(v), pp = EPART[v] || p;
  const x = { aor: first(m, one ? thirds(v) : v), pres: (I ? 'am ' : one ? 'is ' : 'are ') + first(m, ing(v)), past: first(m, p), perf: (one ? 'has ' : 'have ') + first(m, pp), fut: 'will ' + m, inf: 'to ' + m, ita: 'to ' + m, ger: first(m, ing(v)), act: first(m, ing(v)), pas: first(m, pp), imp: m }[s.form];
  return [who, x, s.obj === 's' ? 'him/her/it' : s.obj === 't' ? 'them' : ''].filter(Boolean).join(' ');
}
const IRREG = { man: 'men', woman: 'women', child: 'children', foot: 'feet', tooth: 'teeth', leaf: 'leaves', wolf: 'wolves', elf: 'elves', dwarf: 'dwarves', life: 'lives', knife: 'knives', people: 'peoples', half: 'halves', self: 'selves' };
export const many = m => m.replace(/([A-Za-z]+)$/, w => IRREG[w.toLowerCase()] || (/[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/.test(w) ? w + 'es' : w + 's'));

// ---------- putting it together
export const typeOf = p => /^name$|^n\b/.test(p) ? 'n' : p === 'v' ? 'v' : /^adj( |$)/.test(p) && !/pron/.test(p) ? 'a' : 'x';
export const start = e => ({ n: { t: 'n', num: 'sg', case: '', own: '' }, v: { t: 'v', form: 'aor', num: 'sg', subj: '', obj: '' }, a: { t: 'a', num: 'sg', deg: '' }, x: { t: 'x' } })[/ /.test(e.v) || /-$/.test(e.v) && e.p !== 'v' ? 'x' : typeOf(e.p)];

/** Returns { f, steps: [{f, t, r}], gram, lit, how, note } or null if the choice has no form. */
export function build(e, s, set = {}, gloss = '') {
  const steps = [], add = (f, t, r) => { if (f !== steps.at(-1)?.raw) steps.push({ raw: f, f: spell(f, s.t === 'n'), t, r }); };
  const done = (gram, lit, x = {}) => ({ f: s.t === 'x' || steps.length === 1 && s.t !== 'v' ? spell(steps[0].raw, s.t === 'n') : steps.at(-1).f, steps: steps.map(({ f, t, r }) => ({ f, t, r })), gram, lit, how: '', note: '', ...x });
  const base = clean(e.v);
  if (s.t === 'x') return { f: base.replace(/-$/, ''), steps: [{ f: base, t: 'Dictionary form' }], gram: '', lit: gloss, how: '', note: '' };
  if (s.t === 'n') return noun(e.v, e.s, s, set, gloss, add, done);
  if (s.t === 'a') {
    add(plain(base), 'Dictionary form');
    if (s.deg) add(adjective(base, { deg: s.deg }), s.deg === 'int' ? 'an- (am-, ana-) in front: “very”' : 'ar- in front: “most”', 'q-intensive');
    if (s.adv) add(adjective(base, { deg: s.deg, adv: true }), '-vë makes an adverb', 'q-adverb'); else if (s.num === 'pl') add(adjective(base, s), 'Plural, to match its noun', 'q-adjective');
    return done([s.adv ? 'adverb' : '', s.deg ? { int: 'intensive', sup: 'superlative' }[s.deg] : '', s.adv ? '' : NUMNAME[s.num === 'pl' ? 'pl' : 'sg']].filter(Boolean).join(', '), ({ int: 'very ', sup: 'most ' }[s.deg] || '') + gloss);
  }
  if (s.t === 'p') return pronoun(s, set, add, done);
  // verbs
  const v = verbStem(e.v), t = tense(e, s.form, set); if (!t) return null;
  const nm = T_NAME[s.form], P = s.form === 'past' ? past(e) : null, how = P?.how === 'guess' ? 'guess' : P?.how === 'course' ? 'course' : '';
  steps.push({ raw: v + '-', f: base, t: 'Verb stem' });
  const rule = s.form === 'aor' && v === 'ná' ? 'q-copula' : v === 'ui' ? 'q-negative' : s.form === 'past' && t === v + 'ne' ? 'q-weak-past' : T_RULE[s.form];
  add(t, { aor: 'Simple present', pres: 'Ongoing present', past: 'Past tense' + (how === 'guess' ? ', a best guess from the usual pattern' : how === 'course' ? ', as the course reconstructs it' : ''), perf: 'Perfect tense', fut: 'Future tense', inf: 'Infinitive', ita: 'Infinitive that can take endings', ger: 'Gerund: the action as a noun', act: 'Participle: doing the action', pas: 'Participle: having it done', imp: 'Command: á before the verb' }[s.form], rule);
  const x = { how, note: how === 'guess' ? 'Tolkien left no past tense for this verb, so this one follows the usual pattern.' : how === 'course' ? 'This past tense is Eldamo’s reconstruction.' : '' };
  const lit = englishVerb(gloss, s);
  if (s.form === 'ger' && s.case) { add(decline(t, null, 'sg', s.case, { set, long: false }), caseText(s.case), CASERULE[s.case]); const f = decline(t, null, 'sg', s.case, { set }); add(f, 'The vowel lengthens in a long word', 'q-lengthen'); steps.at(-1).f = dots(steps.at(-1).raw); return done(`gerund, ${caseName(s.case)}`, pre(s.case) + lit, x); }
  if ((s.form === 'act' || s.form === 'pas') && s.num === 'pl') { add(t.slice(0, -1) + 'e', 'Plural, to match its noun', 'q-adjective'); return done(nm + ', plural', lit, x); }
  if (!FINITE.includes(s.form)) return done(nm, lit, x);
  const basic = !/[au]$/.test(v) || /qu$/.test(v), aor = s.form === 'aor' && basic && !IRR[v], inner = aor ? t.slice(0, -1) + 'i' : v === 'ná' && s.form === 'aor' && /^(1s|2f|2p)$/.test(s.subj) ? 'na' : t;
  let f = t; const g = [nm];
  if (s.subj) {
    const long = s.obj || set.long || (v === 'ná' && s.form === 'aor' && !/^3[sn]$/.test(s.subj)), end = ending(s.subj, long ? 5 : 4, set);
    f = inner + end; add(f, `-${end.replace(/e$/, 'ë')} “${PERSON[s.subj][0]}”`, s.subj === '3l' ? 'q-they' : 'q-subject'); g.push(PERSON[s.subj][9]);
  } else if (s.num === 'pl') { f = inner + 'r'; add(f, '-r, because the subject is plural', 'q-verb-plural'); g.push('plural'); }
  else if (s.num === 'du') { f = inner + 't'; add(f, '-t, because the subject is a pair', 'q-verb-dual'); g.push('dual'); }
  else g.push('singular');
  if (s.obj) { f = f + s.obj; add(f, `-${s.obj} “${s.obj === 's' ? 'him, her, it' : 'them'}”`, 'q-object'); g.push(`with “${s.obj === 's' ? 'him, her, it' : 'them'}”`); }
  return done(g.join(', '), lit, x);
}
const caseName = c => CASE.find(x => x[0] === c)[1].toLowerCase(), caseText = c => { const x = CASE.find(y => y[0] === c); return `${x[1]}: “${x[2]}”`; };
const pre = c => ({ gen: 'of ', dat: 'to ', all: 'towards ', abl: 'from ', loc: 'in ', ins: 'with ' }[c] || '');
function noun(word, stem, s, set, gloss, add, done) {
  const w = plain(word), st = stem || undefined, cs = s.case || '', num = s.num || 'sg'; let base = w, bs = st, owned = false, note = '';
  add(w, 'Dictionary form');
  let n = num;
  if (s.own && PERSON[s.own][6]) {
    const du = num === 'du' ? decline(w, st, 'du') : '';
    if (/u$/.test(du)) { add(du, 'Pair', 'q-dual'); base = possess(du, null, s.own, set); n = 'sg'; }
    else base = possess(w, st, s.own, set);
    bs = undefined; owned = true; add(base, `-${base.startsWith(w) ? base.slice(w.length) : ending(s.own, 6, set)} “${PERSON[s.own][1]}”`, s.own === '3l' ? 'q-they' : 'q-poss-suffix');
  }
  const D = (nn, c, long) => decline(base, bs, nn, c, { set, long, owned });
  const stemmed = bs && plain(respell(bs)).replace(/-$/, '') !== w;
  if (n !== 'sg') { const raw = D(n, '', false), fin = D(n, '', true); if (cs) add(fin, { pl: 'Plural', du: 'Pair', part: '-li “some, many”' }[n], NUMRULE[n]); else { add(raw, { pl: 'Plural', du: 'Pair', part: '-li “some, many”' }[n], NUMRULE[n]); add(fin, 'The vowel lengthens in a long word', 'q-lengthen'); } }
  if (cs) { add(D(n, cs, false), caseText(cs), CASERULE[cs]); add(D(n, cs, true), 'The vowel lengthens in a long word', 'q-lengthen'); }
  let r = done('', '');
  if (cs === 'pos' && s.agr === 'pl') { add(D(n, cs, true).replace(/a$/, 'e'), '-ë, because the thing owned is plural', 'q-poss-agree'); r = done('', ''); }
  if (stemmed && r.steps[1] && (n !== 'sg' || cs)) r.steps[1].t += `, on the stem ${spell(plain(respell(bs)).replace(/-$/, ''))}-`, r.stem = true;
  const c = CASE.find(x => x[0] === cs), m = (num === 'pl' || num === 'part' ? (num === 'part' ? 'some ' : '') : num === 'du' ? 'pair of ' : '') + (num === 'sg' ? gloss : many(gloss)), own = s.own && PERSON[s.own][1] ? PERSON[s.own][1] + ' ' : '';
  r.gram = `${cs ? caseName(cs) : 'nominative'} ${NUMNAME[num]}` + (own ? `, with “${own.trim()}”` : '');
  r.lit = cs === 'pos' ? own + m + '’s' : pre(cs) + own + m;
  if (cs === 'pos' && /ua$/.test(D(n, cs, true)) || cs === 'ins' && n === 'sg' && !V.test(base) && !/[áéíóú]$/.test(base)) note = 'The course marks this ending as speculative.';
  r.note = note; return r;
}
function pronoun(s, set, add, done) {
  const P = PERSON[s.per], b = P[3];
  if (s.kind === 'emp') { if (!P[8]) return null; add(ending(s.per, 8, set), 'Emphatic pronoun', 'q-pronoun'); return done(`emphatic, ${P[9]}`, `${P[0]} (emphatic)`); }
  add(b, 'Independent pronoun', 'q-pronoun');
  if (s.kind === 'pos') { if (!P[1]) return null; add(b + 'nya', '-nya makes it “' + P[1] + '”', 'q-poss-indep'); if (s.num === 'pl') add(b + 'nye', 'Plural, to match its noun', 'q-adjective'); return done(`possessive, ${P[9]}${s.num === 'pl' ? ', plural' : ''}`, P[1]); }
  if (s.case) { const t = /t$/.test(b), v = t ? b.slice(0, -1) : b; add(t ? onT(v, v, s.case) : { dat: b + 'n', all: b + 'nna', abl: b + 'llo', loc: b + 'sse', ins: b + 'nen' }[s.case], caseText(s.case), CASERULE[s.case]); }
  return done([s.case ? caseName(s.case) : 'independent', P[9]].join(', '), pre(s.case) + P[2]);
}

/** Work out which choices give a form, for words saved before the builder kept them. */
export function guess(e, f, set = {}) {
  const want = plain(f).toLowerCase(), hit = s => { const r = build(e, s, set); return r && plain(r.f).toLowerCase() === want ? s : null; }, t0 = start(e); let r;
  if (/pron/.test(e.p)) for (const per in PERSON) for (const kind of ['ind', 'pos', 'emp']) for (const c of kind === 'ind' ? ['', 'dat', 'all', 'abl', 'loc', 'ins'] : ['']) if (r = hit({ t: 'p', per, kind, case: c, num: 'sg' })) return r;
  if (r = hit(t0)) return r;
  if (t0.t === 'n') for (const own of ['', ...Object.keys(PERSON)]) for (const [num] of NUM) for (const [c] of CASE) if (r = hit({ t: 'n', num, case: c, own })) return r;
  if (t0.t === 'a') for (const deg of ['', 'int', 'sup']) for (const num of ['sg', 'pl']) if (r = hit({ t: 'a', num, deg })) return r;
  if (t0.t === 'v') for (const [form] of TENSE) for (const num of ['sg', 'pl', 'du']) for (const subj of num === 'sg' ? ['', ...Object.keys(PERSON)] : ['']) for (const obj of ['', 's', 't']) if (r = hit({ t: 'v', form, num, subj, obj })) return r;
  return null;
}
/** Forms Tolkien wrote for exactly this choice. */
export function wrote(e, s) {
  if (e.o) return [];
  const F = e.f || [], n = { sg: '', pl: 'plural', du: 'dual', part: 'partitive-plural' }[s.num || 'sg'];
  let k = [];
  if (s.t === 'n' && !s.own && (s.case || s.num !== 'sg')) { const c = { '': '', gen: 'genitive', pos: 'possessive', dat: 'dative', all: 'allative', abl: 'ablative', loc: 'locative', ins: 'instrumental' }[s.case || '']; k = c ? [[c, n].filter(Boolean).join(' ')] : [n, 'nominative ' + n]; }
  if (s.t === 'v' && !s.obj) { const t = { aor: 'aorist', pres: 'present', past: 'past', perf: 'perfect', fut: 'future', inf: 'infinitive', ger: 'gerund', act: 'active-participle', pas: 'passive-participle', imp: 'imperative' }[s.form], who = { '1s': ' 1st-sg', '2p': ' 2nd-sg-polite', '2f': ' 2nd-sg-familiar', '3s': ' 3rd-sg', '1x': ' 1st-pl-exclusive', '1i': ' 1st-pl-inclusive', '2l': ' 2nd-pl', '3l': ' 3rd-pl' }[s.subj]; if (!s.subj || who) k = [t + (who || (n ? ' ' + n : ''))]; }
  if (s.t === 'a') k = [s.deg === 'int' ? 'intensive' : s.deg === 'sup' ? 'superlative' : s.num === 'pl' ? 'plural' : ''];
  return F.filter(f => f[1] && k.includes(f[1]));
}
