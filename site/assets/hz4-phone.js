/* HANDZES.BET — phone shell: floating bottom bar (Menu, Games, Chat, Race, Rewards), a menu sheet with every
   page, swipe rows for games with working arrows, a tabbed wins table and a footer.
   Presentation only: every button just triggers the page's own navigation or chat. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const ICON = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    games: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
    race: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 3.6 7.6 8 12 8zm0 0s1.5-5 4-4.4S16.4 8 12 8z"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  const IC3 = { menu: "menu", games: "games", chat: "chat", race: "leaderboard", gift: "case" };   // Blender-rendered 3D icons
  const HAS3 = new Set(["home", "games", "leaderboard", "bets", "case", "cases", "trading", "admin", "sports", "dice", "mines", "plinko", "blackjack", "roulette", "slots"]);
  const img3 = (n) => `<img class="hzIc" src="./assets/3d/ic-${n}.webp?v=56" alt="" aria-hidden="true">`;
  const view = () => (location.hash.replace(/^#\/?/, "").split(/[/?]/)[0] || "home");
  const nav = (v) => { const b = document.querySelector(`.mobileNav .navBtn[data-view="${v}"]`); if (b) b.click(); else location.hash = "#/" + v; };

  /* ---------- bottom bar ---------- */
  function bottomBar() {
    if ($("#hzBar")) return;
    const bar = document.createElement("nav");
    bar.id = "hzBar"; bar.setAttribute("aria-label", "Main");
    const items = [["menu", "Menu", "menu"], ["games", "Games", "games"], ["chat", "Chat", "chat"], ["race", "Race", "leaderboard"], ["gift", "Rewards", "case"]];
    bar.innerHTML = items.map(([ic, label, v]) => `<button type="button" data-hz="${v}">${IC3[ic] ? img3(IC3[ic]) : svg(ic)}<span>${label}</span></button>`).join("");
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const v = b.dataset.hz;
      if (v === "menu") return toggleMenu();
      closeMenu();
      if (v === "chat") { if (document.body.classList.contains("chatOpen")) { const x = $("#chatCloseBtn"); if (x) x.click(); } else { const f = $("#chatFab"); if (f) f.click(); } mark(); return; }
      nav(v);
    });
    document.body.appendChild(bar);
  }
  function mark() {
    const v = view(), chat = document.body.classList.contains("chatOpen"), menu = document.body.classList.contains("hzMenuOpen");
    document.querySelectorAll("#hzBar button").forEach((b) => {
      const k = b.dataset.hz;
      b.classList.toggle("on", menu ? k === "menu" : chat ? k === "chat" : k === v || (k === "games" && ["games", "dice", "mines", "plinko", "blackjack", "roulette", "slots"].includes(v)));
    });
  }

  /* ---------- menu sheet: every page the site has, as tiles ---------- */
  function buildMenu() {
    if ($("#hzMenu")) return $("#hzMenu");
    const m = document.createElement("div");
    m.id = "hzMenu"; m.innerHTML = `<div class="hzMenuScrim"></div><div class="hzMenuSheet" role="dialog" aria-label="Menu"><div class="hzMenuGrip"></div><div class="hzMenuGrid"></div></div>`;
    document.body.appendChild(m);
    m.querySelector(".hzMenuScrim").addEventListener("click", closeMenu);
    return m;
  }
  function fillMenu() {
    const grid = $("#hzMenu .hzMenuGrid");
    const btns = [...document.querySelectorAll(".mobileNav .navBtn[data-view]")].filter((b) => getComputedStyle(b).display !== "none");
    const GROUPS = [["Games", ["home", "games", "dice", "mines", "plinko", "blackjack", "roulette", "slots", "sports"]], ["Rewards", ["case", "cases", "leaderboard"]], ["More", null]];
    const used = new Set();
    const tile = (b) => `<button type="button" data-v="${b.dataset.view}" class="${b.dataset.view === view() ? "on" : ""}">${HAS3.has(b.dataset.view) ? img3(b.dataset.view) : ""}<span>${b.textContent.trim()}</span></button>`;
    let html = "";
    for (const [title, views] of GROUPS) {
      const list = btns.filter((b) => (views ? views.includes(b.dataset.view) : !used.has(b.dataset.view)));
      list.forEach((b) => used.add(b.dataset.view));
      if (list.length) html += `<div class="hzMenuGroup"><h5>${title}</h5><div class="hzMenuGrid">${list.map(tile).join("")}</div></div>`;
    }
    if (document.getElementById("signOutBtn")) html += `<button type="button" class="hzMenuSignout" data-out="1">Sign out</button>`;
    grid.outerHTML = `<div class="hzMenuGrid hzMenuGroups">${html}</div>`;
    const root = $("#hzMenu .hzMenuGroups");
    root.querySelectorAll("button[data-v]").forEach((x) => x.addEventListener("click", () => { closeMenu(); nav(x.dataset.v); }));
    const out = root.querySelector("[data-out]"); if (out) out.addEventListener("click", () => { closeMenu(); document.getElementById("signOutBtn").click(); });
  }
  function toggleMenu() { buildMenu(); if (document.body.classList.contains("hzMenuOpen")) closeMenu(); else { fillMenu(); document.body.classList.add("hzMenuOpen"); mark(); } }
  function closeMenu() { document.body.classList.remove("hzMenuOpen"); mark(); }

  /* ---------- game rows: arrows scroll the row ---------- */
  function rows() {
    document.addEventListener("click", (e) => {
      const a = e.target.closest(".lxArrow[data-scroll]"); if (!a) return;
      const row = document.getElementById(a.dataset.scroll); if (!row) return;
      row.scrollBy({ left: (+a.dataset.dir || 1) * row.clientWidth * 0.8, behavior: "smooth" });
    });
  }

  /* ---------- wins table: Latest / Biggest / Mine ---------- */
  function winTabs() {
    const body = $("#lxWinsBody"); if (!body || $("#hzWinTabs")) return;
    const hd = body.closest(".lxPanel").querySelector(".lxPanelHd h3");
    const tabs = document.createElement("div");
    tabs.id = "hzWinTabs"; tabs.className = "hzTabs";
    tabs.innerHTML = `<button type="button" data-t="latest" class="on">Latest</button><button type="button" data-t="big">Biggest</button><button type="button" data-t="mine">Mine</button>`;
    hd.replaceWith(tabs);
    let mode = "latest";
    const num = (td) => parseFloat((td?.textContent || "").replace(/[^\d.-]/g, "")) || 0;
    const mo = new MutationObserver(() => { body.querySelectorAll("tr").forEach((r) => delete r.dataset.hzI); apply(); });
    const watch = () => mo.observe(body, { childList: true });
    function apply() {
      mo.disconnect();
      const rs = [...body.querySelectorAll("tr")].filter((r) => !r.querySelector(".lxEmpty"));
      rs.forEach((r, k) => { if (r.dataset.hzI == null) r.dataset.hzI = k; });
      const me = ($("#topUser")?.textContent || "").trim().toLowerCase();
      rs.forEach((r) => { r.style.display = mode === "mine" && r.cells[0].textContent.trim().toLowerCase() !== me ? "none" : ""; });
      const sorted = mode === "big" ? [...rs].sort((a, b) => num(b.cells[b.cells.length - 1]) - num(a.cells[a.cells.length - 1])) : [...rs].sort((a, b) => a.dataset.hzI - b.dataset.hzI);
      sorted.forEach((r) => body.appendChild(r));
      mo.takeRecords(); watch();
    }
    tabs.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      mode = b.dataset.t; tabs.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); apply();
    });
    watch();
  }

  /* ---------- footer ---------- */
  function footer() {
    const main = $("main.main"); if (!main || $("#hzFoot")) return;
    const f = document.createElement("footer");
    f.id = "hzFoot";
    const col = (h, links) => `<div><h4>${h}</h4>${links.map(([t, v]) => `<button type="button" data-v="${v}">${t}</button>`).join("")}</div>`;
    f.innerHTML = `<div class="hzFootCols">${col("Originals", [["Dice", "dice"], ["Mines", "mines"], ["Plinko", "plinko"], ["Blackjack", "blackjack"], ["Roulette", "roulette"]])}${col("Rewards", [["Daily case", "case"], ["Cases", "cases"], ["Monthly race", "leaderboard"]])}${col("Account", [["My bets", "bets"], ["All games", "games"], ["Sports", "sports"]])}</div>
      <div class="hzFootBase"><b>HANDZES<span>.BET</span></b><span>18+ · Play for fun, set yourself limits, take breaks.</span><span>© ${new Date().getFullYear()} HANDZES.BET</span></div>`;
    f.addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (b) { nav(b.dataset.v); scrollTo({ top: 0 }); } });
    main.appendChild(f);
  }

  /* ---------- banners: a big outlined word behind the art and a row of quick facts ---------- */
  function bannerExtras() {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const days = Math.max(0, Math.ceil((end - now) / 864e5));
    const INFO = {
      games: ["ORIGINALS", ["5 games", "Instant results", "Made in-house"]],
      slots: ["VOLEUR", ["6×5 grid", "Cascades", "Up to 10 000×"]],
      mines: ["MINES", ["Pick your bombs", "Cash out any time"]],
      plinko: ["PLINKO", ["Every slot pays", "Pick your risk"]],
      case: ["DAILY", ["Free every day", "Wager 10 a month"]],
      leaderboard: ["RACE", ["Prize on the 1st", `Ends in ${days}d`]],
    };
    document.querySelectorAll("#lxHero .lxSlide").forEach((sl) => {
      if (sl.querySelector(".hzBigWord")) return;
      const inf = INFO[sl.dataset.nav]; if (!inf) return;
      const w = document.createElement("div"); w.className = "hzBigWord"; w.setAttribute("aria-hidden", "true"); w.textContent = inf[0]; sl.prepend(w);
      const f = document.createElement("div"); f.className = "hzFacts"; f.innerHTML = inf[1].map((t) => `<span>${t}</span>`).join("");
      const sub = sl.querySelector(".lxSlideSub"); if (sub) sub.after(f);
      const beam = document.createElement("i"); beam.className = "hzBeam"; beam.setAttribute("aria-hidden", "true"); sl.appendChild(beam);
    });
  }

  function init() {
    bottomBar(); rows(); footer(); bannerExtras();
    const tryTabs = setInterval(() => { if ($("#lxWinsBody")) { winTabs(); clearInterval(tryTabs); } }, 500);
    addEventListener("hashchange", () => { closeMenu(); mark(); });
    new MutationObserver(mark).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    mark();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
