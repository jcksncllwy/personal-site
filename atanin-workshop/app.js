import * as G from './grammar.js?v=32acfd0a';
import { h, renderCard, toPNG, tengwar, englishTengwar, wordUrl, citation, setSources, LANG, LABEL } from './card.js?v=32acfd0a';
import * as Q from './quenya.js?v=32acfd0a';
import { review, links, facts, describes, canBe } from './agree.js?v=32acfd0a';

const $main = document.getElementById('main'), $toast = document.getElementById('toast');
const get = u => fetch(u + '?v=32acfd0a').then(r => { if (!r.ok) throw Error(`Couldn’t load ${u}`); return r.json(); });
// The key keeps the site's first name, so drafts saved before the rename still open.
const lex = {}, STORE = 'atanion-workshop';
let rules, sources, signs, timer;
const toast = t => { $toast.textContent = t; clearTimeout(timer); timer = setTimeout(() => $toast.textContent = '', 3500); };
const drafts = () => { try { return JSON.parse(localStorage[STORE] || '{}'); } catch { return {}; } };
const save = c => { const d = drafts(); d[c.id] = c; localStorage[STORE] = JSON.stringify(d); };
const newId = () => 'd' + Date.now().toString(36);
const show = (...k) => { $main.replaceChildren(...k); };
const load = async l => lex[l] ??= await get(`data/lexicon-${l}.json`);
const srcName = p => citation(p, sources);

const SPEC = { t: ['n', 'v', 'a', 'p', 'x'], num: Q.NUM.map(x => x[0]), case: Q.CASE.map(x => x[0]), own: ['', ...Object.keys(Q.PERSON)], agr: ['', 'pl'], form: Q.TENSE.map(x => x[0]), subj: ['', ...Object.keys(Q.PERSON)], obj: ['', 's', 't'], deg: ['', 'int', 'sup'], adv: ['', '1'], per: Object.keys(Q.PERSON), kind: ['ind', 'pos', 'emp'] };
const tidySpec = x => { if (!x || !SPEC.t.includes(x.t)) return null; const o = {}; for (const k in SPEC) if (SPEC[k].includes(x[k])) o[k] = x[k]; if (o.t === 'v' && !o.form || o.t === 'p' && !(o.per && o.kind)) return null; if (Array.isArray(x.a)) o.a = x.a.slice(0, 3).map(v => String(v).slice(0, 80)); return o; };
const HAND = ['f', 'lit', 'gram', 'note', 'label', 'tw', 'cite', 'rules'], newKey = () => Math.random().toString(36).slice(2, 8);
const tidySet = x => Object.fromEntries(Q.SETTINGS.flatMap(([k, , o]) => o.some(v => v[0] === x?.[k]) ? [[k, x[k]]] : []));
/** Keep only known fields, as short strings: cards can arrive from links and files. */
function tidy(c) {
  const s = (v, n = 600) => typeof v === 'string' ? v.slice(0, n) : '', a = v => Array.isArray(v) ? v : [];
  return { id: s(c.id, 60) || newId(), phrase: s(c.phrase, 300), source: s(c.source, 200), english: { spelling: s(c.english?.spelling, 300), tengwar: s(c.english?.tengwar) }, set: tidySet(c.set),
    blocks: ['q', 's'].map(l => { const b = a(c.blocks).find(x => x?.lang === l) || {}; return { lang: l, note: s(b.note), tengwar: s(b.tengwar),
      words: a(b.words).slice(0, 60).map(w => ({ f: s(w.f, 80), tw: s(w.tw, 80), lit: s(w.lit, 120), gram: s(w.gram, 160), note: s(w.note), label: s(w.label, 12), id: s(w.id, 12), p: s(w.p, 20), base: s(w.base, 80), old: s(w.old, 12), cite: a(w.cite).slice(0, 6).map(x => s(x, 40)), rules: a(w.rules).slice(0, 8).map(x => s(x, 40)), k: s(w.k, 8) || newKey(), role: ['subj', 'obj', '-'].includes(w.role) ? w.role : '', of: s(w.of, 8), ov: a(w.ov).filter(x => HAND.includes(x)), ...(tidySpec(w.spec) ? { spec: tidySpec(w.spec) } : {}) })) }; }) };
}
const pipe = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
async function pack(c) { const b = await pipe(new TextEncoder().encode(JSON.stringify(c)), new CompressionStream('deflate-raw')); let s = ''; b.forEach(x => s += String.fromCharCode(x)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function unpack(t) { const b = Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); return JSON.parse(new TextDecoder().decode(await pipe(b, new DecompressionStream('deflate-raw')))); }
const download = (blob, name) => { const u = URL.createObjectURL(blob); h('a', { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'card';
async function png(c) { try { download(await toPNG(c, rules), slug(c.phrase) + '.png'); toast('Image saved'); } catch (e) { toast('Couldn’t make the image: ' + e.message); } }

const ruleBox = (r, open) => h('details', { class: 'rule', open }, h('summary', {}, r.title), h('p', {}, r.sum),
  h('blockquote', { cite: r.src.url }, r.quote.map(q => h('p', {}, q))),
  h('p', { class: 'small' }, h('a', { href: r.src.url, target: '_blank', rel: 'noopener' }, `${r.src.name}, ${r.src.sec}`), r.src.more ? [' · ', h('a', { href: r.src.more, target: '_blank', rel: 'noopener' }, 'Eldamo reference entry')] : null));
const rulesFor = c => rules.filter(r => c.blocks.some(b => b.words.some(w => w.rules.includes(r.id))));

// ---------- library
async function home() {
  const list = await get('cards/index.json'), mine = Object.values(drafts()).reverse();
  const inp = h('input', { placeholder: 'Not all those who wander are lost', 'aria-label': 'English phrase' });
  const note = h('p', { class: 'small', role: 'status' });
  const start = e => { e.preventDefault(); const p = inp.value.trim(); if (!p) return inp.focus(); const c = tidy({ phrase: p }); save(c); location.hash = '#/edit/' + c.id; };
  inp.addEventListener('input', () => { const q = slug(inp.value), m = q.length > 5 && list.find(c => slug(c.phrase).includes(q) || q.includes(slug(c.phrase))); note.replaceChildren(...(m ? ['Already done: ', h('a', { href: '#/card/' + m.id }, m.phrase)] : [])); });
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { try { const c = tidy(JSON.parse(await file.files[0].text())); c.id = newId(); save(c); location.hash = '#/edit/' + c.id; } catch { toast('That file isn’t a card'); } } });
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Build a translation'), h('p', { class: 'muted' }, 'Go from an English phrase to Quenya and Sindarin one word at a time, with a source for every word and rule.'),
    h('form', { class: 'row', onsubmit: start }, inp, h('button', { class: 'main' }, 'Start')), note,
    mine.length ? [h('h2', {}, 'Your drafts'), h('p', { class: 'small muted' }, 'Saved in this browser only.'), h('ul', { class: 'list' }, mine.map(c => h('li', { class: 'item' }, h('a', { href: '#/edit/' + c.id }, c.phrase),
      h('button', { class: 'plain', onclick: e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really delete?'; return; } const d = drafts(); delete d[c.id]; localStorage[STORE] = JSON.stringify(d); home(); } }, 'Delete'))))] : null,
    h('h2', {}, 'Finished cards'), h('ul', { class: 'list' }, list.map(c => h('li', { class: 'item' }, h('a', { href: '#/card/' + c.id }, c.phrase)))),
    h('p', {}, h('button', { onclick: () => file.click() }, 'Open a card file'), file)));
}

// ---------- finished or shared card
async function view(c, shared) {
  const copy = () => { const d = structuredClone(c); d.id = newId(); save(d); location.hash = '#/edit/' + d.id; };
  const used = rulesFor(c);
  show(h('div', { class: 'narrow' }, shared ? h('p', { class: 'box' }, 'This draft was shared by link. It hasn’t been reviewed for the finished cards.') : null,
    h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => png(c) }, 'Save image'), h('button', { onclick: async () => { await navigator.clipboard.writeText(location.href); toast('Link copied'); } }, 'Copy link'), h('button', { onclick: copy }, 'Edit a copy')),
    h('div', { class: 'cardwrap' }, renderCard(c, rules)),
    used.length ? [h('h2', {}, 'Rules used'), h('div', { class: 'box' }, used.map(r => ruleBox(r)))] : null));
  document.title = `${c.phrase} · Atanin Workshop`;
}

// ---------- builder
const POS = { n: 'Noun', v: 'Verb', adj: 'Adjective', adv: 'Adverb', pron: 'Pronoun', prep: 'Preposition', conj: 'Conjunction', name: 'Name', suf: 'Suffix', pref: 'Prefix', interj: 'Interjection', article: 'Definite article', cardinal: 'Number', ordinal: 'Ordinal number', particle: 'Particle' };
const pos = p => POS[p] || POS[(p || '').split(' ')[0]] || 'Word';
const shortGloss = g => (g || '').replace(/\[[^\]]*\]|\([^)]*\)|[⚠️*†?]/gu, '').split(/[,;]/)[0].trim();
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f¹²³⁴⁵⁶⁷⁸⁹()]/g, '').replace(/-$/, '');
const IRREG = { man: 'men', woman: 'women', child: 'children', foot: 'feet', tooth: 'teeth', leaf: 'leaves', wolf: 'wolves', elf: 'elves', dwarf: 'dwarves', life: 'lives', knife: 'knives', people: 'peoples' };
const many = m => m.replace(/([A-Za-z]+)$/, w => IRREG[w.toLowerCase()] || (/[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/.test(w) ? w + 'es' : w + 's'));
const nounish = p => /^n\b|name/.test(p), RANK = { tolkien: 0, adapted: 1, coined: 2 };
const used = e => (e.r?.length || 0) + (e.f?.length || 0);   // well-attested words first
const KINDS = [['', 'Any'], ['n', 'Noun'], ['v', 'Verb'], ['a', 'Adjective'], ['p', 'Pronoun'], ['o', 'Other']];
const kindOf = e => /pron/.test(e.p) ? 'p' : { x: 'o' }[Q.typeOf(e.p)] || Q.typeOf(e.p);
function search(list, q, kind) {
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
function formsOf(e, lang) {
  if (lang === 's' && /article/.test(e.p)) return [{ f: 'i', name: 'the', gram: 'singular', rule: ['s-article'] }, { f: 'in', name: 'the, before a plural', gram: 'plural', rule: ['s-article'] }, { f: 'en', name: 'of the', gram: 'genitive', rule: ['s-mixed'] }];
  const n = nounish(e.p), one = !/ /.test(e.v);
  const f = !one ? [] : n ? G.sNoun(e.v, e.t) : /adj/.test(e.p) ? G.sAdj(e.v, e.t) : e.p === 'v' ? [] : G.sOther(e.v, e.t);
  return f.length ? f : [{ f: G.clean(e.v).replace(/-$/, ''), name: 'as listed', gram: '', rule: [] }];
}
const norm = s => fold(s).replace(/[-·‘’']/g, '').replace(/k/g, 'c').replace(/ð/g, 'dh');
function fill(e, x, lang) {
  const base = G.clean(e.v), wrote = (e.f || []).find(a => norm(a[0]) === norm(x.f)), same = norm(x.f) === norm(base);
  const label = e.b === 'tolkien' && !same && !wrote ? 'adapted' : e.b, m = e.p === 'name' ? base : shortGloss(e.g);
  const pre = x.key && x.key !== 'poss' ? { gen: 'of ', dat: 'to ', all: 'to ', abl: 'from ', loc: 'in ', ins: 'with ' }[x.key.replace('pl', '')] || '' : '';
  const lit = x.who ? `${x.who} ${m}` : pre + (nounish(e.p) && /plural/.test(x.gram) ? many(m) : m);
  return { f: x.f, tw: spelling(e, x.f), lit, gram: [pos(e.p), x.gram].filter(Boolean).join(', '), label, id: e.i, p: e.p, base, old: lang === 's' ? e.t || '' : '',
    note: `“${m[0]?.toUpperCase() || ''}${m.slice(1)}.”` + (same ? '' : ` From *${base}*.`) + (e.b === 'coined' ? ` Modern coinage${e.d ? ` from the root *${e.d}*` : ''}.` : e.e ? ` From Tolkien’s ${e.e} writing.` : '') + (e.o ? ` The name is ${e.o}${same ? '' : `; the ${LANG[lang]} form is added here`}.` : '') + (x.note ? ` ${x.note}` : ''),
    cite: wrote && !same ? [wrote[2]] : (e.r || []).slice(0, 2).map(r => r[0]), rules: x.rule || [] };
}
/** Rebuild a Quenya word from its dictionary entry and choices, leaving hand-edited fields alone. */
function derive(w, e, set) {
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
function entryOf(w) {
  if (w.spec?.t !== 'p') return lex.q.find(e => e.i === w.id);
  const f = Q.build({ v: 'x' }, w.spec)?.f, b = Q.PERSON[w.spec.per][3], P = v => { const m = lex.q.filter(e => /pron/.test(e.p) && Q.same(e.v) === Q.same(v) && !/^-|-$/.test(e.v)); return m.find(e => !e.e) || m[0]; };
  return (f && P(f)) || { ...(P(b) || { p: 'pron', b: 'adapted' }), v: b };
}
/** Older cards have finished text only: recover the choices, and keep any wording that differs. */
function adopt(w, set) {
  if (w.spec || !w.id) return; const e = lex.q.find(x => x.i === w.id); if (!e) return;
  const g = Q.guess(e, w.f, set); if (!g) return;
  const t = { ...w, spec: g, ov: [] }; if (!derive(t, entryOf(t) || e, set)) return;
  w.spec = g; w.ov = HAND.filter(k => JSON.stringify(t[k] ?? '') !== JSON.stringify(w[k] ?? ''));
}
function checks(b, c) {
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

async function edit(id) {
  const d = drafts()[id]; if (!d) { show(h('p', {}, 'That draft isn’t in this browser. ', h('a', { href: '#/' }, 'Back to cards'))); return; }
  const c = tidy(d); let lang = 'q', sel = -1, picking = true, entry = null, query = '', kind = '', swap = null;
  await load('q'); c.blocks[0].words.forEach(w => adopt(w, c.set));
  const left = h('div', { class: 'panel' }), wrap = h('div', { class: 'cardwrap' }), block = () => c.blocks.find(b => b.lang === lang);
  const preview = () => { save(c); wrap.replaceChildren(renderCard(c, rules)); };
  const all = () => { preview(); draw(); };
  const field = (lab, obj, key, o = {}) => { const el = h(o.area ? 'textarea' : 'input', { rows: o.area ? '2' : null, class: o.cls, placeholder: o.ph, oninput: () => { obj[key] = el.value; o.then?.(); preview(); } }); el.value = obj[key] || ''; return h('label', { class: o.wide ? 'wide' : '' }, lab, el); };

  function signEditor(label, value, set) {
    const ta = h('textarea', { class: 'tw', rows: '2', 'aria-label': label, oninput: () => { set(ta.value); preview(); } });
    const put = s => { const a = ta.selectionStart, b = ta.selectionEnd; ta.setRangeText(s, a, b, 'end'); set(ta.value); preview(); ta.focus(); };
    const fillPad = () => ta.value || (ta.value = value());
    return h('details', { ontoggle: fillPad }, h('summary', {}, label), h('p', { class: 'small muted' }, 'Changes here replace the automatic spelling.'), ta,
      h('div', { class: 'signs' }, signs.map(([cp, name, kind]) => { const ch = String.fromCodePoint(cp); return h('button', { type: 'button', title: name, 'aria-label': name, onclick: () => put(ch) }, kind === 'tehta' ? '\uE02E' + ch : ch); })),
      h('button', { type: 'button', onclick: () => { set(''); ta.value = value(); all(); } }, 'Use automatic spelling'));
  }

  function draw() {
    const b = block(), w = b.words[sel], issues = checks(b, c);
    const y = scrollY;
    left.replaceChildren(...[
      h('div', { class: 'box' }, field('English phrase', c, 'phrase', { then: () => {} }), field('Where the quote is from (optional)', c, 'source', { ph: 'Arwen, The Return of the King' }),
        signEditor('Adjust the English Tengwar', () => englishTengwar(c), v => c.english.tengwar = v)),
      h('div', { class: 'tabs' }, ['q', 's'].map(l => h('button', { 'aria-pressed': String(l === lang), onclick: async () => { await load(l); lang = l; sel = -1; picking = true; entry = null; swap = null; query = ''; draw(); } }, LANG[l]))),
      h('div', { class: 'box' }, h('h2', {}, `${LANG[lang]} words`),
        b.words.length ? h('div', { class: 'words' }, b.words.map((x, i) => h('button', { 'aria-pressed': String(i === sel && !picking), onclick: async () => { sel = i; picking = false; swap = null; entry = lex[lang].find(e => e.i === x.id) || null; draw(); } }, x.f || '…', h('small', {}, x.lit)))) : h('p', { class: 'muted' }, 'No words yet. Pick an English word below, or search.'),
        h('div', { class: 'row' }, h('button', { onclick: () => { picking = true; entry = null; swap = null; sel = b.words.length; draw(); left.querySelector('.find')?.focus(); } }, 'Add a word'),
          h('button', { onclick: () => { b.words.push({ f: '[is]', lit: '[is]', gram: 'No verb', note: `${LANG[lang]} ${lang === 's' ? 'normally leaves' : 'can leave'} out “is.”`, label: 'tolkien', cite: [], rules: [lang + '-copula'], k: newKey(), ov: [] }); all(); } }, 'Add an unspoken “is”'),
          h('button', { onclick: () => { b.words.push({ f: '', lit: '', gram: '', note: '', label: 'adapted', cite: [], rules: [], k: newKey(), ov: [] }); sel = b.words.length - 1; picking = false; entry = null; all(); } }, 'Type a word myself'))),
      issues.length ? h('div', { class: 'box' }, h('h2', {}, 'Worth checking'), h('ul', { class: 'checks' }, issues.map(x => h('li', {}, h('span', { class: 'warn' }, x.t, x.rule ? [' ', ruleLink(x.rule)] : null), x.fix ? h('button', { onclick: () => { x.fix(); all(); } }, 'Apply') : null)))) : null,
      picking ? (entry ? entryBox(entry, null) : finder()) : w ? wordBox(b, w) : null,
      lang === 'q' && b.words.some(x => x.spec) ? settingsBox(b) : null,
      b.words.length ? h('div', { class: 'box' }, field(`Note under the ${LANG[lang]} translation (optional)`, b, 'note', { area: true, ph: 'Why it’s worded this way' }), signEditor(`Adjust the ${LANG[lang]} Tengwar`, () => tengwar(b), v => b.tengwar = v)) : null].flat(9).filter(Boolean));
    scrollTo(0, y);
  }

  function finder() {
    const res = h('ul', { class: 'hits' }), count = h('p', { class: 'small muted', role: 'status' });
    const run = () => { query = inp.value; const r = search(lex[lang], query, kind); count.textContent = query.trim() ? r.length ? '' : 'No match. Try a simpler or related word.' : '';
      res.replaceChildren(...r.map(e => h('li', {}, h('button', { onclick: () => lang === 'q' ? take(e) : (entry = e, draw()) }, h('b', {}, G.clean(e.v)), h('span', { class: 'tag ' + e.b }, LABEL[e.b]), h('span', { class: 'gl' }, `${e.o ? e.o + ' ' : ''}${pos(e.p).toLowerCase()} · ${e.g || 'no gloss'}`))))); };
    const inp = h('input', { class: 'find', type: 'search', placeholder: `English or ${LANG[lang]}`, 'aria-label': 'Search the dictionary', oninput: run }); inp.value = query;
    const kinds = h('div', { class: 'tabs small', role: 'group', 'aria-label': 'Kind of word' }, KINDS.map(([k, t]) => h('button', { 'aria-pressed': String(k === kind), onclick: () => { kind = k; draw(); } }, t)));
    if (lang === 'q' && kind === 'p') return h('div', { class: 'box' }, h('h2', {}, 'Choose a pronoun'), kinds, h('p', { class: 'small muted' }, '“I eat” is usually one word: add the verb and choose who is acting there. “My ship” is also one word: add the noun and choose the owner.'),
      h('div', { class: 'forms' }, Object.entries(Q.PERSON).map(([k, P]) => h('button', { onclick: () => take(null, { t: 'p', per: k, kind: 'ind', case: '', num: 'sg' }) }, h('b', {}, P[3]), h('small', {}, P[2])))));
    const box = h('div', { class: 'box' }, h('h2', {}, swap ? `Replace ${swap.f}` : 'Find a word'), kinds, h('div', { class: 'chips' }, [...new Set(c.phrase.toLowerCase().match(/[\p{L}’']+/gu) || [])].map(t => h('button', { onclick: () => { inp.value = t; run(); } }, t))), inp, count, res);
    run(); return box;
  }

  /** Add a Quenya word (or swap one), keeping the choices that still make sense. */
  function take(e, spec) {
    const b = block(), old = swap, n = old || { k: newKey(), role: '', of: '' }, st = spec || Q.start(e);
    if (old?.spec && old.spec.t === st.t && !spec) { Object.assign(st, old.spec); delete st.a; }
    Object.assign(n, { spec: st, ov: [], id: e?.i || '' });
    derive(n, spec ? entryOf(n) : e, c.set) || (n.spec = Q.start(e), derive(n, e, c.set));
    if (!old) { b.words.push(n); sel = b.words.length - 1; } else sel = b.words.indexOf(old);
    picking = false; swap = null; entry = spec ? null : e; query = ''; all();
  }
  const ruleLink = id => { const r = rules.find(x => x.id === id); return r ? h('a', { class: 'small', href: r.src.url, target: '_blank', rel: 'noopener', title: r.quote[0] }, r.title) : null; };
  const pick = (label, opts, val, on, o = {}) => { const el = h('select', { onchange: () => on(el.value) }, opts.map(([k, t, dis]) => h('option', { value: k, disabled: !!dis }, t))); el.value = val ?? ''; return h('label', { class: o.wide ? 'wide' : '' }, label, el); };
  const seg = (label, opts, val, on) => h('div', { class: 'wide seg' }, h('span', { class: 'lab' }, label), h('div', { class: 'tabs small', role: 'group', 'aria-label': label }, opts.map(([k, t]) => h('button', { 'aria-pressed': String((val ?? '') === k), onclick: () => on(k) }, t))));

  /** The form controls for a Quenya word. Each option shows the form it would give. */
  function formBox(b, w) {
    const e = entryOf(w), s = w.spec; if (!e) return null;
    const set = ch => { Object.assign(s, ch); delete s.a; w.ov = []; if (!derive(w, entryOf(w), c.set)) { Object.assign(s, { form: 'aor', subj: '', obj: '', num: 'sg', kind: 'ind' }); derive(w, entryOf(w), c.set); } all(); };
    const would = ch => { const x = { ...s, ...ch }; delete x.a; return Q.build(e, x, c.set)?.f; };
    const opt = (list, key) => list.map(([k, t]) => { const f = would({ [key]: k }); return [k, f ? `${t} · ${f}` : `${t} (no such form)`, !f]; });
    const people = i => ['', ...Object.keys(Q.PERSON).filter(k => Q.PERSON[k][i])], L = links(b.words), i = b.words.indexOf(w);
    const ctl = [];
    if (s.t === 'n') {
      ctl.push(seg('How many', Q.NUM, s.num, v => set({ num: v })), pick('Case', Q.CASE.map(([k, t, m]) => { const f = would({ case: k }); return [k, `${t}${m ? ` “${m}”` : ''} · ${f}`]; }), s.case, v => set({ case: v, agr: '' })),
        pick('Owner', people(1).map(k => [k, k ? `${Q.PERSON[k][1]} · ${would({ own: k })}` : 'None']), s.own, v => set({ own: v })));
      if (s.case === 'pos') ctl.push(pick('The thing owned is', opt([['', 'Not plural'], ['pl', 'Plural']], 'agr'), s.agr, v => set({ agr: v }), { wide: true }));
    } else if (s.t === 'v') {
      ctl.push(pick('Form', opt(Q.TENSE, 'form'), s.form, v => set({ form: v, ...(Q.FINITE.includes(v) ? {} : { subj: '', obj: '', num: 'sg', case: '' }) }), { wide: true }));
      if (Q.FINITE.includes(s.form)) {
        ctl.push(pick('Who is acting', [['sg', `A noun, singular · ${would({ subj: '', num: 'sg' })}`], ['pl', `A noun, plural · ${would({ subj: '', num: 'pl' })}`], ['du', `A noun, a pair · ${would({ subj: '', num: 'du' })}`], ...Object.keys(Q.PERSON).map(k => ['@' + k, `“${Q.PERSON[k][0]}” · ${would({ subj: k, num: 'sg' })}`])], s.subj ? '@' + s.subj : s.num || 'sg', v => set(v[0] === '@' ? { subj: v.slice(1), num: 'sg' } : { subj: '', num: v })),
          pick('Object ending', opt([['', 'None'], ['s', '“him, her, it”'], ['t', '“them”']], 'obj'), s.obj, v => set({ obj: v })));
      } else if (s.form === 'act' || s.form === 'pas') ctl.push(seg('Describes', [['sg', 'One'], ['pl', 'Plural']], s.num, v => set({ num: v })));
      else if (s.form === 'ger') ctl.push(pick('Case', opt(Q.CASE, 'case'), s.case, v => set({ case: v }), { wide: true }));
    } else if (s.t === 'a') {
      ctl.push(seg('Strength', Q.DEGREE, s.deg, v => set({ deg: v })), seg('Used as', [['sg', 'Singular'], ['pl', 'Plural'], ['adv', 'Adverb']], s.adv ? 'adv' : s.num, v => set(v === 'adv' ? { adv: '1', num: 'sg' } : { adv: '', num: v })));
    } else if (s.t === 'p') {
      ctl.push(pick('Person', Object.entries(Q.PERSON).map(([k, P]) => [k, `${P[2]} · ${P[3]}`]), s.per, v => set({ per: v, ...(Q.PERSON[v][8] ? {} : { kind: 'ind' }) })), pick('Kind', opt([['ind', 'Separate word'], ['pos', 'Owner'], ['emp', 'Emphatic']], 'kind'), s.kind, v => set({ kind: v, case: '', num: 'sg' })));
      if (s.kind === 'ind') ctl.push(pick('Case', opt(Q.CASE.filter(x => x[0] !== 'gen' && x[0] !== 'pos'), 'case'), s.case, v => set({ case: v }), { wide: true }));
      if (s.kind === 'pos') ctl.push(seg('The thing owned is', [['sg', 'Singular'], ['pl', 'Plural']], s.num, v => set({ num: v })));
    }
    const F = b.words.map(facts), f = F[i], role = [], name = j => b.words[j].f;
    if (describes(f)) role.push(pick('Describes', [['', L[i].auto ? `Automatic: ${name(L[i].to)}` : 'Automatic'], ...b.words.map((x, j) => [x.k, x.f, j]).filter(x => x[2] !== i && ['n', 'p'].includes(F[x[2]].t)).map(x => [x[0], x[1]]), ['-', 'Nothing here']], w.of, v => { w.of = v; all(); }, { wide: true }));
    if (canBe(f)) role.push(pick('Role in the sentence', [['', 'Automatic' + (L.some(x => x.auto && x.subj === i) ? ': subject' : '')], ['subj', 'Subject: who or what is acting'], ['obj', 'Object: what is acted on'], ['-', 'Neither']], w.role, v => { w.role = v; all(); }, { wide: true }));
    if (L[i].subj != null) role.push(h('p', { class: 'wide small' }, `Subject: ${name(L[i].subj)}${L[i].auto ? ' (worked out from word order; to change it, set the role on that word)' : ''}`));
    const r = Q.build(e, s, c.set), alts = Q.wrote(e, s).map(x => [Q.respell(x[0]), x[2], x[1]]).filter((x, j, A) => x[0] && Q.same(x[0]) !== Q.same(r?.f || '') && A.findIndex(y => y[0] === x[0]) === j).slice(0, 5);
    return h('div', { class: 'box' }, h('div', { class: 'row' }, h('h2', { class: 'big', style: 'flex:1' }, w.f), h('span', { class: 'tag ' + w.label }, LABEL[w.label])),
      h('p', { class: 'muted' }, s.t === 'p' ? 'Pronoun' : `${pos(e.p)}: ${e.g || G.clean(e.v)}`),
      ctl.length ? h('div', { class: 'grid2' }, ctl) : h('p', { class: 'small muted' }, 'This kind of word doesn’t change its form.'),
      s.a ? h('p', { class: 'small' }, `Using a form Tolkien wrote (${srcName(s.a[1])}). Choosing anything above goes back to the built form.`)
        : r?.steps.length > 1 ? h('div', {}, h('h3', {}, 'How it’s built'), h('ol', { class: 'steps' }, r.steps.map(x => h('li', {}, h('b', {}, x.f), h('span', {}, x.t, x.r ? [' ', ruleLink(x.r)] : null))))) : null,
      r?.how === 'guess' && !s.a ? h('p', { class: 'small warnline' }, 'Quenya past tenses are irregular, and Tolkien left none for this verb. This is a guess.') : null,
      alts.length ? h('div', { class: 'forms' }, h('h3', {}, 'Tolkien also wrote'), alts.map(x => h('button', { 'aria-pressed': String(s.a?.[0] === x[0]), onclick: () => { s.a = x; w.ov = []; derive(w, e, c.set); all(); } }, h('b', {}, x[0]), h('small', {}, srcName(x[1]))))) : null,
      role.length ? h('div', { class: 'grid2' }, role) : null,
      h('div', { class: 'row' }, h('button', { onclick: () => { swap = w; picking = true; entry = null; kind = kindOf(e); draw(); left.querySelector('.find')?.focus(); } }, 'Choose a different word')));
  }
  function settingsBox(b) {
    const on = (k, v) => { c.set[k] = v; b.words.forEach(w => { const e = w.spec && entryOf(w); if (e) derive(w, e, c.set); }); all(); };
    return h('details', { class: 'box', open: settingsOpen, ontoggle: ev => settingsOpen = ev.currentTarget.open }, h('summary', {}, 'Where experts differ'), h('p', { class: 'small muted' }, 'These apply to the whole translation and are saved with the card.'),
      Q.SETTINGS.map(([k, t, o, r]) => h('div', {}, pick(t, o, c.set[k] ?? o[0][0], v => on(k, v)), h('p', { class: 'small' }, ruleLink(r)))));
  }
  let settingsOpen = false, handOpen = false;

  function entryBox(e, w) {
    const use = x => { const n = fill(e, x, lang), b = block(); if (w) Object.assign(w, n); else { b.words.push(n); sel = b.words.length - 1; picking = false; } entry = e; all(); };
    const made = formsOf(e, lang), known = new Set(made.map(x => norm(x.f)));
    const wrote = (e.f || []).filter(f => !/^(stem|suffix|prefix|\?)/.test(f[1]));
    const fbtn = (x, right) => h('button', { 'aria-pressed': String(!!w && w.f === x.f), onclick: () => use(x) }, h('b', {}, x.f), h('small', {}, right));
    return h('div', { class: 'box' }, h('div', { class: 'row' }, h('h2', { style: 'flex:1' }, G.clean(e.v)), h('span', { class: 'tag ' + e.b }, LABEL[e.b])),
      h('p', {}, `${pos(e.p)}: ${e.g}`), e.c ? h('p', { class: 'small muted' }, `Coined by ${e.c}.`) : null,
      h('p', { class: 'small' }, h('a', { href: wordUrl(e.i), target: '_blank', rel: 'noopener' }, 'Full Eldamo entry')),
      e.r ? h('details', {}, h('summary', {}, 'Where Tolkien uses it'), h('ul', {}, e.r.map(r => h('li', { class: 'small' }, h('i', {}, r[1]), r[2] ? ` “${r[2]}”` : '', ` (${srcName(r[0])})`)))) : null,
      wrote.length ? h('div', { class: 'forms' }, h('h3', {}, 'Forms Tolkien wrote'), wrote.slice(0, 14).map(f => { const m = made.find(x => norm(x.f) === norm(f[0])); return fbtn({ f: f[0].replace(/^-/, ''), gram: f[1], rule: m?.rule || [], key: m?.key }, `${f[1]} · ${f[2].replace('/', ' ')}`); })) : null,
      h('div', { class: 'forms' }, h('h3', {}, made.length > 1 ? 'Forms built by rule' : 'Form'), made.map(x => fbtn(x, x.who ? `“${x.who}”` : x.name || x.gram))),
      e.p === 'v' && lang === 's' ? h('p', { class: 'small muted' }, 'Sindarin verb endings aren’t automated. Pick a form Tolkien wrote, or edit the word after adding it.') : null,
      w ? null : h('button', { onclick: () => { entry = null; draw(); } }, 'Back to search'));
  }

  function wordBox(b, w) {
    const i = b.words.indexOf(w), move = d => { b.words.splice(i, 1); b.words.splice(i + d, 0, w); sel = i + d; all(); };
    const lab = h('select', { onchange: () => { w.label = lab.value; preview(); } }, Object.entries(LABEL).map(([k, v]) => h('option', { value: k }, v))); lab.value = w.label;
    const add = h('select', { onchange: () => { if (add.value) { manual('rules'); w.rules = [...new Set([...w.rules, add.value])]; all(); } } }, h('option', { value: '' }, 'Add a rule…'), rules.filter(r => r.lang === lang && !w.rules.includes(r.id)).map(r => h('option', { value: r.id }, r.title)));
    const cites = { v: w.cite.join(', ') };
    const manual = x => { if (!w.ov.includes(x)) w.ov.push(x); }, hand = (lab, key, o = {}) => field(lab, w, key, { ...o, then: () => manual(key) });
    const moves = h('div', { class: 'row' }, h('button', { disabled: i === 0, onclick: () => move(-1) }, 'Move left'), h('button', { disabled: i === b.words.length - 1, onclick: () => move(1) }, 'Move right'), h('button', { onclick: () => { b.words.splice(i, 1); sel = -1; picking = true; entry = null; all(); } }, 'Remove'));
    lab.addEventListener('change', () => { manual('label'); preview(); });
    const fields = h('div', { class: 'grid2' }, hand('Word', 'f'), hand('Word for word', 'lit'), hand('Grammar', 'gram', { wide: true }), hand('Explanation (*stars* make italics)', 'note', { area: true, wide: true }),
      h('label', {}, 'Label', lab), hand('Tengwar spelling, if different', 'tw', { ph: 'e.g. þ for an old s' }),
      field('Sources (book/page, separated by commas)', cites, 'v', { wide: true, then: () => { w.cite = cites.v.split(',').map(x => x.trim()).filter(Boolean); manual('cite'); preview(); } }));
    const why = [w.rules.length ? w.rules.map(id => { const r = rules.find(x => x.id === id); return r ? h('div', {}, ruleBox(r, !w.spec), h('button', { class: 'plain', onclick: () => { manual('rules'); w.rules = w.rules.filter(x => x !== id); all(); } }, 'Remove this rule')) : null; }) : h('p', { class: 'muted' }, 'None: this is the plain dictionary form.'), add];
    const NAMES = { f: 'word', lit: 'word for word', gram: 'grammar', note: 'explanation', label: 'label', tw: 'Tengwar spelling', cite: 'sources', rules: 'rules' };
    if (lang === 'q' && w.spec) return [formBox(b, w), h('div', { class: 'box' }, moves,
      w.ov.length ? h('p', { class: 'small' }, `Edited by hand: ${w.ov.map(x => NAMES[x]).join(', ')}. `, h('button', { class: 'plain', onclick: () => { w.ov = []; derive(w, entryOf(w), c.set); all(); } }, 'Go back to automatic')) : null,
      h('details', { open: handOpen, ontoggle: ev => handOpen = ev.currentTarget.open }, h('summary', {}, 'Edit the wording by hand'), h('p', { class: 'small muted' }, 'Changing a choice above replaces these edits.'), fields)),
      h('details', { class: 'box' }, h('summary', {}, `Rules behind this word (${w.rules.length})`), why), entryOf(w)?.i ? about1(entryOf(w)) : null];
    return [h('div', { class: 'box' }, h('h2', {}, 'Edit ' + (w.f || 'word')), moves, fields), h('div', { class: 'box' }, h('h2', {}, 'Rules behind this word'), why), entry && lang === 's' ? entryBox(entry, w) : null];
  }
  const about1 = e => h('details', { class: 'box' }, h('summary', {}, `${G.clean(e.v)} in the dictionary`), h('p', {}, e.g), e.c ? h('p', { class: 'small muted' }, `Coined by ${e.c}.`) : null, h('p', { class: 'small' }, h('a', { href: wordUrl(e.i), target: '_blank', rel: 'noopener' }, 'Full Eldamo entry')),
    e.r ? h('ul', {}, e.r.map(r => h('li', { class: 'small' }, h('i', {}, r[1]), r[2] ? ` “${r[2]}”` : '', ` (${srcName(r[0])})`))) : null,
    e.f ? [h('h3', {}, 'All forms Tolkien wrote'), h('p', { class: 'small' }, e.f.filter(f => !/^(stem|suffix|prefix|\?)/.test(f[1])).map(f => `${f[0]} (${f[1]})`).join(', '))] : null);

  const bar = h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => png(c) }, 'Save image'),
    h('button', { onclick: async () => { const u = `${location.origin}${location.pathname}#/share/${await pack(c)}`; await navigator.clipboard.writeText(u); toast('Link copied. Anyone with it can see this draft.'); } }, 'Copy share link'),
    h('button', { onclick: () => { const o = structuredClone(c); o.id = slug(c.phrase); download(new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' }), o.id + '.json'); } }, 'Save card file'));
  show(h('div', { class: 'build' }, left, h('div', { class: 'preview' }, bar, wrap)));
  all(); document.title = `${c.phrase} · Atanin Workshop`;
}

function rulesPage() {
  show(h('div', { class: 'narrow' }, h('h1', {}, 'Rules'), h('p', { class: 'muted' }, 'Every rule the builder uses, quoted from its source.'),
    ['q', 's'].map(l => [h('h2', {}, LANG[l]), h('div', { class: 'box' }, rules.filter(r => r.lang === l).map(r => ruleBox(r)))])));
}
function about() {
  const a = (u, t) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
  show(h('div', { class: 'narrow' }, h('h1', {}, 'About'),
    h('p', {}, 'The workshop helps a person build a translation. It suggests words and forms and shows where each comes from, but it doesn’t translate for you, and it can be wrong. Have someone who knows the language check anything permanent.'),
    h('p', {}, 'Vocabulary, grammar and rule quotations: ', a('https://eldamo.org/', 'Eldamo'), ' and ', a('/readable-eldamo/', 'Eldamo Introductory Quenya'), ' by Paul Strack, ', a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'), '. The word lists are a shortened version of his data, and page numbers follow the editions he cites (for The Lord of the Rings, the 50th anniversary one-volume edition).'),
    h('p', {}, 'Tengwar: our own transcriber, written from Tolkien’s usage. Quenya follows Appendix E and his Namárië (', h('i', {}, 'The Road Goes Ever On'), '); Sindarin follows the King’s Letter (', h('i', {}, 'Sauron Defeated'), ', p. 131); English follows the title page of ', h('i', {}, 'The Lord of the Rings'), ' and his letters. It reproduces the first two word for word. Tolkien varied his own spelling, so other versions can be right too, and English words with unusual spelling need a check. Our guides to his manuscripts were ', a('https://at.boktypografen.se/tengwar.htm', 'Amanyë Tenceli'), ' and ', a('https://glaemscrafu.jrrvf.com/english/index.html', 'Glǽmscrafu'), '.'),
    h('p', {}, 'Fonts: Tengwar Keys, modified from Alcarin Tengwar by Toshi Omagari, and Gentium Book by SIL, both under the Open Font License.'),
    h('p', {}, 'The workshop is open source under the ', a('https://www.gnu.org/licenses/agpl-3.0.html', 'AGPL 3.0'), '. ', a('https://github.com/jcksncllwy/personal-site/tree/main/atanin-workshop', 'Get the code'), '.')));
}

async function route() {
  document.title = 'Atanin Workshop';
  const [, page, ...rest] = location.hash.split('/'), arg = rest.join('/');
  try {
    if (!rules) [rules, sources, signs] = await Promise.all([get('data/rules.json'), get('data/sources.json'), get('data/signs.json')]), setSources(sources);
    if (page === 'edit') await edit(arg);
    else if (page === 'card' && /^[a-z0-9-]+$/.test(arg)) await view(tidy(await get(`cards/${arg}.json`)));
    else if (page === 'share') await view(tidy(await unpack(arg)), true);
    else if (page === 'rules') rulesPage(); else if (page === 'about') about(); else await home();
  } catch (e) { console.error(e); show(h('p', {}, 'Something went wrong: ' + e.message + ' ', h('a', { href: '#/' }, 'Back to cards'))); }
  if (page !== 'edit') scrollTo(0, 0);
}
addEventListener('hashchange', route); route();
