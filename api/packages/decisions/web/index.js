// jacksoncallaway.com/decisions: a password-protected web copy of the decision board (repo jcksncllwy/decision-board).
//
// The board runs on Upwell, which sleeps and travels, so this is a mirror plus an outbox in a private Spaces bucket:
//   Upwell's sync writes   snapshot.json, heartbeat.json, receipts.json, ui/<file>, img/<sha256>
//   this function writes   outbox/<sid>.json (answers and questions submitted here) and auth/limits.json
// Upwell pulls the outbox and delivers through the board itself, then confirms in receipts.json.
//
// Everything that carries board data needs a session: decisions, images, answers, questions. The page shell and the
// board's UI code are public (they contain no data). Secrets come from the app spec, never from git:
//   DECISIONS_PASS_HASH       scrypt$N$r$p$<salt b64>$<hash b64> (only a hash; the password itself is not deployed)
//   DECISIONS_SESSION_SECRET  random; sessions are HMAC-signed with a key derived from it AND the hash, so rotating
//                             either one signs everybody out
//   DECISIONS_S3_KEY / _SECRET  Spaces key scoped to the bucket (readwrite)

const crypto = require("crypto");

const ENDPOINT = process.env.DECISIONS_S3_ENDPOINT || "https://sfo3.digitaloceanspaces.com";
const REGION = process.env.DECISIONS_S3_REGION || "sfo3";
const BUCKET = process.env.DECISIONS_BUCKET || "jc-decision-board";
const ORIGIN = process.env.DECISIONS_ORIGIN || "https://jacksoncallaway.com";
const BASE = "/decisions";
const COOKIE = "dboard";
const SESSION_DAYS = 30;

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;
const HASH_RE = /^[a-f0-9]{64}$/;
const MAX_NOTE = 20000;
const MAX_QUESTION = 4000;
const MAX_ITEMS = 50;
const MAX_PASSWORD = 1024;
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const IP_MAX_FAILS = 5; // per address, per 15 minutes, then locked for 15 minutes
const GLOBAL_MAX_FAILS = 20; // across all addresses, per hour, then everyone is locked for 15 minutes
const UI_TYPES = { "app.js": "text/javascript; charset=utf-8", "style.css": "text/css; charset=utf-8", "favicon.svg": "image/svg+xml" };

// ---------- Spaces (S3, SigV4, path style) ----------

const sha256hex = (d) => crypto.createHash("sha256").update(d).digest("hex");
const hmac = (k, d) => crypto.createHmac("sha256", k).update(d).digest();
const host = new URL(ENDPOINT).host;
const encKey = (k) => k.split("/").map(encodeURIComponent).join("/");
const q = (pairs) => pairs.slice().sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");

function signingKey(day) {
  return hmac(hmac(hmac(hmac(`AWS4${process.env.DECISIONS_S3_SECRET}`, day), REGION), "s3"), "aws4_request");
}

async function s3(method, key, { query = [], body, type } = {}) {
  const amzDate = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${REGION}/s3/aws4_request`;
  const pathname = `/${BUCKET}${key == null ? "" : `/${encKey(key)}`}`;
  const payload = body == null ? "" : body;
  const headers = { host, "x-amz-content-sha256": sha256hex(payload), "x-amz-date": amzDate };
  if (type) headers["content-type"] = type;
  if (method === "PUT") headers["x-amz-acl"] = "private";
  const names = Object.keys(headers).sort();
  const canonical = [method, pathname, q(query), names.map((n) => `${n}:${headers[n]}\n`).join(""), names.join(";"), headers["x-amz-content-sha256"]].join("\n");
  const sig = crypto.createHmac("sha256", signingKey(day)).update(["AWS4-HMAC-SHA256", amzDate, scope, sha256hex(canonical)].join("\n")).digest("hex");
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${process.env.DECISIONS_S3_KEY}/${scope}, SignedHeaders=${names.join(";")}, Signature=${sig}`;
  delete headers.host;
  const res = await fetch(`${ENDPOINT}${pathname}${query.length ? `?${q(query)}` : ""}`, { method, headers, body: method === "PUT" ? payload : undefined, signal: AbortSignal.timeout(8000) });
  if (res.status === 404 && method === "GET") return null;
  if (!res.ok) throw new Error(`spaces ${method} ${key ?? "list"}: HTTP ${res.status}`);
  return res;
}

async function getText(key) {
  const res = await s3("GET", key);
  return res ? res.text() : null;
}
async function getJson(key) {
  const t = await getText(key);
  if (t == null) return null;
  try { return JSON.parse(t); } catch { return null; }
}
const putJson = (key, value) => s3("PUT", key, { body: JSON.stringify(value), type: "application/json" });
async function list(prefix) {
  const res = await s3("GET", null, { query: [["list-type", "2"], ["prefix", prefix], ["max-keys", "200"]] });
  const xml = await res.text();
  return [...xml.matchAll(/<Key>([^<]*)<\/Key>/g)].map((m) => m[1]);
}

// A short-lived signed GET for one image: the browser fetches it straight from Spaces (function responses are
// capped at 1 MB). Only a signed-in page can get one, and only for an image the current snapshot lists.
function presign(key, seconds = 120) {
  const amzDate = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${REGION}/s3/aws4_request`;
  const pathname = `/${BUCKET}/${encKey(key)}`;
  const query = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"], ["X-Amz-Credential", `${process.env.DECISIONS_S3_KEY}/${scope}`],
    ["X-Amz-Date", amzDate], ["X-Amz-Expires", String(seconds)], ["X-Amz-SignedHeaders", "host"],
  ];
  const canonical = ["GET", pathname, q(query), `host:${host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const sig = crypto.createHmac("sha256", signingKey(day)).update(["AWS4-HMAC-SHA256", amzDate, scope, sha256hex(canonical)].join("\n")).digest("hex");
  return `${ENDPOINT}${pathname}?${q(query)}&X-Amz-Signature=${sig}`;
}

// ---------- auth ----------

function verifyPassword(password) {
  const [scheme, N, r, p, salt, hash] = String(process.env.DECISIONS_PASS_HASH || "").split("$");
  if (scheme !== "scrypt" || !salt || !hash) throw new Error("DECISIONS_PASS_HASH is not configured");
  const expected = Buffer.from(hash, "base64");
  const got = crypto.scryptSync(String(password), Buffer.from(salt, "base64"), expected.length, { N: Number(N), r: Number(r), p: Number(p), maxmem: 128 * 1024 * 1024 });
  return crypto.timingSafeEqual(got, expected);
}

function sessionKey() {
  const secret = process.env.DECISIONS_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("DECISIONS_SESSION_SECRET is not configured");
  return hmac(secret, `session:${process.env.DECISIONS_PASS_HASH}`);
}

function newSession() {
  const exp = Date.now() + SESSION_DAYS * 86400000;
  const body = `v1.${exp}.${crypto.randomBytes(12).toString("base64url")}`;
  return `${body}.${crypto.createHmac("sha256", sessionKey()).update(body).digest("base64url")}`;
}

function validSession(headers) {
  const m = String(headers.cookie || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9._-]{1,200})`));
  if (!m) return false;
  const parts = m[1].split(".");
  if (parts.length !== 4 || parts[0] !== "v1" || !(Number(parts[1]) > Date.now())) return false;
  const want = crypto.createHmac("sha256", sessionKey()).update(parts.slice(0, 3).join(".")).digest();
  const got = Buffer.from(parts[3], "base64url");
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=${BASE}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

function clientIp(headers) {
  return String(headers["do-connecting-ip"] || headers["cf-connecting-ip"] || String(headers["x-forwarded-for"] || "").split(",").pop() || "unknown").trim().slice(0, 64);
}

// Failures are counted in the bucket (functions keep no state). A lost race between two invocations can only
// under-count by one, and the global cap still bounds a spread-out attack.
async function checkLock(ip) {
  const now = Date.now();
  const lim = (await getJson("auth/limits.json")) || {};
  const ips = lim.ips && typeof lim.ips === "object" ? lim.ips : {};
  for (const [k, v] of Object.entries(ips)) if (!v || (v.until || 0) < now && now - (v.first || 0) > FAIL_WINDOW_MS) delete ips[k];
  const global = (Array.isArray(lim.global) ? lim.global : []).filter((t) => now - t < 3600000);
  const until = Math.max(ips[ip]?.until || 0, lim.global_until || 0);
  return { lim: { ips, global, global_until: lim.global_until || 0 }, lockedUntil: until > now ? until : 0 };
}

async function recordFailure(lim, ip) {
  const now = Date.now();
  const e = lim.ips[ip] && now - lim.ips[ip].first <= FAIL_WINDOW_MS ? lim.ips[ip] : { first: now, fails: 0 };
  e.fails += 1;
  if (e.fails >= IP_MAX_FAILS) e.until = now + FAIL_WINDOW_MS;
  lim.ips[ip] = e;
  lim.global.push(now);
  if (lim.global.length >= GLOBAL_MAX_FAILS) { lim.global_until = now + FAIL_WINDOW_MS; lim.global = []; }
  await putJson("auth/limits.json", lim);
  return e.until || (lim.global_until > now ? lim.global_until : 0);
}

// ---------- the board view ----------

const isOpen = (d) => d.status === "open" && !d.answer;

async function boardState() {
  const [snapshot, receiptsDoc, heartbeat, keys] = await Promise.all([getJson("snapshot.json"), getJson("receipts.json"), getJson("heartbeat.json"), list("outbox/")]);
  const outbox = (await Promise.all(keys.filter((k) => /^outbox\/w-[a-z0-9]+-[a-z0-9]{8}\.json$/.test(k)).slice(0, 100).map(getJson))).filter((o) => o && typeof o === "object");
  const receipts = Array.isArray(receiptsDoc?.receipts) ? receiptsDoc.receipts : [];
  return { snapshot: snapshot && Array.isArray(snapshot.decisions) ? snapshot : { decisions: [], target: null }, receipts, heartbeat, outbox };
}

// The snapshot is the board's own view. On top of it: answers and questions still in the outbox (or retrying),
// so the page shows them as queued until Upwell confirms, and the sid -> delivery state map for receipts.
function overlay({ snapshot, receipts, heartbeat, outbox }) {
  const byId = new Map(snapshot.decisions.map((d) => [d.id, { ...d, questions: Array.isArray(d.questions) ? [...d.questions] : [] }]));
  const receiptOf = new Map(receipts.map((r) => [r.sid, r]));
  const submissions = {};
  for (const r of receipts) submissions[r.sid] = { state: r.state, error: r.error || null, text: r.text || null, target: r.target || null, at: r.at || null };
  for (const o of outbox) {
    const r = receiptOf.get(o.sid);
    const state = r?.state === "retrying" ? "retrying" : "queued";
    const error = state === "retrying" ? r.error : null;
    if (!submissions[o.sid] || submissions[o.sid].state === "retrying") submissions[o.sid] = { state, error, text: null, target: snapshot.target, at: o.submitted_at };
    if (o.kind === "answer" && Array.isArray(o.items)) {
      const ids = o.items.map((i) => i.id);
      for (const it of o.items) {
        const d = byId.get(it.id);
        if (!d || d.answer) continue;
        d.web_pending = { sid: o.sid, state, error, submitted_at: o.submitted_at, option_key: it.option_key ?? null, note: it.note || "", shared_note: o.items.length > 1 ? o.note || "" : "", merged_with: ids.filter((x) => x !== it.id) };
      }
    } else if (o.kind === "ask") {
      const d = byId.get(o.id);
      if (!d) continue;
      d.questions.push({ qid: null, kind: "web", question: o.question, asked_at: o.submitted_at, answer: null, answered_at: null, web_state: state, error });
      d.pending_questions = (d.pending_questions || 0) + 1;
    }
  }
  const dayAgo = Date.now() - 86400000;
  for (const r of receipts) {
    if (r.state !== "failed" || !(Date.parse(r.at) > dayAgo) || r.kind !== "ask" || !r.question) continue;
    const d = byId.get(r.ids?.[0]);
    if (d) d.questions.push({ qid: null, kind: "web", question: r.question, asked_at: r.submitted_at || r.at, answer: null, answered_at: null, web_state: "failed", error: r.error });
  }
  return {
    decisions: [...byId.values()],
    target: snapshot.target ?? null,
    now: new Date().toISOString(),
    web: { generated_at: snapshot.generated_at || null, heartbeat: heartbeat && typeof heartbeat.at === "string" ? { at: heartbeat.at, board_ok: !!heartbeat.board_ok } : null, submissions },
  };
}

function newSid() {
  const rand = [...crypto.randomBytes(8)].map((b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  return `w-${Date.now().toString(36)}-${rand}`;
}

async function submitAnswer(body) {
  const items = Array.isArray(body?.items) ? body.items : [];
  const note = typeof body?.note === "string" ? body.note : "";
  if (!items.length || items.length > MAX_ITEMS) return [400, { ok: false, error: "Nothing to send." }];
  const state = await boardState();
  const view = overlay(state);
  const byId = new Map(view.decisions.map((d) => [d.id, d]));
  const seen = new Set();
  const clean = [];
  let total = note.length;
  for (const it of items) {
    const id = String(it?.id ?? "");
    if (!ID_RE.test(id) || seen.has(id)) return [400, { ok: false, error: `Bad or repeated id: ${id.slice(0, 130)}` }];
    seen.add(id);
    const d = byId.get(id);
    if (!d) return [404, { ok: false, error: `No decision "${id}".` }];
    if (d.status === "withdrawn") return [409, { ok: false, error: `"${id}" was withdrawn.` }];
    if (!isOpen(d)) return [409, { ok: false, error: `"${id}" is already answered.` }];
    if (d.web_pending) return [409, { ok: false, error: `"${id}" already has an answer queued.` }];
    const ownNote = typeof it.note === "string" ? it.note : "";
    total += ownNote.length;
    let optionKey = null;
    if (it.option_key != null) {
      optionKey = String(it.option_key);
      if (!(d.options || []).some((o) => o.key === optionKey)) return [400, { ok: false, error: `"${id}" has no option "${optionKey.slice(0, 200)}".` }];
    }
    if (optionKey == null && !ownNote.trim() && !(items.length === 1 && note.trim())) return [400, { ok: false, error: `Pick an option or write a note for “${d.title || id}”.` }];
    clean.push({ id, option_key: optionKey, note: ownNote });
  }
  if (total > MAX_NOTE) return [400, { ok: false, error: "Note is too long." }];
  const sid = newSid();
  const submitted_at = new Date().toISOString();
  await putJson(`outbox/${sid}.json`, { sid, kind: "answer", items: clean, note, submitted_at });
  return [200, { ok: true, queued: true, sid, target: view.target, sent_at: submitted_at, text: null, mim_result: { via: "web" }, warnings: [] }];
}

async function submitAsk(body) {
  const id = String(body?.id ?? "");
  const question = typeof body?.question === "string" ? body.question : "";
  if (!ID_RE.test(id)) return [400, { ok: false, error: "Bad decision id." }];
  if (!question.trim()) return [400, { ok: false, error: "Write a question first." }];
  if (question.length > MAX_QUESTION) return [400, { ok: false, error: `Question is too long (max ${MAX_QUESTION} characters).` }];
  const snapshot = (await getJson("snapshot.json")) || { decisions: [] };
  if (!(snapshot.decisions || []).some((d) => d.id === id)) return [404, { ok: false, error: `No decision "${id}".` }];
  const sid = newSid();
  const submitted_at = new Date().toISOString();
  await putJson(`outbox/${sid}.json`, { sid, kind: "ask", id, question, submitted_at });
  return [200, { ok: true, queued: true, sid, target: snapshot.target ?? null, asked_at: submitted_at, qid: null, text: null, mim_result: { via: "web" }, warnings: [] }];
}

// ---------- the page ----------

const COMMON = {
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Cache-Control": "no-store, private",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000",
};
const CSP = `default-src 'self'; img-src 'self' ${new URL(ENDPOINT).origin}; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'`;

const reply = (statusCode, headers, body) => ({ statusCode, headers: { ...COMMON, ...headers }, body });
const json = (statusCode, value, headers = {}) => reply(statusCode, { "Content-Type": "application/json; charset=utf-8", ...headers }, JSON.stringify(value));
const text = (statusCode, body) => reply(statusCode, { "Content-Type": "text/plain; charset=utf-8" }, body);

let uiCache = { at: 0, files: {} };
async function uiFile(name) {
  if (Date.now() - uiCache.at > 30000) uiCache = { at: Date.now(), files: {} };
  if (!(name in uiCache.files)) uiCache.files[name] = await getText(`ui/${name}`);
  return uiCache.files[name];
}

async function shell() {
  const html = await uiFile("index.html");
  if (!html) return reply(200, { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": CSP }, `<!doctype html><meta name="robots" content="noindex"><title>Decisions</title><p>The board has not synced from Upwell yet.</p>`);
  const page = html
    .replace(/<html([^>]*)>/i, '<html$1 data-mode="web">')
    .replace(/<head>/i, `<head>\n<base href="${BASE}/">\n<meta name="robots" content="noindex, nofollow">\n<link rel="stylesheet" href="login.css">`)
    .replace(/<\/body>/i, '<script src="login.js"></script>\n</body>');
  return reply(200, { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": CSP }, page);
}

const LOGIN_JS = `// Sign-in for the web copy: the board app announces a 401 with 'board:signed-out'.
(() => {
  const main = document.getElementById('main')
  let shown = false
  function show(msg) {
    document.body.classList.add('signed-out')
    if (shown) return
    shown = true
    const form = document.createElement('form')
    form.id = 'login'
    form.className = 'login'
    form.innerHTML = '<h2>Sign in</h2><label class="field-label" for="login-pass">Password</label>' +
      '<input id="login-pass" type="password" autocomplete="current-password" required maxlength="1024">' +
      '<div class="actions"><span id="login-status" class="status" role="status"></span><button class="primary" type="submit">Sign in</button></div>'
    main.prepend(form)
    const pass = form.querySelector('#login-pass'), status = form.querySelector('#login-status'), btn = form.querySelector('button')
    if (msg) status.textContent = msg
    pass.focus()
    form.addEventListener('submit', async e => {
      e.preventDefault()
      btn.disabled = true
      status.className = 'status sending'; status.textContent = 'Checking…'
      try {
        const res = await fetch('api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pass.value }) })
        const body = await res.json().catch(() => ({}))
        if (body.ok) { location.reload(); return }
        status.className = 'status error'; status.textContent = body.error || 'Sign-in failed.'
        pass.select()
      } catch { status.className = 'status error'; status.textContent = 'Network error. Try again.' }
      btn.disabled = false
    })
  }
  document.addEventListener('board:signed-out', () => show())
  const out = document.createElement('button')
  out.type = 'button'; out.className = 'link signout'; out.textContent = 'Sign out'
  out.addEventListener('click', async () => { await fetch('api/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => {}); location.reload() })
  document.querySelector('.top-inner')?.append(out)
})()
`;

const LOGIN_CSS = `body.signed-out #open, body.signed-out #closed-wrap, body.signed-out #receipt, body.signed-out #loading, body.signed-out #tray, body.signed-out .meta, body.signed-out .signout { display: none !important; }
.login { max-width: 22rem; margin: 3rem auto; display: flex; flex-direction: column; gap: .5rem; }
.login input { font: inherit; padding: .5rem .6rem; border: 1px solid #bbb; border-radius: 6px; }
.signout { margin-left: auto; }
`;

// ---------- request handling ----------

function bodyOf(args) {
  let raw = args.__ow_body || "";
  if (raw && !/^\s*[{[]/.test(raw)) { try { raw = Buffer.from(raw, "base64").toString("utf8"); } catch {} }
  if (raw.length > 128 * 1024) return null;
  try { return JSON.parse(raw || "{}"); } catch { return null; }
}

// Writes must come from our own page: JSON only (no cross-site form posts) and our Origin. The session cookie
// is SameSite=Strict as well.
function sameOriginJson(headers) {
  return String(headers["content-type"] || "").startsWith("application/json") && headers.origin === ORIGIN;
}

async function route(args) {
  const method = String(args.__ow_method || "get").toUpperCase();
  const headers = args.__ow_headers || {};
  let p = String(args.__ow_path || "");
  if (p.startsWith(BASE)) p = p.slice(BASE.length);
  p = p.replace(/^\/+/, "/");
  if (p === "") p = "/";

  if (method === "GET" && (p === "/" || p === "/index.html")) return shell();
  if (method === "GET" && p === "/login.js") return reply(200, { "Content-Type": "text/javascript; charset=utf-8" }, LOGIN_JS);
  if (method === "GET" && p === "/login.css") return reply(200, { "Content-Type": "text/css; charset=utf-8" }, LOGIN_CSS);
  if (method === "GET" && UI_TYPES[p.slice(1)]) {
    const f = await uiFile(p.slice(1));
    return f == null ? text(404, "not found") : reply(200, { "Content-Type": UI_TYPES[p.slice(1)] }, f);
  }

  if (method === "POST" && p === "/api/login") {
    if (!sameOriginJson(headers)) return json(403, { ok: false, error: "Cross-origin or non-JSON request refused." });
    const body = bodyOf(args);
    const password = typeof body?.password === "string" ? body.password : "";
    const ip = clientIp(headers);
    const { lim, lockedUntil } = await checkLock(ip);
    if (lockedUntil) return json(429, { ok: false, error: `Too many failed attempts. Try again after ${new Date(lockedUntil).toISOString().slice(11, 16)} UTC.` });
    if (password && password.length <= MAX_PASSWORD && verifyPassword(password)) {
      if (lim.ips[ip]) { delete lim.ips[ip]; await putJson("auth/limits.json", lim); }
      return json(200, { ok: true }, { "Set-Cookie": cookie(newSession(), SESSION_DAYS * 86400) });
    }
    const until = await recordFailure(lim, ip);
    return json(401, { ok: false, error: until ? `Wrong password. Too many failed attempts; try again after ${new Date(until).toISOString().slice(11, 16)} UTC.` : "Wrong password." });
  }
  if (method === "POST" && p === "/api/logout") {
    if (!sameOriginJson(headers)) return json(403, { ok: false, error: "Cross-origin or non-JSON request refused." });
    return json(200, { ok: true }, { "Set-Cookie": cookie("", 0) });
  }

  // Everything below carries board data.
  const known = (method === "GET" && (p === "/api/decisions" || /^\/img\/[^/]+$/.test(p))) || (method === "POST" && (p === "/api/answer" || p === "/api/ask"));
  if (!known) return text(404, "not found");
  if (!validSession(headers)) return json(401, { ok: false, error: "Sign in first." });

  if (p === "/api/decisions") return json(200, overlay(await boardState()));

  const img = p.match(/^\/img\/([a-f0-9]{64})$/);
  if (img) {
    const snapshot = (await getJson("snapshot.json")) || { decisions: [] };
    const listed = (snapshot.decisions || []).some((d) => (d.images || []).some((i) => i.url === `img/${img[1]}`));
    if (!listed || !HASH_RE.test(img[1])) return text(404, "not found");
    return reply(302, { Location: presign(`img/${img[1]}`) }, "");
  }
  if (p.startsWith("/img/")) return text(404, "not found");

  if (!sameOriginJson(headers)) return json(403, { ok: false, error: "Cross-origin or non-JSON write refused." });
  const body = bodyOf(args);
  if (!body) return json(400, { ok: false, error: "Bad request body." });
  const [status, value] = p === "/api/answer" ? await submitAnswer(body) : await submitAsk(body);
  return json(status, value);
}

// Never 5xx: App Platform's gateway replaces 5xx function responses with its own HTML page.
exports.main = async function main(args) {
  try {
    return await route(args);
  } catch (err) {
    console.error("decisions error", err && err.message);
    return json(200, { ok: false, error: "Server error. Try again in a moment." });
  }
};

// For local tests only.
exports._internal = { overlay, presign, validSession, newSession, verifyPassword, clientIp };
