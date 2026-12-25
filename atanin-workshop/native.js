// The builder as plain JSON in, JSON out, for apps that run it in JavaScriptCore (AtaninKit).
// The website doesn't load this file. tools/bundle-engine.mjs packs it with the modules it uses.
import * as G from './grammar.js?v=af98dcee';
import * as Q from './quenya.js?v=af98dcee';
import { elvish, english } from './transcribe.js?v=af98dcee';
import { LANG, LABEL, MEANS, SAYS, sentence, tengwar, englishTengwar, ENGLISH, wordUrl, citation, setSources } from './text.js?v=af98dcee';
import { lex, newId, newKey, tidy, pos, KINDS, search, formsOf, norm, fill, derive, entryOf, adopt, checks, panel, choose, useAlt, settle, take, unspoken, blank, PRONOUN_TIP } from './builder.js?v=af98dcee';

let rules = [];
export function start({ q, s, rules: r, sources }) { lex.q = q; lex.s = s; rules = r; setSources(sources); return true; }
const SITE = 'https://jacksoncallaway.com', full = u => u && u[0] === '/' ? SITE + u : u || '';
const rule = id => { const r = rules.find(x => x.id === id); return r && { id, title: r.title, sum: r.sum, quote: r.quote, url: full(r.src.url), where: `${r.src.name}, ${r.src.sec}`, short: r.title + (r.src.sec[0] === '§' ? ` (Quenya course ${r.src.sec})` : ' (Eldamo)') }; };
const hit = e => ({ id: e.i, f: G.clean(e.v), label: e.b, kind: pos(e.p), gloss: e.g || 'no gloss', from: e.o || '' });

export const menu = () => ({ kinds: KINDS.map(([v, t]) => ({ v, t, off: false })), labels: Object.entries(LABEL).map(([id, t]) => ({ id, t, means: MEANS[id] })), pronouns: Object.entries(Q.PERSON).map(([per, P]) => ({ per, f: P[3], t: P[2] })), pronounTip: PRONOUN_TIP, says: { ...SAYS, credits: undefined } });
export const find = ({ lang, text, kind }) => search(lex[lang], text, kind).map(hit);
export const write = ({ mode, text }) => mode === 'e' ? english(text) : elvish(mode, text);

/** Sindarin: the forms on offer for a dictionary word. */
function sindarinForms(e, w) {
  const made = formsOf(e, 's'), wrote = (e.f || []).filter(f => !/^(stem|suffix|prefix|\?)/.test(f[1])).slice(0, 14).map(f => { const m = made.find(x => norm(x.f) === norm(f[0])); return { f: f[0].replace(/^-/, ''), gram: f[1], rule: m?.rule || [], key: m?.key, src: f[2] }; });
  return [...wrote, ...made].map((x, n) => ({ n, x, f: x.f, note: x.src ? `${x.gram} · ${citation(x.src)}` : x.who ? `“${x.who}”` : x.name || x.gram || '', attested: !!x.src, on: !!w && w.f === x.f }));
}
export const forms = ({ id }) => { const e = lex.s.find(x => x.i === id); return e ? sindarinForms(e).map(({ x, ...o }) => o) : []; };

const ACT = {
  open() {},
  phrase(c, b, a) { c.phrase = a.text; }, source(c, b, a) { c.source = a.text; }, style(c, b, a) { c.english.style = a.text; c.english.tengwar = ''; }, note(c, b, a) { b.note = a.text; },
  add(c, b, a) { // a dictionary word, or a pronoun; replaces word `sel` when a.swap is set
    const e = lex[b.lang].find(x => x.i === a.id), old = a.swap ? b.words[a.sel] : null;
    if (b.lang === 'q') return take(b.words, e, a.per ? { t: 'p', per: a.per, kind: 'ind', case: '', num: 'sg' } : null, c.set, old);
    if (!e) return;
    const n = fill(e, (sindarinForms(e)[a.form] || { x: formsOf(e, 's')[0] }).x, 's');
    if (old) { Object.assign(old, n); return a.sel; }
    b.words.push({ k: newKey(), ov: [], ...n }); return b.words.length - 1;
  },
  form(c, b, a) { const w = b.words[a.sel], e = w && lex.s.find(x => x.i === w.id), f = e && sindarinForms(e)[a.form]; if (f) Object.assign(w, fill(e, f.x, 's')); },
  is(c, b) { b.words.push(unspoken(b.lang)); return b.words.length - 1; },
  blank(c, b) { b.words.push(blank()); return b.words.length - 1; },
  choose(c, b, a) { choose(b.words, a.sel, c.set, a.id, a.value); },
  alt(c, b, a) { const x = panel(b.words, a.sel, c.set)?.alts[a.n]; if (x) useAlt(b.words[a.sel], x.a, c.set); },
  fix(c, b, a) { checks(b, c)[a.n]?.fix?.(); return Math.min(a.sel, b.words.length - 1); },
  move(c, b, a) { const j = a.sel + a.by, [w] = j >= 0 && j < b.words.length ? b.words.splice(a.sel, 1) : []; if (!w) return a.sel; b.words.splice(j, 0, w); return j; },
  remove(c, b, a) { b.words.splice(a.sel, 1); return -1; },
  hand(c, b, a) { const w = b.words[a.sel]; if (!w || !['f', 'lit', 'gram', 'note', 'label', 'tw'].includes(a.key)) return; w[a.key] = a.text; if (!w.ov.includes(a.key)) w.ov.push(a.key); },
  auto(c, b, a) { const w = b.words[a.sel]; if (w?.spec) { w.ov = []; derive(w, entryOf(w), c.set); } },
  setting(c, b, a) { c.set[a.id] = a.value; c.blocks.forEach(x => settle(x.words, c.set)); },
};
const word = w => ({ f: w.f, lit: w.lit, gram: w.gram, note: w.note, label: LABEL[w.label] ? w.label : 'adapted', tw: w.tw, url: wordUrl(w.id) || '', cites: (w.cite || []).map(citation), rules: (w.rules || []).map(rule).filter(Boolean), hand: w.ov || [] });
function show(c, lang, sel) {
  const b = c.blocks.find(x => x.lang === lang), w = b.words[sel], p = lang === 'q' && w?.spec ? panel(b.words, sel, c.set) : null, e = lang === 's' && w?.id ? lex.s.find(x => x.i === w.id) : null;
  return {
    phrase: c.phrase, source: c.source, english: englishTengwar(c), style: { id: 'style', kind: 'pick', label: 'English spelling', value: c.english.style, options: ENGLISH.map(([v, t]) => ({ v, t, off: false })) }, credits: SAYS.credits(c.source),
    blocks: c.blocks.map(x => ({ lang: x.lang, name: LANG[x.lang], sentence: sentence(x) || '', tengwar: x.words.length ? tengwar(x) : '', literal: x.words.map(y => y.lit).filter(Boolean).join(' · '), note: x.note, words: x.words.map(word) })),
    issues: checks(b, c).map((x, n) => ({ n, text: x.t, rule: rule(x.rule) || null, fixable: !!x.fix })),
    panel: w ? { about: p?.about || (e ? `${pos(e.p)}: ${e.g}` : ''), controls: p?.controls || [], roles: p?.roles || [], roleNote: p?.roleNote || '', guess: p?.guess || '', using: p?.using ? citation(p.using) : '',
      steps: (p?.steps || []).map(x => ({ f: x.f, t: x.t, rule: rule(x.rule) || null })), alts: (p?.alts || []).map((x, n) => ({ n, f: x.f, src: citation(x.src), on: x.on })), forms: e ? sindarinForms(e, w).map(({ x, ...o }) => o) : [] } : null,
    settings: lang === 'q' && b.words.some(x => x.spec) ? Q.SETTINGS.map(([id, label, o, r]) => ({ id, label, value: c.set[id] ?? o[0][0], options: o.map(([v, t]) => ({ v, t, off: false })), rule: rule(r) || null })) : [],
  };
}
/** { card, lang, sel, act: { do, … } } → { card, lang, sel, view }. The card is what the website saves and shares. */
export function run({ card, lang = 'q', sel = -1, act = { do: 'open' } }) {
  const c = tidy(card || { id: newId() }); c.blocks[0].words.forEach(w => adopt(w, c.set));
  const b = c.blocks.find(x => x.lang === lang), f = Object.hasOwn(ACT, act.do) ? ACT[act.do] : ACT.open, to = f(c, b, { ...act, sel });
  sel = to ?? sel; if (!b.words[sel]) sel = -1;
  return { card: c, lang, sel, view: show(c, lang, sel) };
}
