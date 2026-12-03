import { PAIRS } from "./pairs.js";

// ---------- Deterministic shuffling ----------
// Both phones derive the same game from the shared code, so no server is needed.
// Player 1 gets side A of each pair (after a per-round coin flip), player 2 gets side B.

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I/O to avoid confusion
const CODE_LENGTH = 4;
const COUNTDOWN_SECONDS = 5;
const STORAGE_KEY = "gtc-game";

function hashString(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildRounds(code) {
  const rand = mulberry32(hashString(code));
  const order = PAIRS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((i) => {
    const pair = PAIRS[i];
    const swap = rand() < 0.5;
    return { hint: pair.hint, sides: swap ? [pair.b, pair.a] : [pair.a, pair.b] };
  });
}

function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

function normalizeCode(raw) {
  return raw.toUpperCase().replace(/[^A-Z]/g, "").slice(0, CODE_LENGTH);
}

// ---------- State ----------

let game = loadGame(); // { code, player: 0|1, round }
let rounds = game ? buildRounds(game.code) : null;

function loadGame() {
  try {
    const g = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (g && g.code?.length === CODE_LENGTH && (g.player === 0 || g.player === 1)) return g;
  } catch {}
  return null;
}

function saveGame() {
  if (game) localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
  else localStorage.removeItem(STORAGE_KEY);
}

function startGame(code, player) {
  game = { code, player, round: 0 };
  rounds = buildRounds(code);
  saveGame();
}

// ---------- Images (Wikipedia page thumbnails, cached) ----------

const imageCache = new Map();

function characterImage(character) {
  if (character.img) return Promise.resolve(character.img);
  if (!character.wiki) return Promise.resolve(null);
  if (!imageCache.has(character.wiki)) {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(character.wiki)}`;
    const p = fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.originalimage?.source || d?.thumbnail?.source || null)
      .then((src) => {
        if (src) new Image().src = src; // warm the browser cache
        return src;
      })
      .catch(() => null);
    imageCache.set(character.wiki, p);
  }
  return imageCache.get(character.wiki);
}

// ---------- Rendering helpers ----------

const app = document.getElementById("app");

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v;
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c != null) el.append(c);
  }
  return el;
}

function render(...nodes) {
  app.replaceChildren(...nodes);
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && "wakeLock" in navigator) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => (wakeLock = null));
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {}
}

function buzz(ms) {
  navigator.vibrate?.(ms);
}

// ---------- Screens ----------

function homeScreen() {
  const params = new URLSearchParams(location.search);
  const joinCode = normalizeCode(params.get("join") || "");
  if (joinCode.length === CODE_LENGTH) {
    history.replaceState(null, "", location.pathname);
    return joinScreen(joinCode);
  }

  render(
    h("h1", {}, "Guess the ", h("br"), "Character", h("span", { class: "q" }, "?")),
    h("p", { class: "tagline" },
      "Two players, two phones. Each of you gets a secret character on your forehead. They have one thing in common. Ask questions and figure out who you are."),
    h("div", { class: "stack" },
      h("button", { onclick: hostScreen }, "Start a game"),
      h("button", { class: "alt", onclick: () => joinScreen() }, "Join a game"),
      game && h("button", { class: "ghost", onclick: roundScreen }, `Resume game ${game.code}`),
    ),
  );
}

function hostScreen() {
  const code = newCode();
  startGame(code, 0);
  const link = `${location.origin}${location.pathname}?join=${code}`;
  render(
    h("p", { class: "hint-label" }, "Your game code"),
    h("p", { class: "code" }, code),
    h("p", { class: "tagline" }, "Have the other player tap “Join a game” and enter this code."),
    h("div", { class: "stack" },
      navigator.share &&
        h("button", { class: "alt", onclick: () => navigator.share({ title: "Guess the Character", url: link }).catch(() => {}) },
          "Send join link"),
      h("button", { onclick: roundScreen }, "They're in, let's go"),
      h("button", { class: "ghost", onclick: homeScreen }, "Back"),
    ),
  );
}

function joinScreen(prefill = "") {
  const input = h("input", {
    inputmode: "text", autocomplete: "off", autocapitalize: "characters", spellcheck: "false",
    maxlength: String(CODE_LENGTH), placeholder: "····",
  });
  input.value = prefill;
  const error = h("p", { class: "error" });
  const submit = () => {
    const code = normalizeCode(input.value);
    if (code.length !== CODE_LENGTH) {
      error.textContent = `Codes are ${CODE_LENGTH} letters.`;
      return;
    }
    startGame(code, 1);
    roundScreen();
  };
  input.addEventListener("input", () => {
    input.value = normalizeCode(input.value);
    error.textContent = "";
  });
  input.addEventListener("keydown", (e) => e.key === "Enter" && submit());

  render(
    h("p", { class: "hint-label" }, "Enter the game code"),
    h("div", { class: "stack" }, input, error,
      h("button", { class: "alt", onclick: submit }, "Join"),
      h("button", { class: "ghost", onclick: homeScreen }, "Back"),
    ),
  );
  if (!prefill) input.focus();
}

function roundScreen() {
  keepAwake(false);
  if (!game) return homeScreen();

  if (game.round >= rounds.length) return gameOverScreen();

  const round = rounds[game.round];
  const mine = round.sides[game.player];
  characterImage(mine); // prefetch so it's ready at the reveal

  const setRound = (n) => {
    game.round = Math.max(0, Math.min(rounds.length - 1, n));
    saveGame();
    roundScreen();
  };

  render(
    h("span", { class: "pill" }, "Game ", h("b", {}, game.code), " · Player ", h("b", {}, String(game.player + 1))),
    h("div", { class: "round-nav" },
      h("button", { class: "ghost", onclick: () => setRound(game.round - 1), "aria-label": "Previous round" }, "‹"),
      h("span", { class: "pill" }, "Round ", h("b", {}, `${game.round + 1} of ${rounds.length}`)),
      h("button", { class: "ghost", onclick: () => setRound(game.round + 1), "aria-label": "Next round" }, "›"),
    ),
    h("p", { class: "hint-label" }, "Both your characters…"),
    h("p", { class: "hint", html: `<em>${escapeHtml(round.hint)}</em>` }),
    h("div", { class: "stack" },
      h("button", { onclick: countdownScreen }, "Ready — phone to forehead"),
      h("button", { class: "ghost", onclick: () => { if (confirm("Leave this game?")) { game = null; saveGame(); homeScreen(); } } },
        "Leave game"),
    ),
    h("p", { class: "tagline" }, "Make sure you're both on the same round number."),
  );
}

function countdownScreen() {
  keepAwake(true);
  document.documentElement.requestFullscreen?.().catch(() => {});

  let n = COUNTDOWN_SECONDS;
  const num = h("div", { class: "num" }, String(n));
  const screen = h("div", { class: "fullscreen countdown" },
    num, h("p", {}, "Screen facing out!"));
  render(screen);
  buzz(80);

  const tick = setInterval(() => {
    n -= 1;
    if (n <= 0) {
      clearInterval(tick);
      buzz([200, 80, 200]);
      revealScreen();
      return;
    }
    num.textContent = String(n);
    num.style.animation = "none";
    void num.offsetWidth; // restart the pop animation
    num.style.animation = "";
    buzz(60);
  }, 1000);
}

async function revealScreen() {
  const round = rounds[game.round];
  const mine = round.sides[game.player];

  const img = h("img", { class: "portrait", alt: "" });
  img.hidden = true;
  const content = h("div", { class: "content" },
    img,
    h("div", { class: "text" },
      h("p", { class: "name" }, mine.name),
      mine.source && h("p", { class: "source" }, mine.source),
    ),
  );
  const screen = h("div", { class: "fullscreen reveal" },
    content,
    h("button", { class: "flip", onclick: () => screen.classList.toggle("flipped") }, "Flip"),
    h("button", {
      class: "done",
      onclick: () => {
        game.round += 1;
        saveGame();
        document.fullscreenElement && document.exitFullscreen?.().catch(() => {});
        roundScreen();
      },
    }, "Next round →"),
  );
  render(screen);

  const src = await characterImage(mine);
  if (src) {
    img.onload = () => (img.hidden = false);
    img.src = src;
  }
}

function gameOverScreen() {
  render(
    h("h1", {}, "That's all", h("br"), "folks"),
    h("p", { class: "tagline" }, `You played all ${rounds.length} rounds of game ${game.code}.`),
    h("div", { class: "stack" },
      h("button", { onclick: () => { game = null; saveGame(); homeScreen(); } }, "New game"),
    ),
  );
}

homeScreen();
