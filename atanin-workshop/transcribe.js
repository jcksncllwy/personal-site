// Latin to Tengwar (CSUR code points), written from Tolkien's own usage:
//   AppE   The Lord of the Rings, Appendix E
//   DTS 20 Namárië in The Road Goes Ever On (Quenya, classical mode)
//   DTS 49 the King's Letter, third version, Sauron Defeated p. 131 (Sindarin, general use)
//   DTS 5, 10, 62  The Lord of the Rings title page, the Brogan letter and other English samples
// DTS numbers are the Mellonath Daeron index of Tolkien's Tengwar specimens.
// tools/test-transcribe.mjs checks the first two manuscripts word by word.
const c = (...n) => String.fromCodePoint(...n.map(x => 0xE000 + x));
const TINCO = 0, PARMA = 1, CALMA = 2, QUESSE = 3, ANDO = 4, UMBAR = 5, ANGA = 6, UNGWE = 7, THULE = 8, FORMEN = 9, HARMA = 0xA, HWESTA = 0xB,
  ANTO = 0xC, AMPA = 0xD, ANCA = 0xE, UNQUE = 0xF, NUMEN = 0x10, MALTA = 0x11, NWALME = 0x13, ORE = 0x14, VALA = 0x15, ANNA = 0x16, VILYA = 0x17,
  THE = 0x1C, OF = 0x1D, ROMEN = 0x20, ARDA = 0x21, LAMBE = 0x22, ALDA = 0x23, SILME = 0x24, SILME_N = 0x25, ESSE = 0x26, ESSE_N = 0x27,
  HYARMEN = 0x28, HWESTA_S = 0x29, YANTA = 0x2A, URE = 0x2B, LONG = 0x2C, HALLA = 0x2D, SHORT = 0x2E, OSSE = 0x32, MH = 0x3A,
  DOTS = 0x43, DOT_BELOW = 0x45, NASAL = 0x50, DOUBLE = 0x51, W = 0x52, HOOK = 0x59, FLOURISH = 0x58;
const TEHTA = { a: 0x40, e: 0x46, i: 0x44, o: 0x4A, u: 0x4C, y: 0x42 };
const LONGV = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ý: 'y', â: 'a', ê: 'e', î: 'i', ô: 'o', û: 'u', ŷ: 'y' };
const PUNCT = { ',': c(0x60), ';': c(0x60), ':': c(0x61), '.': c(0x61), '!': c(0x65), '?': c(0x66) };
const NUQUERNA = { [SILME]: SILME_N, [ESSE]: ESSE_N };
const isV = ch => !!ch && /[aeiouyáéíóúýâêîôûŷëäöü]/.test(ch);

/** One sign: a letter, marks that change it, and the vowel above. AppE: the turned s-letters are used under a vowel mark. */
const sign = (n, marks = [], v) => c(v !== undefined && NUQUERNA[n] || n, ...marks, ...(v === undefined ? [] : [v].flat()));
/** Split off punctuation, transcribe each word, and put it back together. */
const text = (s, word) => s.normalize('NFC').toLowerCase().replace(/[“”"‘\[\]()]/g, '').replace(/[–—]/g, ' ').split(/\s+/).filter(Boolean)
  .map(t => { const [, w, p] = t.match(/^(.*?)([,;:.!?]*)$/); return word(w.replace(/[’']/g, '')) + [...p].map(x => PUNCT[x]).join(''); }).join(' ').trim();
/** Longest match first: [spelling, letter, ...marks]. */
const find = (table, rest) => table.find(([k]) => rest.startsWith(k));
const table = s => s.sort((a, b) => b[0].length - a[0].length);

// ---------- Quenya: classical mode. A vowel sits on the letter before it.
const Q = table([
  ['t', TINCO], ['p', PARMA], ['c', CALMA], ['k', CALMA], ['qu', QUESSE], ['q', QUESSE],
  ['nd', ANDO], ['mb', UMBAR], ['ng', ANGA], ['ngw', UNGWE], ['d', ANDO], ['b', UMBAR], ['g', ANGA], // AppE: lone b only in lb
  ['þ', THULE], ['th', THULE], ['f', FORMEN], ['hw', HWESTA], ['ht', HARMA, null, TINCO],
  ['nt', ANTO], ['mp', PARMA + 0xC], ['nc', ANCA], ['nk', ANCA], ['nqu', UNQUE], ['nq', UNQUE],
  ['n', NUMEN], ['ñ', 0x12], ['ñw', NWALME], ['m', MALTA], ['v', VALA], ['w', VILYA],
  ['rd', ARDA], ['l', LAMBE], ['ld', ALDA], ['s', SILME], ['ss', ESSE], ['z', ESSE], ['h', HYARMEN], ['hy', HYARMEN, DOTS],
  ['hr', HALLA, null, ROMEN], ['hl', HALLA, null, LAMBE], ['y', ANNA, DOTS],
  ['x', CALMA, HOOK], ['ks', CALMA, HOOK], ['ts', TINCO, HOOK], ['ps', PARMA, HOOK], // AppE: “especially in the combinations ts, ps, ks (x)”
]);
function quenyaWord(w, o) {
  let out = [], i = 0, open = false; // open: the last letter can still take a vowel
  const vowel = (v, long) => {
    const s = out.at(-1);
    if (open && (!long || o.long === 'double' && v !== 'a')) s.v = long && v !== 'i' ? [TEHTA[v], TEHTA[v]] : long ? 0x42 : TEHTA[v];
    else out.push({ n: long ? LONG : SHORT, m: [], v: TEHTA[v] });
    open = false;
  };
  while (i < w.length) {
    const r = w.slice(i), d = r.match(/^(?:([aou])i|([aei])u)(?![áéíóú])/);
    // DTS 20: the first vowel goes over yanta (-i) or úre (-u).
    if (d) { out.push({ n: d[1] ? YANTA : URE, m: [], v: TEHTA[d[1] || d[2]] }); open = false; i += 2; continue; }
    const ch = { ë: 'e', ä: 'a', ö: 'o', ü: 'u' }[r[0]] || r[0], lv = LONGV[ch];
    if (lv || TEHTA[ch] && ch !== 'y') { vowel(lv || ch, !!lv); i++; continue; }
    if (i === 0 && /^nw/.test(r)) { out.push({ n: NWALME, m: [] }); open = true; i += 2; continue; } // initial nw- was ñw-
    const h = i > 0 && r[0] === 'h' && isV(r[1]) && r[1] !== 'y';
    if (h) { out.push({ n: HARMA, m: [] }); open = true; i++; continue; } // medial h stayed with harma (Outline of Phonology)
    if (r[0] === 'r' && !r.startsWith('rd')) { // DTS 20: rómen before a vowel, óre elsewhere
      const two = r[1] === 'r', nx = r[two ? 2 : 1], y = nx === 'y';
      out.push({ n: two || isV(nx) ? ROMEN : ORE, m: [...(two ? [DOUBLE] : []), ...(y ? [DOTS] : [])] });
      open = true; i += 1 + two + y; continue;
    }
    const f = find(Q, r); if (!f) { out.push({ raw: r[0] }); open = false; i++; continue; }
    let [k, n, m, then] = f; i += k.length;
    const marks = m ? [m] : [];
    if (k.length === 1 && w[i] === k && k !== 's') { marks.push(DOUBLE); i++; }
    if (then !== undefined) { out.push({ n, m: marks }); n = then; marks.length = 0; }
    if (w[i] === 'y' && k !== 'y' && k !== 'hy') { marks.push(DOTS); i++; }
    out.push({ n, m: marks }); open = true;
  }
  return out.map(s => s.raw ?? sign(s.n, s.m, s.v)).join('');
}
/** options.long: 'carrier' (the usual way) or 'double' (marks written twice, as throughout DTS 55; never for á). */
export const quenya = (s, o = {}) => text(s, w => quenyaWord(w.replace(/-/g, ''), o)); // DTS 20 writes lisse-miruvóreva as one word

// ---------- Sindarin and English: general use. A vowel sits on the letter after it.
/** Letters waiting for the vowel before them. */
function writer() {
  let out = '', held = null;
  const drop = () => { if (held) out += sign(held.long ? LONG : SHORT, [], held.v); held = null; };
  return {
    vowel(v, long) { drop(); held = { v, long }; if (long) drop(); },
    letter(n, ...marks) { out += sign(n, marks, held?.v); held = null; },
    raw(s) { drop(); out += s; }, drop, get held() { return !!held; },
    /** Put a mark under the letter just written. */
    under(m) { const l = [...out], last = l.pop(), n = last.codePointAt(0) - 0xE000; out = l.join('') + (n in NUQUERNA ? c(NUQUERNA[n]) : last) + c(m); },
    /** Hang an s from the letter just written, inside any vowel mark it carries. */
    hook() { const [, l, v] = out.match(/^(.*?)([\uE040-\uE04F\uE053]*)$/su); out = l + c(HOOK) + v; },
    end() { drop(); return out; }
  };
}
const S = table([
  ['t', TINCO], ['p', PARMA], ['c', QUESSE], ['k', QUESSE], ['d', ANDO], ['b', UMBAR], ['g', UNGWE],
  ['th', THULE], ['f', FORMEN], ['ph', FORMEN], ['ch', HWESTA], ['dh', ANTO], ['v', AMPA],
  ['n', NUMEN], ['m', MALTA], ['ng', NWALME], ['w', VALA], ['r', ROMEN], ['rh', ROMEN, null, HYARMEN], ['l', LAMBE], ['lh', LAMBE, null, HYARMEN],
  ['s', SILME], ['ss', ESSE], ['h', HYARMEN], ['hw', HWESTA_S], ['qu', QUESSE, W], ['x', QUESSE, HOOK],
  ['nt', TINCO, NASAL], ['nd', ANDO, NASAL], ['mp', PARMA, NASAL], ['mb', UMBAR, NASAL], ['nc', QUESSE, NASAL],
  ['nn', NUMEN, NASAL], ['mm', MALTA, NASAL], ['nth', THULE, NASAL], ['nch', HWESTA, NASAL], ['mph', FORMEN, NASAL], ['ndh', ANTO, NASAL], // AppE: the bar is “the nasal of the same series”
]);
function sindarinWord(w) {
  const o = writer(); let i = 0;
  while (i < w.length) {
    const r = w.slice(i), g = r.match(/^(?:([ao])e|([aeou])i|(a)[uw](?![aeiouy]))/), v = { ë: 'e', ä: 'a', ö: 'o', ü: 'u' }[r[0]] || r[0];
    // DTS 49: ae is a over yanta, ai and ui are a, u over anna. Not attested there: oe, ei, au, built the same way.
    if (g) { o.vowel(TEHTA[g[1] || g[2] || g[3]]); o.letter(g[1] ? YANTA : g[2] ? ANNA : VALA); i += 2; continue; }
    if (i === 0 && /^i[aeouáéóúâêôû]/.test(r) || /^y[aeiouáéíóúâêîôû]/.test(r)) { o.letter(YANTA); i++; continue; }
    if (i === 0 && r.startsWith('mh')) { o.letter(MH); i += 2; continue; } // DTS 49 mhellyn; inside a word it is m + h
    if (LONGV[v] || TEHTA[v]) { o.vowel(TEHTA[LONGV[v] || v], !!LONGV[v]); i++; continue; }
    if (i === 0 && /^[rl]h/.test(r)) { o.letter(v === 'r' ? ARDA : ALDA); i += 2; continue; }
    if (v === 'f' && r.length === 1) { o.letter(AMPA); i++; continue; } // final f is [v]: DTS 49 Cordof
    if (/^ng[aeiouyáéíóúýâêîôûŷlrw]/.test(r) && i > 0) { // [ŋg] inside a word, as in DTS 49 anglennatha
      const l = r[2] === 'w' && isV(r[3]); o.letter(UNGWE, NASAL, ...(l ? [W] : [])); i += l ? 3 : 2; continue;
    }
    if (v === 'r' && r.length === 1) { o.letter(ORE); i++; continue; } // DTS 49: óre only at the end of a word
    const f = find(S, r); if (!f) { o.raw(v); i++; continue; }
    const [k, n, m, then] = f, marks = m ? [m] : []; i += k.length;
    if (/^[lrtpcdbg]$/.test(k) && w[i] === k) { marks.push(DOUBLE); i++; }
    if (/[tdcgbpnlrs]$/.test(k) && then === undefined && w[i] === 'w' && isV(w[i + 1])) { marks.push(W); i++; }
    o.letter(n, ...marks); if (then !== undefined) o.letter(then);
  }
  return o.end();
}
/** DTS 49 writes the article i above the first letter of the next word (i Mbair, i Drann); pass join: false to keep it apart. */
export const sindarin = (s, { join = true } = {}) => text(join ? s.replace(/(^|\s)i (?=[^\s\daeiouyáéíóúâêîôûŷ])/gi, '$1i') : s, w => sindarinWord(w.replace(/-/g, '')));
export const elvish = (lang, s) => lang === 'q' ? quenya(s) : sindarin(s);

// ---------- English by its spelling, as on the title page of The Lord of the Rings.
const VOICED_TH = /^(this|that|th[eo]se|they|them|themselves|their|theirs|then|there|therefore|than|though|thou|thee|thy|thine|thus|with|within|without|mother|father|brother|other|another|either|neither|whether|weather|together|gather|rather|further|feather|leather|heather|northern|rhythm|clothe|loathe|breathe|bathe|smooth|soothe|southern|worthy)s?$/;
const Z_WORDS = /^(is|was|his|has|as|these|those|whose|hers|ours|yours|theirs|always|because|does|goes)$/;
const K_CH = /^(christ|chaos|character|chorus|chord|school|scholar|echo|ache|anchor|stomach|monarch|michael|chronicle|architect)/;
const SOFT_NG = /^(sing|ring|hang|bring|wring|swing|string|cling|fling|bang|long(?=ing)|wrong|young(?!e)|strong(?!e)|king|thing|wing)(er|ed|ing|ings|ers)?s?$/;
const E = table([
  ['t', TINCO], ['p', PARMA], ['ch', CALMA], ['k', QUESSE], ['c', QUESSE], ['ck', QUESSE], ['d', ANDO], ['b', UMBAR], ['j', ANGA], ['g', UNGWE],
  ['th', THULE], ['f', FORMEN], ['ph', FORMEN], ['sh', HARMA], ['v', AMPA], ['gh', UNQUE], ['n', NUMEN], ['m', MALTA], ['w', VALA], ['wh', HWESTA_S],
  ['l', LAMBE], ['s', SILME], ['z', ESSE], ['h', HYARMEN], ['qu', QUESSE, W], ['q', QUESSE], ['x', QUESSE, HOOK],
  ['nt', TINCO, NASAL], ['nd', ANDO, NASAL], ['nk', QUESSE, NASAL], ['nc', QUESSE, NASAL], ['mp', PARMA, NASAL], ['mb', UMBAR, NASAL], ['nch', CALMA, NASAL], ['nth', THULE, NASAL], ['mph', FORMEN, NASAL],
]);
const BREVE = 0x53;
const Y_AS_VOWEL = 0x16, GH_STEM = 0x1F;
/** cover: spelled as on the cover of The Fall of Númenor (deluxe edition, 2026). Each such line names the word it comes from. */
function englishWord(w, V, cover = false) {
  if (w === 'the') return c(THE); if (w === 'of') return c(OF); if (w === 'and') return c(ANDO, NASAL);
  if (w === 'war') w = 'wor'; // DTS 5 writes both of these by sound
  if (w === 'history') w = 'histori';
  const here = w.match(/^(t?here|where)(in|by|of|after|fore|upon|to|with|as)$/);
  if (here) return englishWord(here[1], V, cover) + englishWord(here[2], V, cover);
  if (cover && w === 'are') return c(ROMEN, TEHTA.a);              // no silent e
  if (cover && w === 'power') w = 'powr';                          // no e
  const o = writer(), end = w.length - 1; let i = 0;
  while (i < w.length) {
    const r = w.slice(i), ch = r[0], nx = r[1] || '';
    if (cover) { // Númenor's ú is a plain u there
      const hangs = !o.held && /(ng|[tcs]h|[tpkcdbgfvmnw])$/.test(w.slice(0, i));
      if (r === 's' && hangs) { o.hook(); break; }                                                                // things, Rings
      if (r === 'es' && hangs && !/[cg]$|[cs]h$/.test(w.slice(0, i)) && /[aeiouy]/.test(w.slice(0, i - 1))) { o.hook(); o.under(DOT_BELOW); break; } // Elves
      if (r.startsWith('ea')) { o.vowel(V.e); o.drop(); o.under(0x41); i += 2; continue; }                        // earth
      if (r === 'y' && i && !isV(w[i - 1])) { o.letter(Y_AS_VOWEL); i++; continue; }                              // by
      if (r.startsWith('oo')) { o.vowel(V.o, true); i += 2; continue; }                                           // book
      if (r.startsWith('gh') && i) { o.letter(GH_STEM); i += 2; continue; }                                       // brought
      if (r.startsWith('ch') && K_CH.test(w)) { o.letter(QUESSE); o.drop(); o.raw(c(HALLA)); i += 2; continue; }  // Christopher
      if (ch === 'h' && !isV(nx)) { o.drop(); o.raw(c(HALLA)); i++; continue; }                                   // John
      if (ch === 'r' && w !== 'powr' && isV(w[i - 1] || '') && (!nx || !isV(nx) && nx !== 'r')) { o.letter(ROMEN); i++; continue; }                                   // together, earth
      const hook = r.match(/^([aeiou])s$/), before = w.slice(0, i).match(/(th|[tpdbmnw])$/);
      if (hook && before && !o.held) { o.under(HOOK); o.under(hook[1] === 'a' ? 0x41 : V[hook[1]]); break; }      // was, this
    }
    if (isV(ch) && !(ch === 'y' && isV(nx))) {
      // Silent final e: a dot under the letter before it.
      if (ch === 'e' && i === end && i > 1 && !o.held && (!isV(w[i - 1]) || w[i - 1] === 'y') && /[aeiouy]/.test(w.slice(0, i - 1).replace(/^y/, ''))) { o.under(DOT_BELOW); i++; continue; }
      // Silent e before a final s, as in tales: the dot, then the s as a flourish.
      if (r === 'es' && i > 1 && !/[aeiouyszxcg]/.test(w[i - 1]) && !/[cs]h$/.test(w.slice(0, i)) && /[aeiouy]/.test(w.slice(0, i - 1))) { o.under(DOT_BELOW); o.raw(c(FLOURISH)); break; }
      const g = r.match(/^(?:([aeou])[iy]|([aeo])[uw])/);
      if (g && !/^eu/.test(r)) { o.vowel(V[g[1] || g[2]]); o.letter(g[1] ? ANNA : VALA); i += 2; continue; }
      if (/^oo/.test(r)) { o.vowel([V.o, V.o]); i += 2; continue; }          // DTS 10 too
      if (/^(ee|ea|eu)/.test(r)) { o.vowel(V.e); o.vowel(V[r[1]]); o.drop(); i += 2; continue; } // DTS 5 seen, Reuel; DTS 10 dear
      if (LONGV[ch]) o.vowel(V[LONGV[ch]], !cover); else o.vowel(ch === 'y' ? BREVE : V[{ ë: 'e', ä: 'a', ö: 'o', ü: 'u' }[ch] || ch]);
      i++; continue;
    }
    if (r.startsWith('th')) { o.letter(VOICED_TH.test(w) ? ANTO : THULE); i += 2; continue; }
    if (r.startsWith('ch') && K_CH.test(w)) { o.letter(HWESTA); i += 2; continue; }  // DTS 10 Michael
    if (r.startsWith('ng')) { if (r.length < 3 || /^ng(s|th)/.test(r) || SOFT_NG.test(w)) o.letter(NWALME); else o.letter(UNGWE, NASAL); i += 2; continue; }
    if (/^n[ct]h/.test(r) === false && /^nc[eiy]/.test(r)) { o.letter(NUMEN); i++; continue; }
    const two = ch === nx && !/^cc[eiy]/.test(r) ? 1 : 0, after = r[1 + two] || '', D = two ? [DOUBLE] : [];
    if (ch === 'r') { o.letter(isV(after) && !(after === 'e' && i + 1 + two === end) ? ROMEN : ORE, ...D); i += 1 + two; continue; }
    if (!cover && ch === 's' && nx !== 'h' && Z_WORDS.test(w) && i + 1 >= end) { o.letter(ESSE); i++; continue; } // DTS 5 is, as
    if (ch === 's' && i === end && i > 0 && !o.held && !/[aeiouys]/.test(w[i - 1])) { o.raw(c(FLOURISH)); i++; continue; } // final -s after a letter
    if (ch === 'c' && /[eiy]/.test(nx)) { o.letter(SILME); i++; continue; }
    if (ch === 'y') { o.letter(ANNA); i++; continue; }
    const f = find(E, r); if (!f) { o.raw(ch); i++; continue; }
    const [k, n, m, then] = f; i += k.length;
    if (k.length === 1 && two) i++;
    o.letter(n, ...(m ? [m] : []), ...(k.length === 1 ? D : [])); if (then !== undefined) o.letter(then);
  }
  return o.end();
}
/** options.swap: dot for e and acute for i, as in DTS 10. The title page (DTS 5) has them the other way.
    options.style 'cover': as on the cover of The Fall of Númenor, which also swaps them. */
export function english(s, { style = '', swap = style === 'cover' } = {}) {
  const V = swap ? { ...TEHTA, e: TEHTA.i, i: TEHTA.e } : TEHTA;
  return text(s.replace(/-/g, ' '), w => englishWord(w, V, style === 'cover')).replaceAll(c(OF) + ' ' + c(THE), c(OF, DOUBLE)); // “of the”
}
