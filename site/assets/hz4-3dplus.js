/* HANDZES.BET — the Blender 3D icons, used everywhere: lobby filters, section and panel titles, every game
   page header, the wallet button, the footer. Plus a small tactile "tick" on phones that support it. */
(() => {
  "use strict";
  const V = "56";
  const img = (n, cls = "hzIc") => `<img class="${cls}" src="./assets/3d/ic-${n}.webp?v=${V}" alt="" aria-hidden="true" draggable="false">`;
  const VIEW_IC = { dice: "dice", mines: "mines", plinko: "plinko", blackjack: "blackjack", roulette: "roulette", slots: "slots", sports: "sports",
    leaderboard: "leaderboard", bets: "bets", case: "case", cases: "cases", trading: "trading", admin: "admin", games: "games" };
  const FILTER_IC = { all: "games", originals: "dice", table: "blackjack", slots: "slots", more: "cases" };

  function addIcon(el, name, where = "afterbegin") {
    if (!el || el.querySelector(":scope > .hzIc, :scope > .hzIcT")) return;
    el.insertAdjacentHTML(where, img(name, "hzIc hzIcT"));
    el.classList.add("hzHasIc");
  }
  function decorate() {
    // game and page headers
    Object.entries(VIEW_IC).forEach(([v, ic]) => addIcon(document.querySelector(`#view-${v} .sectionHd h3`), ic));
    // lobby filters
    document.querySelectorAll(".lxFilter[data-filter]").forEach((b) => FILTER_IC[b.dataset.filter] && addIcon(b, FILTER_IC[b.dataset.filter]));
    // lobby section heads and panels
    document.querySelectorAll("#view-home .secHead h3").forEach((h) => addIcon(h, /sport/i.test(h.textContent) ? "sports" : "games"));
    document.querySelectorAll("#view-home .lxPanelHd").forEach((h) => {
      const t = h.querySelector("h3, .hzTabs"); if (!t || h.querySelector(".hzIcT")) return;
      h.insertAdjacentHTML("afterbegin", img(/race/i.test(h.textContent) ? "leaderboard" : "trading", "hzIc hzIcT"));
    });
    // wallet button
    const w = document.getElementById("walletBtn");
    if (w && !w.querySelector(".hzIc")) { w.insertAdjacentHTML("afterbegin", img("wallet")); w.classList.add("hzHasIc"); }
    // case emojis become Blender renders
    const CASE3D = { "📦": "case-starter", "🎯": "case-hunter", "👻": "case-phantom", "💎": "gem" };
    document.querySelectorAll(".caseEmoji:not(.hz3dDone)").forEach((e) => {
      const k = CASE3D[(e.textContent || "").trim()]; if (!k) return;
      e.classList.add("hz3dDone"); e.innerHTML = `<img class="hzCase3d" src="./assets/3d/${k}.webp?v=59" alt="" draggable="false">`;
    });
    // footer columns
    const F = { Originals: "dice", Rewards: "case", Account: "bets" };
    document.querySelectorAll("#hzFoot h4").forEach((h) => F[h.textContent.trim()] && addIcon(h, F[h.textContent.trim()]));
  }
  // a tiny tactile tick on buttons (Android; iPhones ignore it)
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || !navigator.vibrate) return;
    if (e.target.closest && e.target.closest("button,.btn,.navBtn,.rt3Spot,.minesTile,.gTile")) { try { navigator.vibrate(7); } catch (_) {} }
  }, { passive: true });

  function init() {
    decorate();
    let t = 0;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(decorate, 300); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
