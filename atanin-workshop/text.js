// What a card says, without any page: sentences, Tengwar, labels and citations.
import { elvish, english } from './transcribe.js?v=c984e2c4';
export const LANG = { q: 'Quenya', s: 'Sindarin' };
export const LABEL = { tolkien: 'From Tolkien', adapted: 'Adapted', coined: 'Modern coinage' };
export const MEANS = { tolkien: 'The word or rule appears in his own writing.', adapted: 'His word, used in a way or form he didn’t write down.', coined: 'Made by fans from his roots and sound rules.' };
export const sentence = b => { const s = b.words.filter(w => w.f && !/^\[/.test(w.f)).map(w => w.f).join(' '); return s && s[0].toUpperCase() + s.slice(1); };
export const tengwar = b => b.tengwar || elvish(b.lang, b.words.filter(w => w.f && !/^\[/.test(w.f)).map(w => w.tw || w.f).join(' '));
export const englishTengwar = card => card.english?.tengwar || english(card.english?.spelling || card.phrase, { style: card.english?.style });
/** Ways to spell English in Tengwar. */
export const ENGLISH = [['', 'As Tolkien wrote it (title page of The Lord of the Rings)'], ['cover', 'As on the cover of The Fall of Númenor']];
export const wordUrl = id => /^\d+$/.test(id || '') ? `https://eldamo.org/content/words/word-${id}.html` : null;
let books = {};
export const setSources = s => { books = s; };
/** "PE17/15" -> "Parma Eldalamberon 17, p. 15" */
export function citation(p) {
  const [a, ...b] = p.split('/'), at = b.join('/');
  return (books[a] || a) + (!at ? '' : /^\d/.test(at) && !/^\d{4}-/.test(at) && a !== 'Let' ? `, p. ${at}` : `, ${at}`);
}
/** The parts of the card around the words. */
export const SAYS = {
  head: 'Writing English in Tengwar changes the letters, not the language.',
  english: 'Read aloud, this is still the English sentence. That’s a transcription: a fine choice, but not Elvish.',
  key: 'Tolkien never finished his languages, so most translations mix his words with later fan work. Each word is labeled by where it comes from:',
  ink: 'these are modern translations, not lines Tolkien wrote. Other versions are possible, so get a second opinion.',
  credits: source => `Vocabulary and grammar: Eldamo and its Quenya course, by Paul Strack, CC BY 4.0. Tengwar spelling follows Tolkien’s manuscripts and Appendix E. ${source ? `English quotation: ${source}. ` : ''}Made with jacksoncallaway.com/atanin-workshop`,
};
