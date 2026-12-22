// Readable Eldamo: theme toggle, answers-on-hash, Contents button, scroll-spy,
// table regions, glossary filter, "continue reading". Pages work without it.
(() => {
  const d = document, r = d.documentElement, $ = (s, e = d) => e.querySelector(s), $$ = (s, e = d) => [...e.querySelectorAll(s)];
  const store = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  // Theme: Auto -> Light -> Dark.
  const tt = $(".theme-toggle"), names = { auto: "Auto", light: "Light", dark: "Dark" };
  const theme = () => r.dataset.theme || "auto";
  const paint = () => { if (!tt) return; const t = theme();
    $(".tt-state", tt).textContent = names[t];
    tt.setAttribute("aria-label", `Theme: ${t === "auto" ? "automatic" : t}. Change theme`); };
  tt && tt.addEventListener("click", () => {
    const n = { auto: "light", light: "dark", dark: "auto" }[theme()];
    if (n === "auto") { delete r.dataset.theme; store("theme"); } else { r.dataset.theme = n; store("theme", n); }
    paint();
  });
  paint();

  // Script: Elvish words in Tengwar (Latin above) or plain Latin.
  const st = $(".script-toggle");
  const spaint = () => { if (!st) return; const latin = r.dataset.script === "latin";
    $(".st-state", st).textContent = latin ? "Latin" : "Tengwar";
    st.setAttribute("aria-pressed", String(!latin));
    st.setAttribute("aria-label", `Elvish words shown in ${latin ? "Latin letters" : "Tengwar"}. Switch`); };
  st && st.addEventListener("click", () => {
    if (r.dataset.script === "latin") { delete r.dataset.script; store("script"); } else { r.dataset.script = "latin"; store("script", "latin"); }
    spaint();
  });
  spaint();

  // Open <details> (answer keys) targeted by the hash.
  const openHash = () => {
    const id = decodeURIComponent(location.hash.slice(1)), el = id && d.getElementById(id);
    if (!el) return;
    let opened = false;
    for (let p = el; p; p = p.parentElement) if (p.tagName === "DETAILS" && !p.open) { p.open = true; opened = true; }
    if (opened) el.scrollIntoView();
  };
  addEventListener("hashchange", openHash);
  openHash();
  addEventListener("beforeprint", () => $$("details:not([open])").forEach(x => { x.open = true; x.dataset.po = 1; }));
  addEventListener("afterprint", () => $$("details[data-po]").forEach(x => { x.open = false; delete x.dataset.po; }));

  // On-this-page TOC: collapsed on phones when long; floating Contents button once it scrolls away.
  const toc = $("#toc"), tocDet = toc && $("details", toc), wide = matchMedia("(width >= 75rem)");
  if (tocDet && !wide.matches && $$("a", toc).length > 12 && !location.hash) tocDet.open = false;
  const fab = $(".fab");
  if (fab && toc && "IntersectionObserver" in window)
    new IntersectionObserver(([e]) => { fab.hidden = e.isIntersecting || e.boundingClientRect.top > 0; }).observe(toc);

  // Scroll-spy: mark the current section in the TOC and remember it for "Continue".
  const ch = d.body.dataset.chapter;
  const links = toc ? new Map($$('a[href^="#"]', toc).map(a => [a.getAttribute("href").slice(1), a])) : new Map();
  const heads = $$("h2[id], h3[id], details.answers[id]").filter(h => links.has(h.id));
  if (heads.length && "IntersectionObserver" in window) {
    let cur;
    const pick = () => {
      let best = heads[0];
      for (const h of heads) { if (h.getBoundingClientRect().top < innerHeight * 0.3) best = h; else break; }
      if (best === cur) return;
      if (cur) links.get(cur.id).removeAttribute("aria-current");
      cur = best; const a = links.get(cur.id); a.setAttribute("aria-current", "true");
      if (wide.matches && toc.scrollHeight > toc.clientHeight) {
        const t = a.offsetTop - toc.clientHeight / 3; toc.scrollTo({ top: t });
      }
      if (ch && scrollY > 200) store("lastRead", JSON.stringify({ ch, id: cur.id, label: a.textContent.trim() }));
    };
    const io = new IntersectionObserver(pick, { rootMargin: "0px 0px -70% 0px" });
    heads.forEach(h => io.observe(h));
  }

  // Tables: region role only when the table actually scrolls.
  const regions = () => $$(".table-wrap").forEach(w => {
    if (w.scrollWidth > w.clientWidth + 1) { w.setAttribute("role", "region"); w.tabIndex = 0; }
    else { w.removeAttribute("role"); w.removeAttribute("tabindex"); }
  });
  regions(); addEventListener("resize", regions, { passive: true });
  d.fonts && d.fonts.ready.then(regions);

  // Glossary filter (diacritic-insensitive: "aire" matches "airë").
  const gf = $(".gloss-filter");
  if (gf) {
    gf.hidden = false;
    const q = $("input", gf), out = $("output", gf), rows = $$(".glossary > div"), secs = $$("section.letter");
    const fold = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    rows.forEach(x => { x.dataset.k = fold(x.textContent); });
    q.addEventListener("input", () => {
      const v = fold(q.value.trim()); let n = 0;
      rows.forEach(x => { const hit = !v || x.dataset.k.includes(v); x.hidden = !hit; n += hit; });
      secs.forEach(s => { s.hidden = !!v && !s.querySelector(".glossary > div:not([hidden])"); });
      out.textContent = v ? `${n} of ${rows.length} entries` : "";
    });
  }

  // Index: "Continue: Ch. 5 · 5.2 …".
  const cont = $(".continue");
  if (cont) {
    try {
      const last = JSON.parse(read("lastRead"));
      if (last && last.ch) {
        const a = $("a", cont);
        a.href = `eldamo-intro-quenya-${String(last.ch).padStart(2, "0")}.html#${last.id}`;
        a.textContent = `Continue: Ch. ${last.ch} · ${last.label}`;
        cont.hidden = false;
      }
    } catch (e) {}
  }
})();
