import {
  BUILTIN_SETS, allSets, getSet, loadCustomSets, saveCustomSet, deleteCustomSet, createCustomSet,
  emptyPair, playablePairs, encodeSet, decodeSet, characterImage,
} from "./sets.js";

// ---------- Deterministic shuffling ----------
// Both phones derive the same game from the shared code, so no server is needed.
// The code's first letter names a built-in set (A = first set, …) or "Z" for a custom set,
// whose pairs travel in the join link. Player 1 gets one side of each pair, player 2 the other.

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I/O to avoid confusion
const CUSTOM_PREFIX = "Z";
const CODE_LENGTH = 4;
const COUNTDOWN_SECONDS = 5;
const GAME_KEY = "gtc-game";
const LAST_SET_KEY = "gtc-last-set";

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

function buildRounds(code, pairs) {
  const rand = mulberry32(hashString(code));
  const order = pairs.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((i) => {
    const pair = pairs[i];
    const swap = rand() < 0.5;
    return { hint: pair.hint, sides: swap ? [pair.b, pair.a] : [pair.a, pair.b] };
  });
}

function newCode(prefix) {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH - 1));
  return prefix + Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

function codePrefixFor(set) {
  const i = BUILTIN_SETS.findIndex((s) => s.id === set.id);
  return i >= 0 ? CODE_ALPHABET[i] : CUSTOM_PREFIX;
}

function builtinSetForCode(code) {
  const i = CODE_ALPHABET.indexOf(code[0]);
  return code[0] !== CUSTOM_PREFIX && i >= 0 ? BUILTIN_SETS[i] || null : null;
}

function normalizeCode(raw) {
  return raw.toUpperCase().replace(/[^A-Z]/g, "").slice(0, CODE_LENGTH);
}

// ---------- Game state ----------

let game = loadGame(); // { code, player: 0|1, round, setName, pairs, link? }
let rounds = game ? buildRounds(game.code, game.pairs) : null;

function loadGame() {
  try {
    const g = JSON.parse(localStorage.getItem(GAME_KEY));
    if (g && g.code?.length === CODE_LENGTH && (g.player === 0 || g.player === 1) && Array.isArray(g.pairs)) return g;
  } catch {}
  return null;
}

function saveGame() {
  if (game) localStorage.setItem(GAME_KEY, JSON.stringify(game));
  else localStorage.removeItem(GAME_KEY);
}

function startGame(code, player, set, link) {
  game = { code, player, round: 0, setName: set.name, pairs: playablePairs(set), link };
  rounds = buildRounds(code, game.pairs);
  saveGame();
}

function endGame() {
  game = null;
  rounds = null;
  saveGame();
}

// ---------- Rendering helpers ----------

const app = document.getElementById("app");

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c != null && c !== false) el.append(c);
  }
  return el;
}

function render(...nodes) {
  app.className = "";
  app.replaceChildren(...nodes);
  window.scrollTo(0, 0);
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

// `link` may be a string or a promise of one. Clipboard writes must start inside the tap
// (Safari is strict about this), so a pending link goes through ClipboardItem, which accepts a promise.
async function shareOrCopy(title, link) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url: await link });
      return "shared";
    } catch (e) {
      if (e.name === "AbortError") return "cancelled";
    }
  }
  if (window.ClipboardItem && navigator.clipboard?.write) {
    try {
      const blob = Promise.resolve(link).then((u) => new Blob([u], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      return "copied";
    } catch {}
  }
  const url = await link;
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    prompt("Copy this link:", url);
    return "shown";
  }
}

function flash(button, text) {
  const old = button.textContent;
  button.textContent = text;
  setTimeout(() => (button.textContent = old), 1600);
}

function appUrl() {
  return `${location.origin}${location.pathname}`;
}

// ---------- Routing from links ----------
// ?join=CODE            join a game with a built-in set
// ?join=CODE#s=<set>    join a game with a custom set
// #import=<set>         save a shared set

async function route() {
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.slice(1));
  const joinCode = normalizeCode(params.get("join") || "");
  const packedGameSet = hash.get("s");
  const packedImport = hash.get("import");
  if (joinCode || packedGameSet || packedImport) history.replaceState(null, "", location.pathname);

  try {
    if (joinCode.length === CODE_LENGTH && packedGameSet) {
      const set = await decodeSet(packedGameSet);
      startGame(joinCode, 1, set);
      return roundScreen();
    }
    if (joinCode.length === CODE_LENGTH) return joinScreen(joinCode);
    if (packedImport) return importScreen(await decodeSet(packedImport));
  } catch {
    return homeScreen("That link looks broken. Ask for a new one.");
  }
  homeScreen();
}

// ---------- Home ----------

function homeScreen(message) {
  keepAwake(false);
  render(
    h("h1", {}, "Guess the ", h("br"), "Character", h("span", { class: "q" }, "?")),
    h("p", { class: "tagline" },
      "Two players, two phones. Each of you gets a secret character on your forehead. They have one thing in common. Ask questions and figure out who you are."),
    message && h("p", { class: "error" }, message),
    h("div", { class: "stack" },
      h("button", { onclick: chooseSetScreen }, "Start a game"),
      h("button", { class: "alt", onclick: () => joinScreen() }, "Join a game"),
      h("button", { class: "ghost", onclick: setsScreen }, "Character sets"),
      game && h("button", { class: "ghost", onclick: roundScreen }, `Resume game ${game.code}`),
    ),
  );
}

// ---------- Start / join ----------

function chooseSetScreen() {
  const sets = allSets().filter((s) => playablePairs(s).length > 0);
  const lastId = localStorage.getItem(LAST_SET_KEY);
  let selected = sets.find((s) => s.id === lastId) || sets[0];

  const options = sets.map((s) =>
    h("label", { class: "set-option" },
      h("input", {
        type: "radio", name: "set", value: s.id, checked: s === selected,
        onchange: () => (selected = s),
      }),
      h("span", { class: "set-option-body" },
        h("b", {}, s.name),
        h("small", {}, `${playablePairs(s).length} rounds${s.builtIn ? "" : " · your set"}`),
      ),
    ));

  render(
    h("h2", {}, "Pick a character set"),
    h("div", { class: "stack" },
      h("div", { class: "set-options" }, options),
      h("button", { onclick: () => hostScreen(selected) }, "Start"),
      h("button", { class: "ghost", onclick: setsScreen }, "Make or edit sets"),
      h("button", { class: "ghost", onclick: () => homeScreen() }, "Back"),
    ),
  );
}

async function hostScreen(set) {
  localStorage.setItem(LAST_SET_KEY, set.id);
  const code = newCode(codePrefixFor(set));
  let link = `${appUrl()}?join=${code}`;
  if (!set.builtIn) link += `#s=${await encodeSet(set)}`;
  startGame(code, 0, set, link);

  const shareBtn = h("button", { class: "alt" }, "Send join link");
  shareBtn.onclick = async () => {
    const r = await shareOrCopy("Guess the Character", link);
    if (r === "copied") flash(shareBtn, "Link copied!");
  };

  render(
    h("span", { class: "pill" }, "Set: ", h("b", {}, set.name)),
    h("p", { class: "hint-label" }, "Your game code"),
    h("p", { class: "code" }, code),
    h("p", { class: "tagline" },
      set.builtIn
        ? "Have the other player tap “Join a game” and enter this code, or send them the link."
        : "This set lives on your phone, so send the other player the join link. The code alone won't work for them."),
    h("div", { class: "stack" },
      shareBtn,
      h("button", { onclick: roundScreen }, "They're in, let's go"),
      h("button", { class: "ghost", onclick: () => { endGame(); chooseSetScreen(); } }, "Back"),
    ),
  );
}

function joinScreen(prefill = "") {
  const input = h("input", {
    class: "code-input", inputmode: "text", autocomplete: "off", autocapitalize: "characters", spellcheck: "false",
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
    const set = builtinSetForCode(code);
    if (!set) {
      error.textContent = code[0] === CUSTOM_PREFIX
        ? "This game uses a custom set. Ask the host to send you the join link."
        : "No game with that code. Check the letters?";
      return;
    }
    startGame(code, 1, set);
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
      h("button", { class: "ghost", onclick: () => homeScreen() }, "Back"),
    ),
  );
  if (!prefill) input.focus();
}

// ---------- Playing ----------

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

  const shareBtn = game.player === 0 && game.link && h("button", { class: "ghost" }, "Resend join link");
  if (shareBtn) {
    shareBtn.onclick = async () => {
      const r = await shareOrCopy("Guess the Character", game.link);
      if (r === "copied") flash(shareBtn, "Link copied!");
    };
  }

  render(
    h("span", { class: "pill" }, "Game ", h("b", {}, game.code), " · Player ", h("b", {}, String(game.player + 1))),
    h("div", { class: "round-nav" },
      h("button", { class: "ghost", onclick: () => setRound(game.round - 1), "aria-label": "Previous round" }, "‹"),
      h("span", { class: "pill" }, "Round ", h("b", {}, `${game.round + 1} of ${rounds.length}`)),
      h("button", { class: "ghost", onclick: () => setRound(game.round + 1), "aria-label": "Next round" }, "›"),
    ),
    h("p", { class: "hint-label" }, "Both your characters…"),
    h("p", { class: "hint" }, h("em", {}, round.hint)),
    h("div", { class: "stack" },
      h("button", { onclick: countdownScreen }, "Ready — phone to forehead"),
      shareBtn,
      h("button", { class: "ghost", onclick: () => { if (confirm("Leave this game?")) { endGame(); homeScreen(); } } },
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
  render(h("div", { class: "fullscreen countdown" }, num, h("p", {}, "Screen facing out!")));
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
  const mine = rounds[game.round].sides[game.player];

  const img = h("img", { class: "portrait", alt: "" });
  img.hidden = true;
  const screen = h("div", { class: "fullscreen reveal" },
    h("div", { class: "content" },
      img,
      h("div", { class: "text" },
        h("p", { class: "name" }, mine.name),
        mine.source && h("p", { class: "source" }, mine.source),
      ),
    ),
    h("button", { class: "flip", onclick: () => screen.classList.toggle("flipped") }, "Flip"),
    h("button", {
      class: "done",
      onclick: () => {
        game.round += 1;
        saveGame();
        if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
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
      h("button", { onclick: () => { endGame(); chooseSetScreen(); } }, "New game"),
      h("button", { class: "ghost", onclick: () => { endGame(); homeScreen(); } }, "Home"),
    ),
  );
}

// ---------- Character sets ----------

function setsScreen() {
  const row = (s) =>
    h("button", { class: "set-row", onclick: () => (s.builtIn ? builtinSetScreen(s) : editSetScreen(s.id)) },
      h("b", {}, s.name),
      h("small", {}, `${playablePairs(s).length} rounds${s.builtIn ? " · built in" : ""}`),
    );
  const custom = loadCustomSets();

  render(
    h("h2", {}, "Character sets"),
    h("div", { class: "stack" },
      h("p", { class: "section-label" }, "Built in"),
      BUILTIN_SETS.map(row),
      h("p", { class: "section-label" }, "Your sets"),
      custom.length ? custom.map(row) : h("p", { class: "tagline" }, "None yet. Make one, or duplicate a built-in set to remix it."),
      h("button", { onclick: () => editSetScreen(createCustomSet().id) }, "New set"),
      h("button", { class: "ghost", onclick: () => homeScreen() }, "Back"),
    ),
  );
}

function builtinSetScreen(set) {
  const list = h("div", { class: "pair-list" });
  list.hidden = true;
  const toggle = h("button", { class: "ghost" }, "Show the characters (spoilers!)");
  toggle.onclick = () => {
    if (list.hidden && !list.childElementCount) {
      list.append(...set.pairs.map((p) =>
        h("div", { class: "pair-read" },
          h("p", {}, "Both your characters ", h("em", {}, p.hint)),
          h("p", {}, h("b", {}, p.a.name), " · ", h("b", {}, p.b.name)),
        )));
    }
    list.hidden = !list.hidden;
    toggle.textContent = list.hidden ? "Show the characters (spoilers!)" : "Hide the characters";
  };

  render(
    h("h2", {}, set.name),
    set.description && h("p", { class: "tagline" }, set.description),
    h("span", { class: "pill" }, h("b", {}, String(set.pairs.length)), " rounds · built in"),
    h("div", { class: "stack" },
      h("button", {
        class: "alt",
        onclick: () => {
          if (confirm("Your copy will show every character while you edit it. Continue?")) {
            editSetScreen(createCustomSet(`${set.name} (my copy)`, set.pairs).id);
          }
        },
      }, "Duplicate to edit"),
      toggle,
      list,
      h("button", { class: "ghost", onclick: setsScreen }, "Back"),
    ),
  );
}

function editSetScreen(id) {
  const set = getSet(id);
  if (!set) return setsScreen();

  let saveTimer = null;
  const save = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveCustomSet(set), 300);
  };
  const saveNow = () => {
    clearTimeout(saveTimer);
    saveCustomSet(set);
  };

  const pairsEl = h("div", { class: "pair-list" });
  const renumber = () => {
    [...pairsEl.children].forEach((card, i) => (card.querySelector(".pair-num").textContent = `Round ${i + 1}`));
  };

  const characterFields = (c, label) => {
    const thumb = h("img", { class: "thumb", alt: "" });
    const refreshThumb = async () => {
      thumb.removeAttribute("src");
      thumb.classList.add("empty");
      const src = await characterImage(c);
      if (src) {
        thumb.src = src;
        thumb.classList.remove("empty");
      }
    };
    refreshThumb();
    const field = (key, placeholder, extra = {}) =>
      h("input", {
        class: "field", placeholder, value: c[key] || "", ...extra,
        oninput: (e) => {
          const v = e.target.value;
          if (v) c[key] = v;
          else delete c[key];
          save();
        },
        onchange: refreshThumb,
      });
    return h("div", { class: "character-fields" },
      h("div", { class: "character-head" }, thumb, h("span", { class: "section-label" }, label)),
      field("name", "Character name"),
      field("source", "From (show, game, book…)"),
      h("details", {},
        h("summary", {}, "Picture"),
        h("p", { class: "fine" }, "Found automatically from the name. Paste an image link to use a different one."),
        field("img", "https://…/picture.png", { type: "url", inputmode: "url" }),
      ),
    );
  };

  const pairCard = (pair) => {
    const card = h("div", { class: "pair-card" },
      h("div", { class: "pair-top" },
        h("span", { class: "pair-num" }),
        h("button", {
          class: "ghost small",
          onclick: () => {
            const i = set.pairs.indexOf(pair);
            if (i >= 0) set.pairs.splice(i, 1);
            card.remove();
            renumber();
            saveNow();
          },
        }, "Remove"),
      ),
      h("label", { class: "hint-field" },
        h("span", {}, "Both your characters…"),
        h("input", {
          class: "field", placeholder: "are pink", value: pair.hint,
          oninput: (e) => { pair.hint = e.target.value; save(); },
        }),
      ),
      h("div", { class: "character-pair" }, characterFields(pair.a, "Player 1 or 2"), characterFields(pair.b, "The other player")),
    );
    return card;
  };

  pairsEl.append(...set.pairs.map(pairCard));
  renumber();

  const shareBtn = h("button", { class: "alt" }, "Share this set");
  shareBtn.onclick = async () => {
    saveNow();
    const url = encodeSet(set).then((packed) => `${appUrl()}#import=${packed}`);
    const r = await shareOrCopy(set.name, url);
    if (r === "copied") flash(shareBtn, "Link copied!");
  };

  render(
    h("div", { class: "editor" },
      h("button", { class: "ghost back", onclick: () => { saveNow(); setsScreen(); } }, "‹ Sets"),
      h("input", {
        class: "field set-name", value: set.name, placeholder: "Set name", "aria-label": "Set name",
        oninput: (e) => { set.name = e.target.value || "Untitled set"; save(); },
      }),
      h("p", { class: "fine" }, "Saved on this phone as you type. Rounds missing a hint or a name are skipped."),
      pairsEl,
      h("div", { class: "stack" },
        h("button", {
          onclick: () => {
            const pair = emptyPair();
            set.pairs.push(pair);
            const card = pairCard(pair);
            pairsEl.append(card);
            renumber();
            saveNow();
            card.querySelector(".hint-field input").focus();
          },
        }, "+ Add a round"),
        shareBtn,
        h("button", {
          class: "ghost danger",
          onclick: () => {
            if (confirm(`Delete “${set.name}”? This can't be undone.`)) {
              clearTimeout(saveTimer);
              deleteCustomSet(set.id);
              setsScreen();
            }
          },
        }, "Delete set"),
      ),
    ),
  );
  app.className = "top";
}

function importScreen(shared) {
  render(
    h("p", { class: "hint-label" }, "Someone shared a character set"),
    h("h2", {}, shared.name),
    h("span", { class: "pill" }, h("b", {}, String(shared.pairs.length)), " rounds"),
    h("p", { class: "tagline" }, "Save it to play it or remix it. It's only stored on this phone."),
    h("div", { class: "stack" },
      h("button", { onclick: () => { createCustomSet(shared.name, shared.pairs); setsScreen(); } }, "Save set"),
      h("button", { class: "ghost", onclick: () => homeScreen() }, "No thanks"),
    ),
  );
}

// A shared link opened in a tab that already has the app loaded only changes the hash.
window.addEventListener("hashchange", route);
route();
