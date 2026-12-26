// The word builder without its page: finding words, building them from choices, checking
// the sentence, and describing the controls to show. The website and the app both draw these.
import * as G from './grammar.js?v=3c32551c';
import * as Q from './quenya.js?v=3c32551c';
import { review, links, facts, describes, canBe } from './agree.js?v=3c32551c';
import { LANG, ENGLISH } from './text.js?v=3c32551c';

/** The dictionaries, by language. Whoever starts the builder fills these in. */
export const lex = {};
export const newId = () => 'd' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
const SPEC = { t: ['n', 'v', 'a', 'p', 'x'], num: Q.NUM.map(x => x[0]), case: Q.CASE.map(x => x[0]), own: ['', ...Object.keys(Q.PERSON)], agr: ['', 'pl'], form: Q.TENSE.map(x => x[0]), subj: ['', ...Object.keys(Q.PERSON)], obj: ['', 's', 't'], deg: ['', 'int', 'sup'], adv: ['', '1'], per: Object.keys(Q.PERSON), kind: ['ind', 'pos', 'emp'] };
const tidySpec = x => { if (!x || !SPEC.t.includes(x.t)) return null; const o = {}; for (const k in SPEC) if (SPEC[k].includes(x[k])) o[k] = x[k]; if (o.t === 'v' && !o.form || o.t === 'p' && !(o.per && o.kind)) return null; if (Array.isArray(x.a)) o.a = x.a.slice(0, 3).map(v => String(v).slice(0, 80)); return o; };
export const HAND = ['f', 'lit', 'gram', 'note', 'label', 'tw', 'cite', 'rules'], newKey = () => Math.random().toString(36).slice(2, 8);
const tidySet = x => Object.fromEntries(Q.SETTINGS.flatMap(([k, , o]) => o.some(v => v[0] === x?.[k]) ? [[k, x[k]]] : []));
/** Keep only known fields, as short strings: cards can arrive from links and files. */
export function tidy(c) {
  const s = (v, n = 600) => typeof v === 'string' ? v.slice(0, n) : '', a = v => Array.isArray(v) ? v : [];
  return { id: s(c.id, 60) || newId(), phrase: s(c.phrase, 300), source: s(c.source, 200), english: { spelling: s(c.english?.spelling, 300), tengwar: s(c.english?.tengwar), style: ENGLISH.some(x => x[0] === c.english?.style) ? c.english.style : '' }, set: tidySet(c.set),
    blocks: ['q', 's'].map(l => { const b = a(c.blocks).find(x => x?.lang === l) || {}; return { lang: l, note: s(b.note), tengwar: s(b.tengwar),
      words: a(b.words).slice(0, 60).map(w => ({ f: s(w.f, 80), tw: s(w.tw, 80), lit: s(w.lit, 120), gram: s(w.gram, 160), note: s(w.note), label: s(w.label, 12), id: s(w.id, 12), p: s(w.p, 20), base: s(w.base, 80), old: s(w.old, 12), cite: a(w.cite).slice(0, 6).map(x => s(x, 40)), rules: a(w.rules).slice(0, 8).map(x => s(x, 40)), k: s(w.k, 8) || newKey(), role: ['subj', 'obj', '-'].includes(w.role) ? w.role : '', of: s(w.of, 8), ov: a(w.ov).filter(x => HAND.includes(x)), ...(tidySpec(w.spec) ? { spec: tidySpec(w.spec) } : {}) })) }; }) };
}

const POS = { n: 'Noun', v: 'Verb', adj: 'Adjective', adv: 'Adverb', pron: 'Pronoun', prep: 'Preposition', conj: 'Conjunction', name: 'Name', suf: 'Suffix', pref: 'Prefix', interj: 'Interjection', article: 'Definite article', cardinal: 'Number', ordinal: 'Ordinal number', particle: 'Particle' };
export const pos = p => POS[p] || POS[(p || '').split(' ')[0]] || 'Word';
export const shortGloss = g => (g || '').replace(/\[[^\]]*\]|\([^)]*\)|[⚠️*†?]/gu, '').split(/[,;]/)[0].trim();
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f¹²³⁴⁵⁶⁷⁸⁹()]/g, '').replace(/-$/, '');
const IRREG = { man: 'men', woman: 'women', child: 'children', foot: 'feet', tooth: 'teeth', leaf: 'leaves', wolf: 'wolves', elf: 'elves', dwarf: 'dwarves', life: 'lives', knife: 'knives', people: 'peoples' };
const many = m => m.replace(/([A-Za-z]+)$/, w => IRREG[w.toLowerCase()] || (/[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/.test(w) ? w + 'es' : w + 's'));
const nounish = p => /^n\b|name/.test(p), RANK = { tolkien: 0, adapted: 1, coined: 2 };
const used = e => (e.r?.length || 0) + (e.f?.length || 0);   // well-attested words first
export const KINDS = [['', 'Any'], ['n', 'Noun'], ['v', 'Verb'], ['a', 'Adjective'], ['p', 'Pronoun'], ['o', 'Other']];
export const kindOf = e => /pron/.test(e.p) ? 'p' : { x: 'o' }[Q.typeOf(e.p)] || Q.typeOf(e.p);
export function search(list, q, kind) {
  q = fold(q.trim()).replace(/^to /, ''); if (!q) return [];
  const out = [], re = new RegExp(`(^|[^a-z])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`);
  for (const e of list) {
    if (kind && kindOf(e) !== kind) continue;
    const v = e._v ??= fold(e.v), g = e._g ??= fold(e.g).replace(/[*†⚠️]/gu, '');
    const senses = e._s ??= g.split(/[,;]/).map(x => x.replace(/\[[^\]]*\]/g, '').trim().replace(/^to /, ''));
    const i = senses.indexOf(q);
    const s = v === q ? 0 : i === 0 ? 1 : i > 0 ? 2 : re.test(g) ? 4 : v.startsWith(q) ? 5 : q.length > 3 && g.includes(q) ? 7 : 9;
    if (s < 9) out.push([s + RANK[e.b] * .8 + (e.p === 'name' && s ? 1.5 : 0) + (e.e ? .3 : 0) + (e.o ? .2 : 0), e]);
  }
  return out.sort((a, b) => a[0] - b[0] || used(b[1]) - used(a[1]) || a[1].v.length - b[1].v.length).slice(0, 40).map(x => x[1]);
}
/** Tengwar spelling where today's letters hide an older sound (þ, ñ). */
function spelling(e, form) {
  const t = e.t || '';
  if (t === 'ñ-') return form.replace(/^n/i, 'ñ'); if (t === 'þ-') return form.replace(/^s/i, 'þ');
  if (t === 'þ' && (e.v.match(/s/gi) || []).length === 1) return form.replace(/s/i, 'þ');
  return '';
}
export function formsOf(e, lang) {
  if (lang === 's' && /article/.test(e.p)) return [{ f: 'i', name: 'the', gram: 'singular', rule: ['s-article'] }, { f: 'in', name: 'the, before a plural', gram: 'plural', rule: ['s-article'] }, { f: 'en', name: 'of the', gram: 'genitive', rule: ['s-mixed'] }];
  const n = nounish(e.p), one = !/ /.test(e.v);
  const f = !one ? [] : n ? G.sNoun(e.v, e.t) : /adj/.test(e.p) ? G.sAdj(e.v, e.t) : e.p === 'v' ? [] : G.sOther(e.v, e.t);
  return f.length ? f : [{ f: G.clean(e.v).replace(/-$/, ''), name: 'as listed', gram: '', rule: [] }];
}
export const norm = s => fold(s).replace(/[-·‘’']/g, '').replace(/k/g, 'c').replace(/ð/g, 'dh');
export function fill(e, x, lang) {
  const base = G.clean(e.v), wrote = (e.f || []).find(a => norm(a[0]) === norm(x.f)), same = norm(x.f) === norm(base);
  const label = e.b === 'tolkien' && !same && !wrote ? 'adapted' : e.b, m = e.p === 'name' ? base : shortGloss(e.g);
  const pre = x.key && x.key !== 'poss' ? { gen: 'of ', dat: 'to ', all: 'to ', abl: 'from ', loc: 'in ', ins: 'with ' }[x.key.replace('pl', '')] || '' : '';
  const lit = x.who ? `${x.who} ${m}` : pre + (nounish(e.p) && /plural/.test(x.gram) ? many(m) : m);
  return { f: x.f, tw: spelling(e, x.f), lit, gram: [pos(e.p), x.gram].filter(Boolean).join(', '), label, id: e.i, p: e.p, base, old: lang === 's' ? e.t || '' : '',
    note: `“${m[0]?.toUpperCase() || ''}${m.slice(1)}.”` + (same ? '' : ` From *${base}*.`) + (e.b === 'coined' ? ` Modern coinage${e.d ? ` from the root *${e.d}*` : ''}.` : e.e ? ` From Tolkien’s ${e.e} writing.` : '') + (e.o ? ` The name is ${e.o}${same ? '' : `; the ${LANG[lang]} form is added here`}.` : '') + (x.note ? ` ${x.note}` : ''),
    cite: wrote && !same ? [wrote[2]] : (e.r || []).slice(0, 2).map(r => r[0]), rules: x.rule || [] };
}
/** Rebuild a Quenya word from its dictionary entry and choices, leaving hand-edited fields alone. */
export function derive(w, e, set) {
  const s = w.spec, g = e.p === 'name' ? G.clean(e.v) : shortGloss(e.g), r = Q.build(e, s, set, g); if (!r) return false;
  const base = G.clean(e.v), att = s.a, f = att ? att[0] : r.f, isBase = Q.same(f) === Q.same(base.replace(/-$/, ''));
  const hit = att ? [att[0], att[2], att[1]] : (e.f || []).find(x => Q.same(x[0]) === Q.same(f));
  const label = e.b !== 'tolkien' ? e.b : r.how === 'guess' || r.how === 'course' && !hit ? 'adapted' : hit || isBase || s.t === 'x' ? 'tolkien' : 'adapted';
  const low = t => /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t, steps = att ? [] : r.steps.slice(1);
  const said = s.t === 'p' ? r.lit : g, cap = said ? `“${said[0].toUpperCase()}${said.slice(1)}.”` : '';
  const how = att && !isBase ? ` From *${base}*, in a form Tolkien wrote.` : steps.length && s.t !== 'x' ? ` Built from *${r.steps[0].f}*: ${steps.map(x => `*${x.f}* (${low(x.t)})`).join(', ')}.` : '';
  const auto = { f, tw: spelling(e, f), lit: r.lit, gram: [s.t === 'p' ? 'Pronoun' : pos(e.p), att ? att[2] : r.gram].filter(Boolean).join(', '), label,
    note: cap + how + (e.b === 'coined' ? ` Modern coinage${e.d ? ` from the root *${e.d}*` : ''}.` : e.e ? ` From Tolkien’s ${e.e} writing.` : '') + (e.o ? ` The name is ${e.o}${isBase ? '' : '; the Quenya form is added here'}.` : '') + (r.note && !att ? ' ' + r.note : ''),
    cite: hit && !isBase ? [att ? att[1] : hit[2]] : (e.r || []).slice(0, 2).map(x => x[0]), rules: att ? [] : [...new Set(r.steps.map(x => x.r).filter(Boolean))].slice(0, 8) };
  if (att) hit && (auto.cite = [att[1]]);
  Object.assign(w, { id: e.i || '', p: e.p, base, old: '' });
  for (const k of HAND) if (!w.ov.includes(k)) w[k] = auto[k];
  return true;
}
/** The dictionary entry behind a word. Pronouns are looked up by form, since each person is its own entry. */
export function entryOf(w) {
  if (w.spec?.t !== 'p') return lex.q.find(e => e.i === w.id);
  const f = Q.build({ v: 'x' }, w.spec)?.f, b = Q.PERSON[w.spec.per][3], P = v => { const m = lex.q.filter(e => /pron/.test(e.p) && Q.same(e.v) === Q.same(v) && !/^-|-$/.test(e.v)); return m.find(e => !e.e) || m[0]; };
  return (f && P(f)) || { ...(P(b) || { p: 'pron', b: 'adapted' }), v: b };
}
/** Older cards have finished text only: recover the choices, and keep any wording that differs. */
export function adopt(w, set) {
  if (w.spec || !w.id) return; const e = lex.q.find(x => x.i === w.id); if (!e) return;
  const g = Q.guess(e, w.f, set); if (!g) return;
  const t = { ...w, spec: g, ov: [] }; if (!derive(t, entryOf(t) || e, set)) return;
  w.spec = g; w.ov = HAND.filter(k => JSON.stringify(t[k] ?? '') !== JSON.stringify(w[k] ?? ''));
}
export function checks(b, c) {
  if (b.lang === 'q') return review(b.words, (i, ch) => () => { const w = b.words[i]; Object.assign(w.spec, ch); delete w.spec.a; w.ov = []; derive(w, entryOf(w), c.set); }, i => () => b.words.splice(i, 1));
  const out = [], W = b.words;
  W.forEach((w, i) => {
    const prev = W[i - 1], warn = (t, fix) => out.push({ t, fix });
    if (b.lang === 's' && prev && w.base && w.p !== 'v') {
      const tr = G.TRIGGERS[prev.f.toLowerCase().replace(/[-·]/g, '')], many1 = prev.f.toLowerCase() === 'in' && !/plural/.test(w.gram), plural = many1 || /plural/.test(w.gram);
      const adj = !tr && (/adj/.test(w.p) || /^([lmnt]|c|d)[íî]n$/.test(w.base)) && nounish(prev.p || '');
      if ((tr && prev.f !== 'a') || adj) {
        const kind = tr ? tr[0] : 'soft', src = plural ? G.sPlural(w.base) : w.base, want = G.mutate(src, kind, w.old);
        if (norm(want) !== norm(w.f)) warn(many1 ? `“in” goes with a plural: ${w.base} becomes ${want}.` : `After “${prev.f}”, ${src} usually becomes ${want}.`, () => { w.f = want; if (many1) { w.gram = w.gram.replace('singular', 'plural'); w.rules = ['s-plural', ...w.rules]; w.lit = many(w.lit); } w.rules = [...new Set([...w.rules.filter(r => !/^s-(soft|nasal|stop|mixed)$/.test(r)), 's-' + kind, ...(tr ? [] : ['s-where'])])]; w.gram = w.gram.replace(/, \w+ mutation/, '') + `, ${kind} mutation`; if (w.label === 'tolkien') w.label = 'adapted'; });
      }
      if (prev.f.toLowerCase() === 'i' && plural) warn('The plural article is “in”. It shows as “i” only where nasal mutation has removed the n.');
    }
    if (!w.id && !/^\[/.test(w.f) && !w.rules.length) warn(`“${w.f || '(empty)'}” isn’t linked to a dictionary word.`);
  });
  return out;
}

// ---------- the controls for a Quenya word
const only = (s, ch) => { const x = { ...s, ...ch }; delete x.a; return x; };
/** Change a word's choices and rebuild it. Falls back to the plain form if the choices no longer fit together. */
export function change(w, ch, set) {
  w.spec = only(w.spec, ch); w.ov = [];
  if (!derive(w, entryOf(w), set)) { Object.assign(w.spec, { form: 'aor', subj: '', obj: '', num: 'sg', kind: 'ind' }); derive(w, entryOf(w), set); }
}
/** Menus and switches for word i. Each option shows the form it would give. `on` turns a value into the change to make. */
function controlList(W, i, set) {
  const w = W[i], e = entryOf(w), s = w.spec, out = []; if (!e) return out;
  const would = ch => Q.build(e, only(s, ch), set)?.f, person = Object.keys(Q.PERSON);
  const add = (id, kind, label, options, value, on, wide) => out.push({ id, kind, label, options: options.map(([v, t, off]) => ({ v, t, off: !!off })), value: value ?? '', on, wide: !!wide });
  const opt = (list, key) => list.map(([k, t]) => { const f = would({ [key]: k }); return [k, f ? `${t} · ${f}` : `${t} (no such form)`, !f]; });
  if (s.t === 'n') {
    add('num', 'seg', 'How many', Q.NUM, s.num, v => ({ num: v }), true);
    add('case', 'pick', 'Case', Q.CASE.map(([k, t, m]) => [k, `${t}${m ? ` “${m}”` : ''} · ${would({ case: k })}`]), s.case, v => ({ case: v, agr: '' }));
    add('own', 'pick', 'Owner', ['', ...person.filter(k => Q.PERSON[k][1])].map(k => [k, k ? `${Q.PERSON[k][1]} · ${would({ own: k })}` : 'None']), s.own, v => ({ own: v }));
    if (s.case === 'pos') add('agr', 'pick', 'The thing owned is', opt([['', 'Not plural'], ['pl', 'Plural']], 'agr'), s.agr, v => ({ agr: v }), true);
  } else if (s.t === 'v') {
    add('form', 'pick', 'Form', opt(Q.TENSE, 'form'), s.form, v => ({ form: v, ...(Q.FINITE.includes(v) ? {} : { subj: '', obj: '', num: 'sg', case: '' }) }), true);
    if (Q.FINITE.includes(s.form)) {
      add('who', 'pick', 'Who is acting', [...[['sg', 'singular'], ['pl', 'plural'], ['du', 'a pair']].map(([k, t]) => [k, `A noun, ${t} · ${would({ subj: '', num: k })}`]), ...person.map(k => ['@' + k, `“${Q.PERSON[k][0]}” · ${would({ subj: k, num: 'sg' })}`])],
        s.subj ? '@' + s.subj : s.num || 'sg', v => v[0] === '@' ? { subj: v.slice(1), num: 'sg' } : { subj: '', num: v });
      add('obj', 'pick', 'Object ending', opt([['', 'None'], ['s', '“him, her, it”'], ['t', '“them”']], 'obj'), s.obj, v => ({ obj: v }));
    } else if (s.form === 'act' || s.form === 'pas') add('num', 'seg', 'Describes', [['sg', 'One'], ['pl', 'Plural']], s.num, v => ({ num: v }), true);
    else if (s.form === 'ger') add('case', 'pick', 'Case', opt(Q.CASE, 'case'), s.case, v => ({ case: v }), true);
  } else if (s.t === 'a') {
    add('deg', 'seg', 'Strength', Q.DEGREE, s.deg, v => ({ deg: v }), true);
    add('use', 'seg', 'Used as', [['sg', 'Singular'], ['pl', 'Plural'], ['adv', 'Adverb']], s.adv ? 'adv' : s.num, v => v === 'adv' ? { adv: '1', num: 'sg' } : { adv: '', num: v }, true);
  } else if (s.t === 'p') {
    add('per', 'pick', 'Person', Object.entries(Q.PERSON).map(([k, P]) => [k, `${P[2]} · ${P[3]}`]), s.per, v => ({ per: v, ...(Q.PERSON[v][8] ? {} : { kind: 'ind' }) }));
    add('kind', 'pick', 'Kind', opt([['ind', 'Separate word'], ['pos', 'Owner'], ['emp', 'Emphatic']], 'kind'), s.kind, v => ({ kind: v, case: '', num: 'sg' }));
    if (s.kind === 'ind') add('case', 'pick', 'Case', opt(Q.CASE.filter(x => x[0] !== 'gen' && x[0] !== 'pos'), 'case'), s.case, v => ({ case: v }), true);
    if (s.kind === 'pos') add('num', 'seg', 'The thing owned is', [['sg', 'Singular'], ['pl', 'Plural']], s.num, v => ({ num: v }), true);
  }
  return out;
}
/** What word i does in the sentence: which word it describes, or whether it's the subject or object. */
function roleList(W, i) {
  const F = W.map(facts), L = links(W), w = W[i], out = [], nouns = W.flatMap((x, j) => j !== i && ['n', 'p'].includes(F[j].t) ? [{ v: x.k, t: x.f, off: false }] : []);
  if (describes(F[i])) out.push({ id: 'of', kind: 'pick', label: 'Describes', wide: true, value: w.of || '', options: [{ v: '', t: L[i].auto ? `Automatic: ${W[L[i].to].f}` : 'Automatic' }, ...nouns, { v: '-', t: 'Nothing here' }] });
  if (canBe(F[i])) out.push({ id: 'role', kind: 'pick', label: 'Role in the sentence', wide: true, value: w.role || '', options: [{ v: '', t: 'Automatic' + (L.some(x => x.auto && x.subj === i) ? ': subject' : '') }, { v: 'subj', t: 'Subject: who or what is acting' }, { v: 'obj', t: 'Object: what is acted on' }, { v: '-', t: 'Neither' }] });
  return { controls: out.map(x => ({ ...x, options: x.options.map(o => ({ off: false, ...o })) })), note: L[i].subj != null ? `Subject: ${W[L[i].subj].f}${L[i].auto ? ' (worked out from word order; to change it, set the role on that word)' : ''}` : '' };
}
/** Everything the word panel shows for a Quenya word. */
export function panel(W, i, set) {
  const w = W[i], e = entryOf(w), s = w.spec; if (!e) return null;
  const r = Q.build(e, s, set), role = roleList(W, i);
  const alts = Q.wrote(e, s).map(x => [Q.respell(x[0]), x[2], x[1]]).filter((x, j, A) => x[0] && Q.same(x[0]) !== Q.same(r?.f || '') && A.findIndex(y => y[0] === x[0]) === j).slice(0, 5);
  return { entry: e, about: s.t === 'p' ? 'Pronoun' : `${pos(e.p)}: ${e.g || G.clean(e.v)}`, controls: controlList(W, i, set).map(({ on, ...x }) => x), roles: role.controls, roleNote: role.note,
    steps: s.a || !(r?.steps.length > 1) ? [] : r.steps.map(x => ({ f: x.f, t: x.t, rule: x.r || '' })), using: s.a ? s.a[1] : '',
    guess: r?.how === 'guess' && !s.a ? 'Quenya past tenses are irregular, and Tolkien left none for this verb. This is a guess.' : '',
    alts: alts.map(x => ({ f: x[0], src: x[1], gram: x[2], on: s.a?.[0] === x[0], a: x })) };
}
/** Apply a control from panel(): its id and the value picked. */
export function choose(W, i, set, id, value) {
  const w = W[i]; if (id === 'of' || id === 'role') { w[id] = value; return; }
  const c = controlList(W, i, set).find(x => x.id === id); if (c && c.options.some(o => o.v === value && !o.off)) change(w, c.on(value), set);
}
export function useAlt(w, a, set) { w.spec.a = a; w.ov = []; derive(w, entryOf(w), set); }
export const settle = (words, set) => words.forEach(w => { const e = w.spec && entryOf(w); if (e) derive(w, e, set); });

/** Add a Quenya word (or put it in place of `old`), keeping the choices that still make sense. */
export function take(words, e, spec, set, old) {
  const n = old || { k: newKey(), role: '', of: '' }, st = spec || Q.start(e);
  if (old?.spec && old.spec.t === st.t && !spec) { Object.assign(st, old.spec); delete st.a; }
  Object.assign(n, { spec: st, ov: [], id: e?.i || '' });
  derive(n, spec ? entryOf(n) : e, set) || (n.spec = Q.start(e), derive(n, e, set));
  if (!old) words.push(n);
  return words.indexOf(n);
}
export const unspoken = lang => ({ f: '[is]', lit: '[is]', gram: 'No verb', note: `${LANG[lang]} ${lang === 's' ? 'normally leaves' : 'can leave'} out “is.”`, label: 'tolkien', cite: [], rules: [lang + '-copula'], k: newKey(), ov: [] });
export const blank = () => ({ f: '', lit: '', gram: '', note: '', label: 'adapted', cite: [], rules: [], k: newKey(), ov: [] });
export const PRONOUN_TIP = '“I eat” is usually one word: add the verb and choose who is acting there. “My ship” is also one word: add the noun and choose the owner.';
