// Character sets: built-in (shipped with the app, read-only) and custom (saved on this device).
//
// A set is { id, name, description?, builtIn?, pairs: [{ hint, a: Character, b: Character }] }
// A Character is { name, source?, img?, wiki? }
//   img  – picture URL (absolute, or relative to the app root, e.g. "img/mr-krabs.webp")
//   wiki – English Wikipedia title to pull a picture from when there is no img

import { BEST_IN_JEST } from "./sets/best-in-jest.js";

export const BUILTIN_SETS = [BEST_IN_JEST];

const STORAGE_KEY = "gtc-sets";

// ---------- Custom sets (localStorage) ----------

export function loadCustomSets() {
  try {
    const sets = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(sets) ? sets : [];
  } catch {
    return [];
  }
}

function writeCustomSets(sets) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sets));
}

export function allSets() {
  return [...BUILTIN_SETS, ...loadCustomSets()];
}

export function getSet(id) {
  return allSets().find((s) => s.id === id) || null;
}

export function saveCustomSet(set) {
  const sets = loadCustomSets();
  const i = sets.findIndex((s) => s.id === set.id);
  const clean = { id: set.id, name: set.name, pairs: set.pairs };
  if (i >= 0) sets[i] = clean;
  else sets.push(clean);
  writeCustomSets(sets);
  return clean;
}

export function deleteCustomSet(id) {
  writeCustomSets(loadCustomSets().filter((s) => s.id !== id));
}

export function newSetId() {
  return "c-" + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, "0")).join("");
}

export function emptyPair() {
  return { hint: "", a: { name: "", source: "" }, b: { name: "", source: "" } };
}

export function createCustomSet(name = "My set", pairs = [emptyPair()]) {
  return saveCustomSet({ id: newSetId(), name, pairs: structuredClone(pairs) });
}

// Pairs that are complete enough to play.
export function playablePairs(set) {
  return set.pairs.filter((p) => p.hint.trim() && p.a.name.trim() && p.b.name.trim());
}

// ---------- Sharing: a set packed into a URL fragment ----------
// Compact array form, deflated, base64url. "z" prefix = deflated, "j" = plain JSON fallback.

function packCharacter(c) {
  const arr = [c.name || "", c.source || "", c.img ? absoluteImg(c.img) : "", c.wiki || ""];
  while (arr.length > 1 && !arr[arr.length - 1]) arr.pop();
  return arr;
}

function unpackCharacter(arr) {
  const [name = "", source = "", img = "", wiki = ""] = Array.isArray(arr) ? arr : [];
  const c = { name: String(name), source: String(source) };
  if (img) c.img = String(img);
  if (wiki) c.wiki = String(wiki);
  return c;
}

// Built-in images are relative to the app; shared sets must work from anywhere.
function absoluteImg(src) {
  try {
    return new URL(src, appRoot()).href;
  } catch {
    return src;
  }
}

export function appRoot() {
  return new URL("./", import.meta.url).href;
}

export function resolveImg(src) {
  return absoluteImg(src);
}

function toBase64Url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodeSet(set) {
  const packed = [1, set.name, playablePairs(set).map((p) => [p.hint, packCharacter(p.a), packCharacter(p.b)])];
  const json = new TextEncoder().encode(JSON.stringify(packed));
  if ("CompressionStream" in window) {
    try {
      return "z" + toBase64Url(await pipe(json, new CompressionStream("deflate-raw")));
    } catch {}
  }
  return "j" + toBase64Url(json);
}

export async function decodeSet(str) {
  const kind = str[0];
  let bytes = fromBase64Url(str.slice(1));
  if (kind === "z") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
  else if (kind !== "j") throw new Error("Unknown set format");
  const [version, name, pairs] = JSON.parse(new TextDecoder().decode(bytes));
  if (version !== 1 || !Array.isArray(pairs)) throw new Error("Unknown set format");
  return {
    name: String(name || "Shared set"),
    pairs: pairs.map(([hint, a, b]) => ({ hint: String(hint || ""), a: unpackCharacter(a), b: unpackCharacter(b) })),
  };
}

// ---------- Pictures ----------

const imageCache = new Map();

// Returns a picture URL for a character, or null. Uses img, then the Wikipedia title,
// then a Wikipedia search on name + source (for custom sets typed in by hand).
export function characterImage(c) {
  if (c.img) return Promise.resolve(resolveImg(c.img));
  const key = c.wiki ? "w:" + c.wiki : `s:${c.name}|${c.source || ""}`;
  if (!c.wiki && !c.name?.trim()) return Promise.resolve(null);
  if (!imageCache.has(key)) {
    const p = (c.wiki ? wikiSummaryImage(c.wiki) : wikiSearchImage(`${c.name} ${c.source || ""}`.trim()))
      .then((src) => {
        if (src) new Image().src = src; // warm the browser cache
        return src;
      })
      .catch(() => null);
    imageCache.set(key, p);
  }
  return imageCache.get(key);
}

async function wikiSummaryImage(title) {
  const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
  if (!r.ok) return null;
  const d = await r.json();
  return d?.originalimage?.source || d?.thumbnail?.source || null;
}

async function wikiSearchImage(query) {
  const url = "https://en.wikipedia.org/w/api.php?origin=*&format=json&action=query&generator=search&gsrlimit=1" +
    `&gsrsearch=${encodeURIComponent(query)}&prop=pageimages&piprop=thumbnail&pithumbsize=800&pilicense=any`;
  const r = await fetch(url);
  if (!r.ok) return null;
  const pages = Object.values((await r.json())?.query?.pages || {});
  return pages[0]?.thumbnail?.source || null;
}
