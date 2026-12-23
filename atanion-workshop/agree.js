// Who does what in a Quenya sentence, and whether the endings agree.
import { build, FINITE } from './quenya.js?v=edec19d2';

/** What a word is, from its saved choices, or read from its grammar line if it was typed by hand. */
export function facts(w) {
  if (w.spec && w.spec.t !== 'x') return w.spec;
  const g = (w.gram || '').toLowerCase(), num = /partitive/.test(g) ? 'part' : /plural/.test(g) ? 'pl' : /dual|pair/.test(g) ? 'du' : 'sg';
  if (/cardinal|^number/.test((w.p || '') + ' ' + g)) return { t: 'num' };
  if (/article/.test((w.p || '') + g)) return { t: 'art' };
  if (/^(noun|name)/.test(g)) return { t: 'n', num, case: (g.match(/genitive|possessive|dative|allative|ablative|locative|instrumental/) || [''])[0].slice(0, 3) };
  if (/^verb/.test(g)) return { t: 'v', form: 'aor', num, subj: /\d(st|nd|rd) person/.test(g) && !/to be/.test(g) ? '?' : '' };
  if (/^adj/.test(g)) return { t: 'a', num };
  return { t: 'x' };
}
const nominal = f => f.t === 'n' || f.t === 'p' && f.kind !== 'pos';
const bare = f => nominal(f) && !f.case && !(f.t === 'p' && f.kind === 'ind');   // could be a subject
const finite = f => f.t === 'v' && FINITE.includes(f.form);
/** Words that describe another word and change with it. */
export const describes = f => f.t === 'a' && !f.adv || f.t === 'p' && f.kind === 'pos' || f.t === 'v' && (f.form === 'act' || f.form === 'pas') || f.t === 'n' && (f.case === 'pos' || f.case === 'gen');
export const canBe = f => nominal(f) && !f.case;
const count = f => f.t === 'p' ? ({ s: 'sg', f: 'sg', p: 'sg', n: 'sg', e: 'du', b: 'du', d: 'du' }[f.per[1]] || 'pl') : f.num === 'part' ? 'pl' : f.num || 'sg';

/** Work out each word's link: explicit choice first, then position. */
export function links(W) {
  const F = W.map(facts), at = k => W.findIndex(w => w.k && w.k === k), out = W.map(() => ({}));
  F.forEach((f, i) => {
    if (describes(f)) {
      if (W[i].of === '-') return;
      const j = W[i].of ? at(W[i].of) : -1; if (j >= 0 && j !== i) { out[i] = { to: j }; return; }
      const ok = x => nominal(F[x]) && !(F[x].t === 'n' && (F[x].case === 'pos' || F[x].case === 'gen') && f.t !== 'a');
      const scan = (d, stop) => { for (let x = i + d; x >= 0 && x < W.length; x += d) { if (ok(x)) return x; if (stop && !describes(F[x]) && F[x].t !== 'num' && !(F[x].t === 'art' && d < 0)) return -1; } return -1; };
      // Adjectives come before their noun; genitives usually after it.
      const order = f.t === 'n' ? [[-1, 1], [1, 1], [-1, 0], [1, 0]] : [[1, 1], [-1, 1], [-1, 0], [1, 0]];
      for (const [d, st] of order) { const x = scan(d, st); if (x >= 0) { out[i] = { to: x, auto: true }; return; } }
    }
    if (finite(f)) {
      const named = W.map((w, x) => x).filter(x => W[x].role === 'subj' && canBe(F[x]));
      const near = named.sort((a, b) => Math.abs(a - i) - Math.abs(b - i))[0]; if (near != null) { out[i] = { subj: near }; return; }
      const free = x => bare(F[x]) && !W[x].role;
      for (let x = i - 1; x >= 0 && !finite(F[x]); x--) if (free(x)) { out[i] = { subj: x, auto: true }; return; }
      if (!f.subj) for (let x = i + 1; x < W.length && !finite(F[x]); x++) if (free(x)) { out[i] = { subj: x, auto: true }; return; }
    }
  });
  return out;
}

const BIG = /^(neld|cant|lemp|enqu|otso|told|tolt|nert|quea|quai|minqu|yunqu)/;
/** Things worth checking. set(i, change) returns a fix that changes a word's choices. */
export function review(W, set, remove) {
  const F = W.map(facts), L = links(W), out = [], add = (t, rule, fix, i) => out.push({ t, rule, fix: fix || null, i });
  const can = i => W[i].spec && W[i].spec.t !== 'x', fixer = (i, ch) => can(i) ? set(i, ch) : null;
  const numAfter = i => { const n = F[i + 1]?.t === 'num' ? W[i + 1].f.toLowerCase().replace(/ë/g, 'e') : ''; return n === 'atta' ? 2 : BIG.test(n) ? 3 : 0; };
  const eff = i => numAfter(i) === 2 ? 'du' : count(F[i]);
  F.forEach((f, i) => {
    const w = W[i], l = L[i];
    if (l.to != null) {
      const T = W[l.to], tn = count(F[l.to]) === 'pl' ? 'pl' : 'sg';
      if (f.t === 'n' && f.case === 'pos') { if ((f.agr === 'pl') !== (tn === 'pl') && can(i)) add(tn === 'pl' ? `“${T.f}” is plural, so “${w.f}” ends in -ë.` : `“${T.f}” isn’t plural, so “${w.f}” ends in -a.`, 'q-poss-agree', fixer(i, { agr: tn === 'pl' ? 'pl' : '' }), i); }
      else if (f.t !== 'n' && (f.num === 'pl') !== (tn === 'pl')) add(`“${w.f}” describes “${T.f}”, which is ${tn === 'pl' ? 'plural' : 'not plural'}, so it should ${tn === 'pl' ? 'be plural too' : 'be singular'}.`, 'q-adjective', fixer(i, { num: tn }), i);
    }
    if (finite(f)) {
      if (l.subj != null) {
        const S = W[l.subj], n = eff(l.subj);
        if (f.subj) add(`“${w.f}” already says who is acting, and “${S.f}” ${l.auto ? 'looks like' : 'is'} the subject too. Use one or the other.`, 'q-verb-plural', fixer(i, { subj: '', num: n }), i);
        else if (F[l.subj].t !== 'n' || (f.num || 'sg') !== n) { if ((f.num || 'sg') !== n) add(`The subject “${S.f}” is ${{ sg: 'singular', pl: 'plural', du: 'a pair' }[n]}, so the verb ${{ sg: 'takes no ending', pl: 'takes -r', du: 'takes -t' }[n]}.`, n === 'du' ? 'q-verb-dual' : 'q-verb-plural', fixer(i, { num: n }), i); }
      } else if (!f.subj && f.num && f.num !== 'sg') add(`“${w.f}” is ${f.num === 'pl' ? 'plural' : 'dual'}, but no subject is marked.`, 'q-verb-plural', null, i);
      if (f.obj) { const o = W.findIndex((x, j) => x.role === 'obj' && canBe(F[j])); if (o >= 0) add(`“${w.f}” already includes its object, and “${W[o].f}” is marked as the object too.`, 'q-object', fixer(i, { obj: '' }), i); }
    }
    if (f.t === 'n') {
      const n = numAfter(i);
      if (n === 2 && f.num !== 'sg') add(`“${W[i + 1].f}” (two) goes with a singular noun.`, 'q-numbers', fixer(i, { num: 'sg' }), i);
      if (n === 3 && f.num !== 'pl') add(`“${W[i + 1].f}” goes with a plural noun.`, 'q-numbers', fixer(i, { num: 'pl' }), i);
    }
    if (f.t === 'art' && w.f.toLowerCase() === 'i') {
      let j = i + 1; while (j < W.length && F[j].t === 'a') j++;
      if (F[j]?.t === 'n' && !F[j].case) { const g = F.findIndex((x, k) => k > j && x.t === 'n' && x.case === 'gen' && L[k].to === j); if (g > 0) add(`“${W[j].f}” is already made definite by “${W[g].f}”, so “i” is usually left out.`, 'q-genitive-def', remove(i), i); }
    }
    if (!w.id && !w.spec && !/^\[/.test(w.f) && !w.rules.length) add(`“${w.f || '(empty)'}” isn’t linked to a dictionary word.`, null, null, i);
  });
  return out;
}
