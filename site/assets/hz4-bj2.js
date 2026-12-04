/* HANDZES.BET blackjack felt layer: real chips sit on the BET / PAIRS / BUST circles printed on the
   Blender table while a hand is running. Read-only: it only looks at window.__bjState(). */
(function () {
  "use strict";
  const V = "62";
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

  window.__bjOnRender = () => { place(); update(); };
  window.addEventListener("resize", place);
  const boot = () => { place(); update(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  void V;
})();
