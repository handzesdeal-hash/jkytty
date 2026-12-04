/* HANDZES.BET blackjack felt layer. Pick a chip, then tap BET, PAIRS or BUST on the Blender table to put it
   there (it adds to the bet boxes, so typing an amount also shows a chip). While a hand runs the chips show
   what is in play, read from window.__bjState(), and the table is locked. */
(function () {
  "use strict";
  const V = "68";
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
          `<img alt="" draggable="false" src="./assets/3d/chip-${chipKey(d)}.webp?v=61" style="--i:${i}">`).join("");
        el.querySelector("span").textContent = fmt(v);
      }
      if (!show) delete el.dataset.v;
    }
  }

  // the shoe: the deck element moves onto the felt and wears the Blender shoe; cards leave from its mouth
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
      row.innerHTML = CHIPS.map(([v, k]) => `<button type="button" class="bj2Chip hzNoSkin" role="radio" data-v="${v}" style="background-image:url('./assets/3d/chip-${k}.webp?v=61') !important" aria-label="${v} chip"></button>`).join("")
        + `<button type="button" class="bj2Clear">Clear</button><div class="bj2Hint">Pick a chip, then tap <b>BET</b>, <b>PAIRS</b> or <b>BUST</b> on the table</div>`;
      const strip = id === "bjStakeM" && inp.closest(".bjBetRow");   // phone: its own line above the bet strip
      if (strip) strip.insertAdjacentElement("beforebegin", row); else inp.insertAdjacentElement("afterend", row);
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

  // dealer cards follow the curve of the printed arcs (middle lowest, ends higher, fanned) so they sit above the gold text
  const REST = [-1.6, 1.1, -0.6, 1.5, -1.1, 0.7, -1.4, 0.9];
  function dealerArc() {
    const box = document.getElementById("bjDealerCards"); if (!box) return;
    const cards = [...box.children].filter((c) => c.classList.contains("bjCard"));
    const n = cards.length, mid = (n - 1) / 2, k = n > 5 ? 6 : 9, ang = n > 5 ? 3.2 : 4.5;
    cards.forEach((c, i) => {
      const d = i - mid;
      c.style.translate = `0 ${(-d * d * k).toFixed(1)}px`;
      c.style.rotate = `${(REST[i % 8] + d * ang).toFixed(2)}deg`;
    });
  }

  window.__bjOnRender = () => { shoe(); place(); update(); dealerArc(); chipRows(); chipLock(); if (document.getElementById("view-blackjack")?.offsetParent) preload(); };
  window.addEventListener("resize", place);
  const boot = () => { shoe(); place(); update(); chipRows(); chipLock(); };
  window.addEventListener("hashchange", () => { if (/blackjack/.test(location.hash)) preload(); });
  if (/blackjack/.test(location.hash)) preload();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  void V;
})();
