import * as G from './grammar.js?v=c984e2c4';
import { h, renderCard, toPNG, TENG } from './card.js?v=c984e2c4';
import { tengwar, englishTengwar, wordUrl, citation, setSources, LANG, LABEL, ENGLISH } from './text.js?v=c984e2c4';
import { lex, newId, newKey, tidy, pos, KINDS, kindOf, search, formsOf, norm, fill, derive, entryOf, adopt, checks, panel, choose, useAlt, settle, take as addWord, unspoken, blank, PRONOUN_TIP } from './builder.js?v=c984e2c4';
import * as Q from './quenya.js?v=c984e2c4';

const $main = document.getElementById('main'), $toast = document.getElementById('toast');
const get = u => fetch(u + '?v=c984e2c4').then(r => { if (!r.ok) throw Error(`Couldn’t load ${u}`); return r.json(); });
// The key keeps the site's first name, so drafts saved before the rename still open.
const STORE = 'atanion-workshop';
let rules, sources, signs, timer;
const toast = t => { $toast.textContent = t; clearTimeout(timer); timer = setTimeout(() => $toast.textContent = '', 3500); };
const drafts = () => { try { return JSON.parse(localStorage[STORE] || '{}'); } catch { return {}; } };
const save = c => { const d = drafts(); d[c.id] = c; localStorage[STORE] = JSON.stringify(d); };
const show = (...k) => { $main.replaceChildren(...k); };
const load = async l => lex[l] ??= await get(`data/lexicon-${l}.json`);
const srcName = p => citation(p, sources);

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

async function edit(id) {
  const d = drafts()[id]; if (!d) { show(h('p', {}, 'That draft isn’t in this browser. ', h('a', { href: '#/' }, 'Back to cards'))); return; }
  const c = tidy(d); let lang = 'q', sel = -1, picking = true, entry = null, query = '', kind = '', swap = null;
  await load('q'); c.blocks[0].words.forEach(w => adopt(w, c.set));
  const left = h('div', { class: 'panel' }), wrap = h('div', { class: 'cardwrap' }), block = () => c.blocks.find(b => b.lang === lang);
  const preview = () => { save(c); wrap.replaceChildren(renderCard(c, rules)); };
  const all = () => { preview(); draw(); };
  const field = (lab, obj, key, o = {}) => { const el = h(o.area ? 'textarea' : 'input', { rows: o.area ? '2' : null, class: o.cls, placeholder: o.ph, oninput: () => { obj[key] = el.value; o.then?.(); preview(); } }); el.value = obj[key] || ''; return h('label', { class: o.wide ? 'wide' : '' }, lab, el); };

  function signEditor(label, tag, value, set) {
    const ta = h('textarea', { class: 'tw', lang: tag, rows: '2', 'aria-label': label, oninput: () => { set(ta.value); preview(); } });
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
        pick('English spelling', ENGLISH, c.english.style, v => { c.english.style = v; c.english.tengwar = ''; all(); }),
        signEditor('Adjust the English Tengwar', TENG.en, () => englishTengwar(c), v => c.english.tengwar = v)),
      h('div', { class: 'tabs' }, ['q', 's'].map(l => h('button', { 'aria-pressed': String(l === lang), onclick: async () => { await load(l); lang = l; sel = -1; picking = true; entry = null; swap = null; query = ''; draw(); } }, LANG[l]))),
      h('div', { class: 'box' }, h('h2', {}, `${LANG[lang]} words`),
        b.words.length ? h('div', { class: 'words' }, b.words.map((x, i) => h('button', { 'aria-pressed': String(i === sel && !picking), onclick: async () => { sel = i; picking = false; swap = null; entry = lex[lang].find(e => e.i === x.id) || null; draw(); } }, x.f || '…', h('small', {}, x.lit)))) : h('p', { class: 'muted' }, 'No words yet. Pick an English word below, or search.'),
        h('div', { class: 'row' }, h('button', { onclick: () => { picking = true; entry = null; swap = null; sel = b.words.length; draw(); left.querySelector('.find')?.focus(); } }, 'Add a word'),
          h('button', { onclick: () => { b.words.push(unspoken(lang)); all(); } }, 'Add an unspoken “is”'),
          h('button', { onclick: () => { b.words.push(blank()); sel = b.words.length - 1; picking = false; entry = null; all(); } }, 'Type a word myself'))),
      issues.length ? h('div', { class: 'box' }, h('h2', {}, 'Worth checking'), h('ul', { class: 'checks' }, issues.map(x => h('li', {}, h('span', { class: 'warn' }, x.t, x.rule ? [' ', ruleLink(x.rule)] : null), x.fix ? h('button', { onclick: () => { x.fix(); all(); } }, 'Apply') : null)))) : null,
      picking ? (entry ? entryBox(entry, null) : finder()) : w ? wordBox(b, w) : null,
      lang === 'q' && b.words.some(x => x.spec) ? settingsBox(b) : null,
      b.words.length ? h('div', { class: 'box' }, field(`Note under the ${LANG[lang]} translation (optional)`, b, 'note', { area: true, ph: 'Why it’s worded this way' }), signEditor(`Adjust the ${LANG[lang]} Tengwar`, TENG[lang], () => tengwar(b), v => b.tengwar = v)) : null].flat(9).filter(Boolean));
    scrollTo(0, y);
  }

  function finder() {
    const res = h('ul', { class: 'hits' }), count = h('p', { class: 'small muted', role: 'status' });
    const run = () => { query = inp.value; const r = search(lex[lang], query, kind); count.textContent = query.trim() ? r.length ? '' : 'No match. Try a simpler or related word.' : '';
      res.replaceChildren(...r.map(e => h('li', {}, h('button', { onclick: () => lang === 'q' ? take(e) : (entry = e, draw()) }, h('b', {}, G.clean(e.v)), h('span', { class: 'tag ' + e.b }, LABEL[e.b]), h('span', { class: 'gl' }, `${e.o ? e.o + ' ' : ''}${pos(e.p).toLowerCase()} · ${e.g || 'no gloss'}`))))); };
    const inp = h('input', { class: 'find', type: 'search', placeholder: `English or ${LANG[lang]}`, 'aria-label': 'Search the dictionary', oninput: run }); inp.value = query;
    const kinds = h('div', { class: 'tabs small', role: 'group', 'aria-label': 'Kind of word' }, KINDS.map(([k, t]) => h('button', { 'aria-pressed': String(k === kind), onclick: () => { kind = k; draw(); } }, t)));
    if (lang === 'q' && kind === 'p') return h('div', { class: 'box' }, h('h2', {}, 'Choose a pronoun'), kinds, h('p', { class: 'small muted' }, PRONOUN_TIP),
      h('div', { class: 'forms' }, Object.entries(Q.PERSON).map(([k, P]) => h('button', { onclick: () => take(null, { t: 'p', per: k, kind: 'ind', case: '', num: 'sg' }) }, h('b', {}, P[3]), h('small', {}, P[2])))));
    const box = h('div', { class: 'box' }, h('h2', {}, swap ? `Replace ${swap.f}` : 'Find a word'), kinds, h('div', { class: 'chips' }, [...new Set(c.phrase.toLowerCase().match(/[\p{L}’']+/gu) || [])].map(t => h('button', { onclick: () => { inp.value = t; run(); } }, t))), inp, count, res);
    run(); return box;
  }

  function take(e, spec) {
    sel = addWord(block().words, e, spec, c.set, swap); picking = false; swap = null; entry = spec ? null : e; query = ''; all();
  }
  const ruleLink = id => { const r = rules.find(x => x.id === id); return r ? h('a', { class: 'small', href: r.src.url, target: '_blank', rel: 'noopener', title: r.quote[0] }, r.title) : null; };
  const pick = (label, opts, val, on, o = {}) => { const el = h('select', { onchange: () => on(el.value) }, opts.map(([k, t, dis]) => h('option', { value: k, disabled: !!dis }, t))); el.value = val ?? ''; return h('label', { class: o.wide ? 'wide' : '' }, label, el); };
  const seg = (label, opts, val, on) => h('div', { class: 'wide seg' }, h('span', { class: 'lab' }, label), h('div', { class: 'tabs small', role: 'group', 'aria-label': label }, opts.map(([k, t]) => h('button', { 'aria-pressed': String((val ?? '') === k), onclick: () => on(k) }, t))));
  const control = (x, on) => (x.kind === 'seg' ? seg : pick)(x.label, x.options.map(o => [o.v, o.t, o.off]), x.value, on, { wide: x.wide });

  /** The form controls for a Quenya word. */
  function formBox(b, w) {
    const i = b.words.indexOf(w), p = panel(b.words, i, c.set); if (!p) return null;
    const draws = list => h('div', { class: 'grid2' }, list.map(x => control(x, v => { choose(b.words, i, c.set, x.id, v); all(); })));
    return h('div', { class: 'box' }, h('div', { class: 'row' }, h('h2', { class: 'big', style: 'flex:1' }, w.f), h('span', { class: 'tag ' + w.label }, LABEL[w.label])),
      h('p', { class: 'muted' }, p.about),
      p.controls.length ? draws(p.controls) : h('p', { class: 'small muted' }, 'This kind of word doesn’t change its form.'),
      p.using ? h('p', { class: 'small' }, `Using a form Tolkien wrote (${srcName(p.using)}). Choosing anything above goes back to the built form.`)
        : p.steps.length ? h('div', {}, h('h3', {}, 'How it’s built'), h('ol', { class: 'steps' }, p.steps.map(x => h('li', {}, h('b', {}, x.f), h('span', {}, x.t, x.rule ? [' ', ruleLink(x.rule)] : null))))) : null,
      p.guess ? h('p', { class: 'small warnline' }, p.guess) : null,
      p.alts.length ? h('div', { class: 'forms' }, h('h3', {}, 'Tolkien also wrote'), p.alts.map(x => h('button', { 'aria-pressed': String(x.on), onclick: () => { useAlt(w, x.a, c.set); all(); } }, h('b', {}, x.f), h('small', {}, srcName(x.src))))) : null,
      p.roles.length || p.roleNote ? h('div', {}, p.roles.length ? draws(p.roles) : null, p.roleNote ? h('p', { class: 'small' }, p.roleNote) : null) : null,
      h('div', { class: 'row' }, h('button', { onclick: () => { swap = w; picking = true; entry = null; kind = kindOf(p.entry); draw(); left.querySelector('.find')?.focus(); } }, 'Choose a different word')));
  }
  function settingsBox(b) {
    const on = (k, v) => { c.set[k] = v; settle(b.words, c.set); all(); };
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
