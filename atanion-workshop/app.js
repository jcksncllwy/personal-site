import * as G from './grammar.js?v=fa6fbf03';
import { h, renderCard, toPNG, tengwar, englishTengwar, wordUrl, citation, setSources, LANG, LABEL } from './card.js?v=fa6fbf03';
import { elvish } from './transcribe.js?v=fa6fbf03';

const $main = document.getElementById('main'), $toast = document.getElementById('toast');
const get = u => fetch(u + '?v=fa6fbf03').then(r => { if (!r.ok) throw Error(`Couldn’t load ${u}`); return r.json(); });
const lex = {}, STORE = 'atanion-workshop';
let rules, sources, signs, timer;
const toast = t => { $toast.textContent = t; clearTimeout(timer); timer = setTimeout(() => $toast.textContent = '', 3500); };
const drafts = () => { try { return JSON.parse(localStorage[STORE] || '{}'); } catch { return {}; } };
const save = c => { const d = drafts(); d[c.id] = c; localStorage[STORE] = JSON.stringify(d); };
const newId = () => 'd' + Date.now().toString(36);
const show = (...k) => { $main.replaceChildren(...k); };
const load = async l => lex[l] ??= await get(`data/lexicon-${l}.json`);
const srcName = p => citation(p, sources);

/** Keep only known fields, as short strings: cards can arrive from links and files. */
function tidy(c) {
  const s = (v, n = 600) => typeof v === 'string' ? v.slice(0, n) : '', a = v => Array.isArray(v) ? v : [];
  return { id: s(c.id, 60) || newId(), phrase: s(c.phrase, 300), source: s(c.source, 200), english: { spelling: s(c.english?.spelling, 300), tengwar: s(c.english?.tengwar) },
    blocks: ['q', 's'].map(l => { const b = a(c.blocks).find(x => x?.lang === l) || {}; return { lang: l, note: s(b.note), tengwar: s(b.tengwar),
      words: a(b.words).slice(0, 60).map(w => ({ f: s(w.f, 80), tw: s(w.tw, 80), lit: s(w.lit, 120), gram: s(w.gram, 160), note: s(w.note), label: s(w.label, 12), id: s(w.id, 12), p: s(w.p, 20), base: s(w.base, 80), old: s(w.old, 12), cite: a(w.cite).slice(0, 6).map(x => s(x, 40)), rules: a(w.rules).slice(0, 8).map(x => s(x, 40)) })) }; }) };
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
  document.title = `${c.phrase} · Atanion Workshop`;
}

// ---------- builder
const POS = { n: 'Noun', v: 'Verb', adj: 'Adjective', adv: 'Adverb', pron: 'Pronoun', prep: 'Preposition', conj: 'Conjunction', name: 'Name', suf: 'Suffix', pref: 'Prefix', interj: 'Interjection', article: 'Definite article', cardinal: 'Number', ordinal: 'Ordinal number', particle: 'Particle' };
const pos = p => POS[p] || POS[(p || '').split(' ')[0]] || 'Word';
const shortGloss = g => (g || '').replace(/\[[^\]]*\]|\([^)]*\)|[⚠️*†?]/gu, '').split(/[,;]/)[0].trim();
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f¹²³⁴⁵⁶⁷⁸⁹()]/g, '').replace(/-$/, '');
const IRREG = { man: 'men', woman: 'women', child: 'children', foot: 'feet', tooth: 'teeth', leaf: 'leaves', wolf: 'wolves', elf: 'elves', dwarf: 'dwarves', life: 'lives', knife: 'knives', people: 'peoples' };
const many = m => m.replace(/([A-Za-z]+)$/, w => IRREG[w.toLowerCase()] || (/[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/.test(w) ? w + 'es' : w + 's'));
const nounish = p => /^n\b|name/.test(p), RANK = { tolkien: 0, adapted: 1, coined: 2 };
function search(list, q) {
  q = fold(q.trim()).replace(/^to /, ''); if (!q) return [];
  const out = [], re = new RegExp(`(^|[^a-z])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`);
  for (const e of list) {
    const v = e._v ??= fold(e.v), g = e._g ??= fold(e.g).replace(/[*†⚠️]/gu, '');
    const senses = e._s ??= g.split(/[,;]/).map(x => x.replace(/\[[^\]]*\]/g, '').trim().replace(/^to /, ''));
    const i = senses.indexOf(q);
    const s = v === q ? 0 : i === 0 ? 1 : i > 0 ? 2 : re.test(g) ? 4 : v.startsWith(q) ? 5 : q.length > 3 && g.includes(q) ? 7 : 9;
    if (s < 9) out.push([s + RANK[e.b] * .8 + (e.p === 'name' && s ? 1.5 : 0) + (e.e ? .3 : 0) + (e.o ? .2 : 0), e]);
  }
  return out.sort((a, b) => a[0] - b[0] || a[1].v.length - b[1].v.length).slice(0, 40).map(x => x[1]);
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
  const f = !one ? [] : lang === 'q' ? (n ? [...G.qNoun(e.v, e.s), ...G.qPossessed(e.v, e.s)] : e.p === 'v' ? G.qVerb(e.v) : /adj/.test(e.p) ? G.qAdj(e.v) : [])
    : n ? G.sNoun(e.v, e.t) : /adj/.test(e.p) ? G.sAdj(e.v, e.t) : e.p === 'v' ? [] : G.sOther(e.v, e.t);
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
function checks(b) {
  const out = [], W = b.words;
  W.forEach((w, i) => {
    const prev = W[i - 1], next = W[i + 1], warn = (t, fix) => out.push({ t, fix });
    if (b.lang === 's' && prev && w.base && w.p !== 'v') {
      const tr = G.TRIGGERS[prev.f.toLowerCase().replace(/[-·]/g, '')], many1 = prev.f.toLowerCase() === 'in' && !/plural/.test(w.gram), plural = many1 || /plural/.test(w.gram);
      const adj = !tr && (/adj/.test(w.p) || /^([lmnt]|c|d)[íî]n$/.test(w.base)) && nounish(prev.p || '');
      if ((tr && prev.f !== 'a') || adj) {
        const kind = tr ? tr[0] : 'soft', src = plural ? G.sPlural(w.base) : w.base, want = G.mutate(src, kind, w.old);
        if (norm(want) !== norm(w.f)) warn(many1 ? `“in” goes with a plural: ${w.base} becomes ${want}.` : `After “${prev.f}”, ${src} usually becomes ${want}.`, () => { w.f = want; if (many1) { w.gram = w.gram.replace('singular', 'plural'); w.rules = ['s-plural', ...w.rules]; w.lit = many(w.lit); } w.rules = [...new Set([...w.rules.filter(r => !/^s-(soft|nasal|stop|mixed)$/.test(r)), 's-' + kind, ...(tr ? [] : ['s-where'])])]; w.gram = w.gram.replace(/, \w+ mutation/, '') + `, ${kind} mutation`; if (w.label === 'tolkien') w.label = 'adapted'; });
      }
      if (prev.f.toLowerCase() === 'i' && plural) warn('The plural article is “in”. It shows as “i” only where nasal mutation has removed the n.');
    }
    if (b.lang === 'q' && next && /adj/.test(w.p || '') && nounish(next.p || '') && /plural/.test(next.gram) && !/plural/.test(w.gram)) {
      const p = G.qAdj(w.base || w.f)[1]; if (p) warn(`${w.f} describes a plural noun, so it becomes ${p.f}.`, () => { w.f = p.f; w.gram = 'Adjective, plural'; w.rules = ['q-adjective']; });
    }
    if (!w.id && !/^\[/.test(w.f) && !w.rules.length) warn(`“${w.f || '(empty)'}” isn’t linked to a dictionary word.`);
  });
  return out;
}

async function edit(id) {
  const d = drafts()[id]; if (!d) { show(h('p', {}, 'That draft isn’t in this browser. ', h('a', { href: '#/' }, 'Back to cards'))); return; }
  const c = tidy(d); let lang = 'q', sel = -1, picking = true, entry = null, query = '';
  await load('q');
  const left = h('div', { class: 'panel' }), wrap = h('div', { class: 'cardwrap' }), block = () => c.blocks.find(b => b.lang === lang);
  const preview = () => { save(c); wrap.replaceChildren(renderCard(c, rules)); };
  const all = () => { preview(); draw(); };
  const field = (lab, obj, key, o = {}) => { const el = h(o.area ? 'textarea' : 'input', { rows: o.area ? '2' : null, class: o.cls, placeholder: o.ph, oninput: () => { obj[key] = el.value; preview(); o.then?.(); } }); el.value = obj[key] || ''; return h('label', { class: o.wide ? 'wide' : '' }, lab, el); };

  function signEditor(label, value, set) {
    const ta = h('textarea', { class: 'tw', rows: '2', 'aria-label': label, oninput: () => { set(ta.value); preview(); } });
    const put = s => { const a = ta.selectionStart, b = ta.selectionEnd; ta.setRangeText(s, a, b, 'end'); set(ta.value); preview(); ta.focus(); };
    const fillPad = () => ta.value || (ta.value = value());
    return h('details', { ontoggle: fillPad }, h('summary', {}, label), h('p', { class: 'small muted' }, 'Changes here replace the automatic spelling.'), ta,
      h('div', { class: 'signs' }, signs.map(([cp, name, kind]) => { const ch = String.fromCodePoint(cp); return h('button', { type: 'button', title: name, 'aria-label': name, onclick: () => put(ch) }, kind === 'tehta' ? '\uE02E' + ch : ch); })),
      h('button', { type: 'button', onclick: () => { set(''); ta.value = value(); all(); } }, 'Use automatic spelling'));
  }

  function draw() {
    const b = block(), w = b.words[sel], issues = checks(b);
    const y = scrollY;
    left.replaceChildren(...[
      h('div', { class: 'box' }, field('English phrase', c, 'phrase', { then: () => {} }), field('Where the quote is from (optional)', c, 'source', { ph: 'Arwen, The Return of the King' }),
        signEditor('Adjust the English Tengwar', () => englishTengwar(c), v => c.english.tengwar = v)),
      h('div', { class: 'tabs' }, ['q', 's'].map(l => h('button', { 'aria-pressed': String(l === lang), onclick: async () => { lang = l; sel = -1; picking = true; entry = null; query = ''; await load(l); draw(); } }, LANG[l]))),
      h('div', { class: 'box' }, h('h2', {}, `${LANG[lang]} words`),
        b.words.length ? h('div', { class: 'words' }, b.words.map((x, i) => h('button', { 'aria-pressed': String(i === sel && !picking), onclick: async () => { sel = i; picking = false; entry = lex[lang].find(e => e.i === x.id) || null; draw(); } }, x.f || '…', h('small', {}, x.lit)))) : h('p', { class: 'muted' }, 'No words yet. Pick an English word below, or search.'),
        h('div', { class: 'row' }, h('button', { onclick: () => { picking = true; entry = null; sel = b.words.length; draw(); left.querySelector('.find')?.focus(); } }, 'Add a word'),
          h('button', { onclick: () => { b.words.push({ f: '[is]', lit: '[is]', gram: 'No verb', note: `${LANG[lang]} ${lang === 's' ? 'normally leaves' : 'can leave'} out “is.”`, label: 'tolkien', cite: [], rules: [lang + '-copula'] }); all(); } }, 'Add an unspoken “is”'),
          h('button', { onclick: () => { b.words.push({ f: '', lit: '', gram: '', note: '', label: 'adapted', cite: [], rules: [] }); sel = b.words.length - 1; picking = false; entry = null; all(); } }, 'Type a word myself'))),
      issues.length ? h('div', { class: 'box' }, h('h2', {}, 'Worth checking'), h('ul', { class: 'checks' }, issues.map(x => h('li', {}, h('span', { class: 'warn' }, x.t), x.fix ? h('button', { onclick: () => { x.fix(); all(); } }, 'Apply') : null)))) : null,
      picking ? (entry ? entryBox(entry, null) : finder()) : w ? wordBox(b, w) : null,
      b.words.length ? h('div', { class: 'box' }, field(`Note under the ${LANG[lang]} translation (optional)`, b, 'note', { area: true, ph: 'Why it’s worded this way' }), signEditor(`Adjust the ${LANG[lang]} Tengwar`, () => tengwar(b), v => b.tengwar = v)) : null].flat(9).filter(Boolean));
    scrollTo(0, y);
  }

  function finder() {
    const res = h('ul', { class: 'hits' }), count = h('p', { class: 'small muted', role: 'status' });
    const run = () => { query = inp.value; const r = search(lex[lang], query); count.textContent = query.trim() ? r.length ? '' : 'No match. Try a simpler or related word.' : '';
      res.replaceChildren(...r.map(e => h('li', {}, h('button', { onclick: () => { entry = e; draw(); } }, h('b', {}, G.clean(e.v)), h('span', { class: 'tag ' + e.b }, LABEL[e.b]), h('span', { class: 'gl' }, `${e.o ? e.o + ' ' : ''}${pos(e.p).toLowerCase()} · ${e.g || 'no gloss'}`))))); };
    const inp = h('input', { class: 'find', type: 'search', placeholder: `English or ${LANG[lang]}`, 'aria-label': 'Search the dictionary', oninput: run }); inp.value = query;
    const box = h('div', { class: 'box' }, h('h2', {}, 'Find a word'), h('div', { class: 'chips' }, [...new Set(c.phrase.toLowerCase().match(/[\p{L}’']+/gu) || [])].map(t => h('button', { onclick: () => { inp.value = t; run(); } }, t))), inp, count, res);
    run(); return box;
  }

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
      h('div', { class: 'forms' }, h('h3', {}, made.length > 1 ? 'Forms built by rule' : 'Form'), made.map(x => fbtn(x, x.who ? `“${x.who}”` : [x.name || x.gram, G.CASE_GLOSS[(x.key || '').replace('pl', '')]].filter(Boolean).join(' · ')))),
      e.p === 'v' && lang === 's' ? h('p', { class: 'small muted' }, 'Sindarin verb endings aren’t automated. Pick a form Tolkien wrote, or edit the word after adding it.') : null,
      w ? null : h('button', { onclick: () => { entry = null; draw(); } }, 'Back to search'));
  }

  function wordBox(b, w) {
    const i = b.words.indexOf(w), move = d => { b.words.splice(i, 1); b.words.splice(i + d, 0, w); sel = i + d; all(); };
    const lab = h('select', { onchange: () => { w.label = lab.value; preview(); } }, Object.entries(LABEL).map(([k, v]) => h('option', { value: k }, v))); lab.value = w.label;
    const add = h('select', { onchange: () => { if (add.value) { w.rules = [...new Set([...w.rules, add.value])]; all(); } } }, h('option', { value: '' }, 'Add a rule…'), rules.filter(r => r.lang === lang && !w.rules.includes(r.id)).map(r => h('option', { value: r.id }, r.title)));
    const cites = { v: w.cite.join(', ') };
    return [h('div', { class: 'box' }, h('div', { class: 'row' }, h('h2', { style: 'flex:1' }, 'Edit ' + (w.f || 'word')), h('button', { disabled: i === 0, onclick: () => move(-1) }, 'Move left'), h('button', { disabled: i === b.words.length - 1, onclick: () => move(1) }, 'Move right'), h('button', { onclick: () => { b.words.splice(i, 1); sel = -1; picking = true; entry = null; all(); } }, 'Remove')),
      h('div', { class: 'grid2' }, field('Word', w, 'f'), field('Word for word', w, 'lit'), field('Grammar', w, 'gram', { wide: true }), field('Explanation (*stars* make italics)', w, 'note', { area: true, wide: true }),
        h('label', {}, 'Label', lab), field('Tengwar spelling, if different', w, 'tw', { ph: 'e.g. þ for an old s' }),
        (() => { const f = field('Sources (book/page, separated by commas)', cites, 'v', { wide: true, then: () => { w.cite = cites.v.split(',').map(x => x.trim()).filter(Boolean); preview(); } }); return f; })())),
      h('div', { class: 'box' }, h('h2', {}, 'Rules behind this word'), w.rules.length ? w.rules.map(id => { const r = rules.find(x => x.id === id); return r ? h('div', {}, ruleBox(r, true), h('button', { class: 'plain', onclick: () => { w.rules = w.rules.filter(x => x !== id); all(); } }, 'Remove this rule')) : null; }) : h('p', { class: 'muted' }, 'None: this is the plain dictionary form.'), add),
      entry ? entryBox(entry, w) : null];
  }

  const bar = h('div', { class: 'row' }, h('button', { class: 'main', onclick: () => png(c) }, 'Save image'),
    h('button', { onclick: async () => { const u = `${location.origin}${location.pathname}#/share/${await pack(c)}`; await navigator.clipboard.writeText(u); toast('Link copied. Anyone with it can see this draft.'); } }, 'Copy share link'),
    h('button', { onclick: () => { const o = structuredClone(c); o.id = slug(c.phrase); download(new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' }), o.id + '.json'); } }, 'Save card file'));
  show(h('div', { class: 'build' }, left, h('div', { class: 'preview' }, bar, wrap)));
  all(); document.title = `${c.phrase} · Atanion Workshop`;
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
    h('p', {}, 'Elvish transcription: ', a('https://github.com/BenTalagan/glaemscribe', 'Glǽmscribe'), ' by Benjamin Babut, AGPL. The English transcription is a simple spelling-based one, so check unusual words.'),
    h('p', {}, 'Fonts: Tengwar Keys, modified from Alcarin Tengwar by Toshi Omagari, and Gentium Book by SIL, both under the Open Font License.'),
    h('p', {}, 'The workshop is open source under the ', a('https://www.gnu.org/licenses/agpl-3.0.html', 'AGPL 3.0'), '. ', a('https://github.com/jcksncllwy/personal-site/tree/main/atanion-workshop', 'Get the code'), '.')));
}

async function route() {
  document.title = 'Atanion Workshop';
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
