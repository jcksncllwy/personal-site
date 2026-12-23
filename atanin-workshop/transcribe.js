// Latin to Tengwar (CSUR code points). Quenya and Sindarin use Glaemscribe
// (Benjamin Babut, AGPL); English is a small spelling-based mode written here.
let modes, charset;
function engine() {
  if (modes) return;
  const R = window.Glaemscribe.resource_manager;
  R.load_charsets(); R.load_modes();
  modes = { q: R.loaded_modes['quenya-tengwar-classical'], s: R.loaded_modes['sindarin-tengwar-general_use'] };
  for (const m of Object.values(modes)) m.finalize({});
  charset = R.loaded_charsets.tengwar_telcontar;
}
export function elvish(lang, text) {
  engine();
  const [ok, out] = modes[lang].transcribe(text.toLowerCase().replace(/[’'\[\]]/g, ''), charset);
  return ok ? out.trim().replace(/[ \u00a0]+/g, ' ') : '';
}

const c = n => String.fromCodePoint(0xE000 + n);
const L = { t: 0, p: 1, d: 4, b: 5, j: 6, g: 7, f: 9, v: 0xD, n: 0x10, m: 0x11, w: 0x15, l: 0x22, h: 0x28, k: 3, c: 3 };
const T = { a: 0x40, e: 0x46, i: 0x44, o: 0x4A, u: 0x4C, y: 0x42 };
const LONGV = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', â: 'a', ê: 'e', î: 'i', ô: 'o', û: 'u' };
const WORDS = { the: c(0x1C), of: c(0x1D) };
const VOICED_TH = /^(this|that|th[eo]se|they|them|their|theirs|then|there|than|though|thou|thee|thy|thine|thus|with|without|within|mother|father|brother|other|another|either|neither|whether|weather|together|breathe|bathe)$/;
const Z_WORDS = /^(is|was|his|has|as|these|those|whose|hers|ours|yours|theirs|always|because|does|goes)$/;
const VOWEL = /[aeiouyáéíóúâêîôû]/;

function word(w) {
  if (WORDS[w]) return WORDS[w];
  let out = '', held = null, i = 0;
  const drop = () => { if (held) { out += c(held.long ? 0x2C : 0x2E) + c(T[held.v]); held = null; } };
  // Put a letter down with the waiting vowel above it, then any marks.
  const put = (n, ...marks) => {
    if (held?.long) drop();
    let k = n;
    if (held || marks.includes(0x45)) k = { 0x24: 0x25, 0x26: 0x27 }[n] ?? n;
    out += c(k) + (held ? c(T[held.v]) : '') + marks.map(c).join(''); held = null;
  };
  while (i < w.length) {
    const r = w.slice(i), ch = w[i], nx = w[i + 1] || '';
    if (VOWEL.test(ch) && !(ch === 'y' && i === 0)) {
      const long = ch in LONGV, v = LONGV[ch] || ch;
      // Silent final e: a dot below the consonant before it.
      if (ch === 'e' && i === w.length - 1 && i > 1 && !VOWEL.test(w[i - 1]) && VOWEL.test(w.slice(0, i - 1))) {
        const swap = { [c(0x24)]: c(0x25), [c(0x26)]: c(0x27) };
        const last = out.slice(-1); out = (swap[last] ? out.slice(0, -1) + swap[last] : out) + c(0x45); i++; continue;
      }
      drop(); held = { v, long };
      const d = /^(ai|ay|ei|ey|oi|oy|uy)/.test(r) ? 0x16 : /^(au|aw|eu|ew|ou|ow)/.test(r) ? 0x15 : 0;
      if (d) { put(d); i += 2; continue; }
      i++; continue;
    }
    const silentE = n => i + n === w.length - 1 && w[i + n] === 'e';
    const di = { th: VOICED_TH.test(w) ? 0xC : 8, sh: 0xA, ch: 2, gh: 0xF, wh: 0x29, ph: 9, ck: 3, ng: 0x13 }[r.slice(0, 2)];
    if (di !== undefined && !(r.startsWith('ng') && VOWEL.test(r[2] || '') && r[2] === 'e')) { put(di); i += 2; continue; }
    if (r.startsWith('qu')) { put(3, 0x52); i += 2; continue; }
    if (ch === 'x') { put(3, 0x59); i++; continue; }
    // A nasal before its own stop is a bar over the stop.
    if (/^(nt|nd|nk|mp|mb)/.test(r) && !(r[2] === 'h')) {
      const v = held; held = null; if (v?.long) { held = v; drop(); }
      out += c(L[nx]) + c(0x50) + (v && !v.long ? c(T[v.v]) : ''); i += 2; continue;
    }
    let n = 1, base;
    if (ch === nx) n = 2;
    if (ch === 'r') base = VOWEL.test(w[i + n] || '') && !silentE(n) ? 0x20 : 0x14;
    else if (ch === 's') base = Z_WORDS.test(w) && i + n >= w.length - 1 ? 0x26 : 0x24;
    else if (ch === 'z') base = 0x26;
    else if (ch === 'c' && /[eiy]/.test(w[i + n] || '')) base = 0x24;
    else if (ch === 'g' && /[ei]/.test(w[i + n] || '') && silentE(n)) base = 6;
    else if (ch === 'y') base = 0x16;
    else base = L[ch];
    if (base === undefined) { i++; continue; }
    if (n === 2 && ch === 'r') base = 0x20;
    put(base, ...(n === 2 ? [0x51] : [])); i += n;
  }
  drop();
  return out;
}
const PUNCT = { ',': 0x60, ';': 0x60, ':': 0x61, '.': 0x61, '!': 0x65, '?': 0x66 };
export function english(text) {
  return text.toLowerCase().replace(/[’'“”"]/g, '').replace(/[-–—]/g, ' ').split(/\s+/).filter(Boolean).map(t => {
    const m = t.match(/^(.*?)([,;:.!?]*)$/);
    return word(m[1]) + [...m[2]].map(p => c(PUNCT[p])).join('');
  }).join(' ');
}
