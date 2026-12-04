/* HANDZES.BET blackjack felt layer: real chips sit on the BET / PAIRS / BUST circles printed on the
   Blender table while a hand is running. Read-only: it only looks at window.__bjState(). */
(function () {
  "use strict";
  const V = "63";
  // circle centres on the rendered table, as a share of the picture (render_bj_table.py)
  const SPOTS = {
    port: { bet: [50, 85.8, 14.9], pairs: [33.5, 82.6, 9.3], bust: [66.5, 82.6, 9.3] },
    land: { bet: [50, 84.0, 10.7], pairs: [35.8, 80.8, 6.7], bust: [64.2, 80.8, 6.7] },
  };
  const chipKey = (v) => v >= 10000 ? "10k" : v >= 1000 ? "1k" : v >= 100 ? "100" : v >= 10 ? "10" : v >= 1 ? "1" : v >= 0.1 ? "01" : "001";
  const fmt = (v) => (Math.round(v * 100) / 100).toFixed(2);
  let layer = null;

  function ensure() {
    const stage = document.querySelector("#bjStage .bjArea"); if (!stage) return null;
    if (layer && layer.isConnected) return layer;
    layer = document.createElement("div"); layer.className = "bj2Spots"; layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = ["bet", "pairs", "bust"].map((k) =>
      `<div class="bj2Spot" data-k="${k}"><img alt="" draggable="false"><span></span></div>`).join("");
    stage.appendChild(layer);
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
    const L = ensure(); if (!L || !window.__bjState) return;
    const st = window.__bjState();
    const on = st.active && !st.settled;
    const vals = { bet: (st.bets || []).reduce((a, b) => a + (+b || 0), 0) || st.stake || 0, pairs: st.pairs || 0, bust: st.bust || 0 };
    for (const el of L.children) {
      const v = vals[el.dataset.k], show = on && v > 0;
      el.classList.toggle("on", show);
      if (show) {
        const img = el.querySelector("img"), src = `./assets/3d/chip-${chipKey(v)}.webp?v=61`;
        if (img.getAttribute("src") !== src) img.setAttribute("src", src);
        el.querySelector("span").textContent = fmt(v);
      }
    }
  }

  // the shoe: the deck element moves onto the felt and wears the Blender shoe; cards leave from its mouth
  function shoe() {
    const area = document.querySelector("#bjStage .bjArea"), deck = document.getElementById("bjDeck");
    if (!area || !deck) return;
    if (deck.parentElement !== area) area.appendChild(deck);
    Object.assign(deck.dataset, { mx: "0.283", my: "0.741", rot: "28", cw: "0.3" });
    deck.title = "Shoe";
  }
  // fetch the 52 Blender card faces once, quietly, so the first deal never shows a blank card
  let preloaded = false;
  function preload() {
    if (preloaded) return; preloaded = true;
    const go = () => { for (const s of "SHDC") for (const r of ["A","2","3","4","5","6","7","8","9","10","J","Q","K"]) { const i = new Image(); i.decoding = "async"; i.src = `./assets/cards/${r}${s}.webp?v=63`; } };
    (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(go);
  }

  window.__bjOnRender = () => { shoe(); place(); update(); if (document.getElementById("view-blackjack")?.offsetParent) preload(); };
  window.addEventListener("resize", place);
  const boot = () => { shoe(); place(); update(); };
  window.addEventListener("hashchange", () => { if (/blackjack/.test(location.hash)) preload(); });
  if (/blackjack/.test(location.hash)) preload();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  void V;
})();
