/* HANDZES.BET v4 — one full 3D roulette table.
   The Blender-rendered table is the board; the game's live wheel canvas sits in the table's wheel
   recess, and invisible click targets lie exactly over each rendered betting box. A click on the
   table clicks the game's own betting cell, so all bet rules, payouts and history stay the game's. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const LAYOUTS = {};
  const CHIP = (v) => v >= 10000 ? "10k" : v >= 1000 ? "1k" : v >= 100 ? "100" : v >= 10 ? "10" : v >= 1 ? "1" : v >= 0.1 ? "01" : "001";

  async function load(mode) {
    if (!LAYOUTS[mode]) LAYOUTS[mode] = await (await fetch(`./assets/3d/table-${mode}.json?v=46`)).json();
    return LAYOUTS[mode];
  }
  const cellFor = (key) => [...document.querySelectorAll("#view-roulette .rouCell, #view-roulette .rouBottomCell")].find((c) => c._rouKey === key);

  async function build() {
    const layout = $("#view-roulette .rouLayout"), wrap = $("#view-roulette .rouWheelWrap"), panel = $("#view-roulette .rouTablePanel");
    if (!layout || !wrap || !panel || $("#rt3")) return;
    const box = document.createElement("div"); box.id = "rt3"; box.className = "rt3";
    box.innerHTML = `<div class="rt3Stage"><img class="rt3Bg" alt="Roulette table"/><div class="rt3Wheel"></div><div class="rt3Spots"></div></div>`;
    layout.parentElement.insertBefore(box, layout);
    layout.classList.add("rt3-on");
    const stage = $(".rt3Stage", box), bg = $(".rt3Bg", box), wheelHold = $(".rt3Wheel", box), spotsEl = $(".rt3Spots", box);
    wheelHold.appendChild(wrap);               // the live wheel moves into the table
    box.appendChild(panel);                    // chips, amount, spin under the table

    let mode = null;
    async function apply() {
      if (box.clientWidth < 50) return;          // hidden view: wait until it is shown
      const want = box.clientWidth < 700 ? "port" : "land";
      if (want === mode) return; mode = want;
      let L;
      try { L = await load(want); } catch (_) { mode = null; return; }
      if (mode !== want) return;                 // a newer resize already chose the other layout
      stage.style.aspectRatio = String(L.aspect);
      bg.src = `./assets/3d/table-${mode}.webp?v=46`;
      const [wx, wy, ww, wh] = L.wheel;
      Object.assign(wheelHold.style, { left: wx + "%", top: wy + "%", width: ww + "%", height: wh + "%" });
      spotsEl.innerHTML = "";
      for (const [key, [x0, y0, x1, y1]] of Object.entries(L.spots)) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "rt3Spot"; b.dataset.key = key;
        b.setAttribute("aria-label", key.replace("s_", "Number ").replace("doz_", "").replace("_", " "));
        Object.assign(b.style, { left: x0 + "%", top: y0 + "%", width: (x1 - x0) + "%", height: (y1 - y0) + "%" });
        b.addEventListener("click", () => { const c = cellFor(key); if (c) { c.click(); pulse(b); } });
        spotsEl.appendChild(b);
      }
      mirror();
      requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));  // let the wheel redraw at its new size
    }
    function pulse(b) { b.classList.remove("hit"); void b.offsetWidth; b.classList.add("hit"); }
    // show the game's chips on the table
    function mirror() {
      spotsEl.querySelectorAll(".rt3Spot").forEach((b) => {
        const c = cellFor(b.dataset.key); const chip = c && c.querySelector(".rouBetChip");
        let m = b.querySelector(".rt3Chip");
        if (!chip) { if (m) m.remove(); return; }
        if (!m) { m = document.createElement("span"); m.className = "rt3Chip"; b.appendChild(m); }
        const t = chip.textContent.trim(); const v = parseFloat(t) * (/k$/i.test(t) ? 1000 : 1);
        m.textContent = t; m.style.backgroundImage = `url("./assets/3d/chip-${CHIP(v)}.webp")`;
      });
    }
    const grid = $("#view-roulette .rouGrid");
    if (grid) new MutationObserver(mirror).observe(grid, { childList: true, subtree: true, characterData: true });
    new ResizeObserver(() => { apply(); setTimeout(apply, 200); }).observe(box);
    window.addEventListener("resize", () => apply());
    window.addEventListener("hashchange", () => setTimeout(apply, 50));
    // safety net: the view may be built while hidden; keep trying until a layout is applied
    const tick = setInterval(() => { if (mode && spotsEl.children.length) clearInterval(tick); else apply(); }, 600);
    await apply();
  }

  function init() {
    if ($("#view-roulette .rouLayout")) build();
    else setTimeout(init, 400);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
