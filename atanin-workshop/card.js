// The card (used for both the live page and the PNG) and the PNG painter.
import { LANG, LABEL, MEANS, SAYS, sentence, tengwar, englishTengwar, wordUrl, citation } from './text.js?v=3c32551c';
/** Language tags for text in Tengwar: ISO 15924 calls the script Teng. */
export const TENG = { en: 'en-Teng', q: 'qya-Teng', s: 'sjn-Teng' };
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k != null && k !== false));
  return el;
}
const safeUrl = u => /^(https:\/\/|\/readable-eldamo\/)/.test(u) ? u : null;

export function renderCard(card, rules, { links = true } = {}) {
  const link = (url, ...t) => links && safeUrl(url || '') ? h('a', { href: url, target: '_blank', rel: 'noopener' }, ...t) : h('span', {}, ...t);
  const blocks = (card.blocks || []).filter(b => b.words.length);
  const labels = ['tolkien', 'adapted', 'coined'];
  const inline = s => (s || '').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map(p => /^\*\*.+\*\*$/.test(p) ? h('b', {}, p.slice(2, -2)) : /^\*.+\*$/.test(p) ? h('i', {}, p.slice(1, -1)) : p);
  return h('article', { class: 'card' },
    h('header', {}, h('h1', {}, `“${card.phrase}”`), h('p', {}, SAYS.head)),
    h('section', { class: 'en' }, h('h2', {}, 'English, written in Tengwar'), h('div', { class: 't', lang: TENG.en }, englishTengwar(card)),
      h('p', {}, SAYS.english)),
    blocks.length ? h('section', {}, h('h2', {}, 'How to read the word notes'),
      h('p', {}, SAYS.key),
      labels.map(l => h('div', { class: 'k' }, h('b', { class: l }, LABEL[l]), h('span', {}, MEANS[l])))) : null,
    blocks.map(b => h('section', {}, h('h2', {}, `Translated into ${LANG[b.lang]}`),
      h('div', { class: 't', lang: TENG[b.lang] }, tengwar(b)), h('p', { class: 'l', lang: b.lang === 'q' ? 'qya' : 'sjn' }, sentence(b)),
      h('p', { class: 'g' }, 'Word for word: ' + b.words.map(w => w.lit).filter(Boolean).join(' · ')),
      b.words.map(w => h('div', { class: 'w' }, h('b', { class: 'f' }, wordUrl(w.id) ? link(wordUrl(w.id), w.f) : w.f),
        h('div', { class: 'd' }, h('p', {}, w.gram ? h('b', {}, w.gram.replace(/\.?$/, '. ')) : null, inline(w.note)),
          (w.cite?.length || w.rules?.length) ? h('p', { class: 'src' },
            w.cite?.length ? 'Word: ' + w.cite.map(citation).join('; ') : null, w.cite?.length && w.rules?.length ? ' · ' : null,
            w.rules?.length ? ['Rule: ', w.rules.map((id, i) => { const r = rules.find(x => x.id === id); return r ? [i ? ', ' : '', link(r.src.url, r.title + (r.src.sec[0] === '§' ? ` (Quenya course ${r.src.sec})` : ' (Eldamo)'))] : null; })] : null) : null),
        h('span', { class: 's ' + (LABEL[w.label] ? w.label : 'adapted') }, LABEL[w.label] || LABEL.adapted))),
      b.note ? h('p', { class: 'n' }, inline(b.note)) : null)),
    h('footer', {}, h('p', {}, h('b', {}, 'Before you get it inked: '), SAYS.ink),
      h('p', {}, SAYS.credits(card.source))));
}

/** Lay the card out at 1200px, then paint its text and boxes onto a canvas. */
export async function toPNG(card, rules) {
  const el = renderCard(card, rules, { links: false }); el.classList.add('export');
  const host = h('div', { class: 'offscreen' }, el); document.body.append(host);
  try {
    await Promise.all(['400 27px "Gentium Book"', 'italic 400 27px "Gentium Book"', '700 27px "Gentium Book"', '78px "Tengwar Keys"'].map(f => document.fonts.load(f, 'a\uE000')));
    const o = el.getBoundingClientRect(), cv = h('canvas'); cv.width = 1200; cv.height = Math.ceil(o.height);
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.textBaseline = 'alphabetic';
    const walk = n => {
      if (n.nodeType === 3) {
        const cs = getComputedStyle(n.parentElement); g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color;
        const up = g.measureText('x').fontBoundingBoxAscent;
        for (const m of n.data.matchAll(/\S+/g)) {
          const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
          const b = r.getClientRects()[0]; if (b) g.fillText(m[0], b.left - o.left, b.top - o.top + up);
        }
        return;
      }
      const cs = getComputedStyle(n), b = n.getBoundingClientRect(), x = b.left - o.left, y = b.top - o.top;
      if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') { g.fillStyle = cs.backgroundColor; g.fillRect(x, y, b.width, b.height); }
      const bt = parseFloat(cs.borderTopWidth); if (bt) { g.fillStyle = cs.borderTopColor; g.fillRect(x, y, b.width, bt); }
      n.childNodes.forEach(walk);
    };
    walk(el);
    return await new Promise(r => cv.toBlob(r, 'image/png'));
  } finally { host.remove(); }
}
