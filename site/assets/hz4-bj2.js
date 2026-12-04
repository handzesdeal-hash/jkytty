/* HANDZES.BET blackjack felt layer. Pick a chip, then tap BET, PAIRS or BUST on the Blender table to put it
   there (it adds to the bet boxes, so typing an amount also shows a chip). While a hand runs the chips show
   what is in play, read from window.__bjState(), and the table is locked. */
(function () {
  "use strict";
  const V = "77";
  // circle centres + widths on the rendered table, as a share of the picture (render_bj_table.py prints SPOTS)
  const SPOTS = {
    port: { bet: [50, 81.7, 18.5], pairs: [29.8, 77.9, 11.4], bust: [70.2, 77.9, 11.4] },
    land: { bet: [50, 82.3, 13.4], pairs: [32.4, 78.6, 8.3], bust: [67.6, 78.6, 8.3] },
  };
  const BOX = { bet: "bjStake", pairs: "bjSidePairs", bust: "bjSideBust" };
  const NAME = { bet: "Bet", pairs: "Perfect Pairs", bust: "Bust Out" };
  const chipKey = (v) => v >= 10000 ? "10k" : v >= 1000 ? "1k" : v >= 100 ? "100" : v >= 10 ? "10" : v >= 1 ? "1" : v >= 0.1 ? "01" : "001";
  const pile = (v) => {
    let c = Math.round(v * 100); const out = [];
    for (const d of [10000, 1000, 100, 10, 1, 0.1, 0.01]) { const dc = Math.round(d * 100); while (c >= dc && out.length < 6) { out.push(d); c -= dc; } }
    return out.length ? out : [v];
  };
  const fmt = (v) => (Math.round(v * 100) / 100).toFixed(2);
  const num = (id) => { const v = parseFloat(String(document.getElementById(id)?.value || "").replace(",", ".")); return Number.isFinite(v) && v > 0 ? v : 0; };
  const live = () => { const st = window.__bjState ? window.__bjState() : {}; return !!(st.active && !st.settled); };
  let layer = null, sel = 1;

  function ensure() {
    const stage = document.querySelector("#bjStage .bjArea"); if (!stage) return null;
    if (layer && layer.isConnected) return layer;
    layer = document.createElement("div"); layer.className = "bj2Spots";
    layer.innerHTML = ["bet", "pairs", "bust"].map((k) =>
      `<div class="bj2Spot" data-k="${k}" role="button" tabindex="0"><i class="bj2Stack"><b class="bj2Pile"></b><span></span></i></div>`).join("");
    stage.appendChild(layer);
    const tap = (el) => {
      if (!el || live()) return;
      const id = BOX[el.dataset.k], inp = document.getElementById(id); if (!inp) return;
      inp.value = fmt(num(id) + sel);
      inp.dispatchEvent(new Event("input", { bubbles: true }));   // keeps phone/desktop boxes in step; the balance cap runs here
      el.classList.remove("drop"); void el.offsetWidth; el.classList.add("drop");
      update();
    };
    layer.addEventListener("click", (e) => tap(e.target.closest(".bj2Spot")));
    layer.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(e.target.closest(".bj2Spot")); } });
    return layer;
  }

  function place() {
    const L = ensure(); if (!L) return;
    const mode = window.matchMedia("(max-width:700px)").matches ? "port" : "land";
    for (const el of L.children) {
      const [x, y, d] = SPOTS[mode][el.dataset.k];
      el.style.left = x + "%"; el.style.top = y + "%"; el.style.width = d + "%";
    }
  }

  function update() {
    const L = ensure(); if (!L) return;
    const st = window.__bjState ? window.__bjState() : {};
    const on = !!(st.active && !st.settled);
    L.classList.toggle("live", on);
    const vals = on
      ? { bet: (st.bets || []).reduce((a, b) => a + (+b || 0), 0) || st.stake || 0, pairs: st.pairs || 0, bust: st.bust || 0 }
      : { bet: num(BOX.bet), pairs: num(BOX.pairs), bust: num(BOX.bust) };
    for (const el of L.children) {
      const k = el.dataset.k, v = vals[k], show = v > 0;
      el.classList.toggle("on", show);
      el.setAttribute("aria-label", on ? `${NAME[k]}: ${fmt(v)}` : `Put a ${fmt(sel)} chip on ${NAME[k]}${show ? ` (now ${fmt(v)})` : ""}`);
      el.setAttribute("aria-disabled", on ? "true" : "false");
      if (show && el.dataset.v !== fmt(v)) {
        el.dataset.v = fmt(v);
        // a real pile: the amount broken into chips, biggest at the bottom, each one sitting on the one below
        el.querySelector(".bj2Pile").innerHTML = pile(v).map((d, i) =>
          `<img alt="" draggable="false" src="./assets/3d/chip-${chipKey(d)}.webp?v=71" style="--i:${i}">`).join("");
        el.querySelector("span").textContent = fmt(v);
      }
      if (!show) delete el.dataset.v;
    }
  }

  // the shoe: the deck element moves onto the felt and wears the Blender shoe; cards leave from its mouth
  // drifting smoke in the lamp beams: four Blender frames of the haze, crossfaded on a loop (CSS); added last in
  // the table so the nth-child lane rules are untouched, and drawn under everything else on the felt
  function smoke() {
    const area = document.querySelector("#view-blackjack .bjArea"); if (!area || area.querySelector(".bj2Smoke")) return;
    const d = document.createElement("div"); d.className = "bj2Smoke"; d.setAttribute("aria-hidden", "true");
    d.innerHTML = "<i></i><i></i><i></i><i></i>"; area.appendChild(d);
  }
  function shoe() {
    const area = document.querySelector("#bjStage .bjArea"), deck = document.getElementById("bjDeck");
    if (!area || !deck) return;
    if (deck.parentElement !== area) area.appendChild(deck);
    Object.assign(deck.dataset, { mx: "0.324", my: "0.733", rot: "28", cw: "0.3" });
    deck.title = "Shoe";
  }
  // fetch the 52 Blender card faces once, quietly, so the first deal never shows a blank card
  let preloaded = false;
  function preload() {
    if (preloaded) return; preloaded = true;
    const go = () => { for (const s of "SHDC") for (const r of ["A","2","3","4","5","6","7","8","9","10","J","Q","K"]) { const i = new Image(); i.decoding = "async"; i.src = `./assets/cards/${r}${s}.webp?v=67`; } };
    (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(go);
  }

  // the same Blender chips as roulette: pick one, then tap a circle on the table. Clear takes every chip back.
  const CHIPS = [["0.01", "001"], ["0.1", "01"], ["1", "1"], ["10", "10"], ["100", "100"], ["1000", "1k"], ["10000", "10k"]];
  function chipRows() {
    for (const id of ["bjStake", "bjStakeM"]) {
      const inp = document.getElementById(id); if (!inp || document.querySelector(`.bj2Chips[data-for="${id}"]`)) continue;
      const row = document.createElement("div"); row.className = "bj2Chips"; row.dataset.for = id; row.setAttribute("role", "radiogroup"); row.setAttribute("aria-label", "Pick a chip, then tap BET, PAIRS or BUST on the table");
      row.innerHTML = CHIPS.map(([v, k], i) => `<button type="button" class="bj2Chip hzNoSkin" role="radio" data-v="${v}" style="--k:${i - (CHIPS.length - 1) / 2};background-image:url('./assets/3d/chip-${k}.webp?v=71') !important" aria-label="${v} chip"></button>`).join("")
        + `<button type="button" class="bj2Clear">Clear</button>`;
      const rack = document.querySelector(`.bj2Dock.${id === "bjStakeM" ? "m" : "d"} .bj2Rack`);
      const strip = id === "bjStakeM" && inp.closest(".bjBetRow");   // phone: its own line above the bet strip
      if (rack) rack.appendChild(row); else if (strip) strip.insertAdjacentElement("beforebegin", row); else inp.insertAdjacentElement("afterend", row);
      row.addEventListener("click", (e) => {
        const btn = e.target.closest("button"); if (!btn || row.classList.contains("off")) return;
        if (btn.classList.contains("bj2Clear")) {
          for (const bid of Object.values(BOX)) { const i = document.getElementById(bid); if (i) { i.value = "0.00"; i.dispatchEvent(new Event("input", { bubbles: true })); } }
          update(); return;
        }
        sel = Number(btn.dataset.v); markSel();
        btn.classList.remove("hit"); void btn.offsetWidth; btn.classList.add("hit");
        update();
      });
    }
    markSel();
  }
  function markSel() {
    document.querySelectorAll(".bj2Chip").forEach((c) => { const on = Number(c.dataset.v) === sel; c.classList.toggle("sel", on); c.setAttribute("aria-checked", on ? "true" : "false"); });
  }
  function chipLock() {
    const off = live();
    document.querySelectorAll(".bj2Chips").forEach((r) => r.classList.toggle("off", off));
  }
  // typing an amount in any bet box puts the matching chip on the table straight away
  document.addEventListener("input", (e) => { const id = e.target && e.target.id; if (/^bj(Stake|SidePairs|SideBust)M?$/.test(id || "")) requestAnimationFrame(update); }, true);

  // dealer cards: one straight row in the gap between the chip tray and the gold text; with many cards they
  // overlap more instead of growing wider, so nothing printed on the felt gets covered
  function dealerArc() {
    const box = document.getElementById("bjDealerCards"); if (!box) return;
    const cards = [...box.children].filter((c) => c.classList.contains("bjCard"));
    box.dataset.n = String(cards.length);
    cards.forEach((c) => { c.style.translate = ""; c.style.rotate = ""; });
  }

  // ---- the bet dock: one tidy panel (chip rack, bet amount, side bets, total, Bet, actions). The game's own inputs and
  // buttons are MOVED in (same ids, same click handlers), only their look changes. "" = desktop panel, "M" = phone. ----
  const ICO = {
    Hit: '<path d="M12 5v14M5 12h14"/>',
    Stand: '<path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11m0-1V5a1.5 1.5 0 0 1 3 0v5m0-.5V6.5a1.5 1.5 0 0 1 3 0V13a6 6 0 0 1-6 6h-.5A5.5 5.5 0 0 1 4 14.5V11.5a1.5 1.5 0 0 1 3 0V13"/>',
    Double: '<rect x="4" y="7" width="10" height="13" rx="2"/><path d="M9 4h9a2 2 0 0 1 2 2v11"/>',
    Split: '<path d="M8 4v6a4 4 0 0 0 4 4 4 4 0 0 1 4 4v2M16 4v6a4 4 0 0 1-4 4M5 7l3-3 3 3M13 7l3-3 3 3"/>',
  };
  function dock(sfx) {
    const $ = (b) => document.getElementById(b + sfx);
    const host = document.querySelector(sfx ? "#view-blackjack .bjActionMobile" : "#view-blackjack .bjLeft");
    const stake = $("bjStake"), bet = $("bjBetBtn");
    if (!host || !stake || !bet || host.querySelector(".bj2Dock")) return;
    const d = document.createElement("div"); d.className = "bj2Dock " + (sfx ? "m" : "d");
    d.innerHTML = (sfx ? "" : `<div class="bj2Top"><div class="bj2Stat"><span>Balance</span><b class="bj2Bal"></b></div><div class="bj2Stat"><span>Shoe</span><b class="bj2Shoe"></b></div></div>`)
      + `<div class="bj2Rack"></div>
      <div class="bj2Amt"><div class="bj2AmtL"><span class="bj2Lbl">Bet</span><div class="bj2In"></div></div><div class="bj2Seg"></div></div>
      <div class="bj2Sides">
        <label class="bj2Side" data-k="pairs"><span class="bj2SideT">Perfect Pairs<em>up to 25:1</em></span><span class="bj2SideIn"></span></label>
        <label class="bj2Side" data-k="bust"><span class="bj2SideT">Bust Out<em>up to 250:1</em></span><span class="bj2SideIn"></span></label>
      </div>
      <div class="bj2Go"><div class="bj2Total"><span>Total bet</span><b>0.00</b></div><div class="bj2BetSlot"></div></div>
      <div class="bj2Acts"></div>`
      + (sfx ? "" : `<details class="bj2Rules"><summary>Side bet payouts</summary><div class="bj2RulesBody"></div></details>`);
    host.prepend(d);
    const q = (c) => d.querySelector(c);
    if (!sfx) {
      const bal = document.getElementById("bjBal"), gem = document.getElementById("bjGem"), sh = document.getElementById("bjShoe");
      if (bal) q(".bj2Bal").append(bal); if (gem) q(".bj2Bal").append(gem); if (sh) q(".bj2Shoe").append(sh);
      const pay = [...document.querySelectorAll("#view-blackjack .bjLeft .bjBlock .sub")].find((x) => /Perfect Pair pays/.test(x.textContent));
      if (pay) q(".bj2RulesBody").append(pay);
    }
    q(".bj2In").append(stake); stake.setAttribute("inputmode", "decimal"); stake.setAttribute("aria-label", "Bet amount");
    [["bjStakeMin", "Min"], ["bjStakeHalf", "½"], ["bjStakeDouble", "2×"], ["bjStakeMax", "Max"]].forEach(([b, t]) => {
      const el = $(b); if (el) { el.textContent = t; el.classList.add("hzNoSkin", "bj2SegB"); el.removeAttribute("style"); q(".bj2Seg").append(el); }
    });
    const pr = $("bjSidePairs"), bu = $("bjSideBust");
    if (pr) { q('[data-k="pairs"] .bj2SideIn').append(pr); pr.setAttribute("inputmode", "decimal"); pr.removeAttribute("style"); }
    if (bu) { q('[data-k="bust"] .bj2SideIn').append(bu); bu.setAttribute("inputmode", "decimal"); bu.removeAttribute("style"); }
    bet.classList.add("hzNoSkin", "bj2Bet"); q(".bj2BetSlot").append(bet);
    ["Hit", "Stand", "Double", "Split"].forEach((k) => {
      const b = $(`bj${k}Btn`); if (!b) return;
      b.classList.add("hzNoSkin", "bj2Act"); b.dataset.act = k.toLowerCase(); b.removeAttribute("style");
      if (!b.querySelector(".bj2Ico")) b.insertAdjacentHTML("afterbegin", `<svg class="bj2Ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`);
      q(".bj2Acts").append(b);
    });
    // what is left of the old layout is now empty: hide it
    if (sfx) host.querySelectorAll(":scope > .barLabel, :scope > .bjBetRow").forEach((x) => x.classList.add("bj2Old"));
    else host.querySelectorAll(":scope > .bjBlock").forEach((x, i) => { if (i < 2) x.classList.add("bj2Old"); });
    host.classList.add("bj2Host");
    total();
  }
  function total() {
    const t = num("bjStake") + num("bjSidePairs") + num("bjSideBust");
    document.querySelectorAll(".bj2Total b").forEach((b) => { b.textContent = fmt(t); });
  }
  document.addEventListener("input", (e) => { if (/^bj(Stake|SidePairs|SideBust)M?$/.test(e.target?.id || "")) requestAnimationFrame(total); }, true);
  // tapping a side-bet tile (not the box itself) focuses its box
  document.addEventListener("click", (e) => { const t = e.target.closest?.(".bj2Side"); if (t && e.target.tagName !== "INPUT") t.querySelector("input")?.focus(); });

  window.__bjOnRender = () => { smoke(); shoe(); dock(""); dock("M"); place(); update(); dealerArc(); chipRows(); total(); chipLock(); if (document.getElementById("view-blackjack")?.offsetParent) preload(); };
  window.addEventListener("resize", place);
  const boot = () => { smoke(); shoe(); dock(""); dock("M"); place(); update(); chipRows(); chipLock(); };
  window.addEventListener("hashchange", () => { if (/blackjack/.test(location.hash)) preload(); });
  if (/blackjack/.test(location.hash)) preload();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  void V;
})();
