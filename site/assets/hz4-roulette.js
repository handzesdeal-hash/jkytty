/* HANDZES.BET — one full 3D roulette table, played like a real one.
   The Blender-rendered table is the board; the game's live wheel canvas sits in the table's wheel recess.
   Tap a number for a straight bet, its edge for a split, a corner for 4 numbers, the outside edge of a row
   for a street (or between two rows for a six line). Every bet goes through the game's own bet book
   (window.__rou), so payouts stay the game's: straight 36, split 18, street 12, corner 9, six 6, 2:1 3.
   After each spin a result card shows the number and the win, and two old-school display boards beside
   the table show the last numbers and the table's stats. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const LAYOUTS = {};
  const V = "61";
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const colorOf = (n) => (n === 0 ? "green" : REDS.has(n) ? "red" : "black");
  const CHIP = (v) => v >= 10000 ? "10k" : v >= 1000 ? "1k" : v >= 100 ? "100" : v >= 10 ? "10" : v >= 1 ? "1" : v >= 0.1 ? "01" : "001";
  const fmtAmt = (a) => a >= 1000 ? (a / 1000).toFixed(a % 1000 === 0 ? 0 : 1) + "K" : a >= 1 ? a.toFixed(a % 1 === 0 ? 0 : 2) : a.toFixed(2);
  const HKEY = "hz_rou_hist_v1";
  const loadHist = () => { try { return JSON.parse(localStorage.getItem(HKEY) || "[]").filter((n) => Number.isInteger(n) && n >= 0 && n <= 36); } catch (_) { return []; } };
  const saveHist = (h) => { try { localStorage.setItem(HKEY, JSON.stringify(h.slice(0, 100))); } catch (_) {} };

  async function load(mode) {
    if (!LAYOUTS[mode]) LAYOUTS[mode] = await (await fetch(`./assets/3d/table-${mode}.json?v=${V}`)).json();
    return LAYOUTS[mode];
  }

  /* ---------- seven-segment digits (old-school display) ---------- */
  const SEG = { a: "M3 1h8l-1.6 1.8H4.6z", b: "M11.6 1.6l.4 9.2-1.8 1.4-.2-8.8z", c: "M11.6 22.4l.4-9.2-1.8-1.4-.2 8.8z", d: "M3 23h8l-1.6-1.8H4.6z",
    e: "M2.4 22.4L2 13.2l1.8-1.4.2 8.8z", f: "M2.4 1.6L2 10.8l1.8 1.4.2-8.8z", g: "M3.2 12l1.4-1.1h4.8l1.4 1.1-1.4 1.1H4.6z" };
  const DIG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abfgcd"];
  function seg7(str, cls) {
    const ds = String(str).split("");
    return `<svg class="hzSeg ${cls || ""}" viewBox="0 0 ${ds.length * 15} 24" aria-label="${str}">` + ds.map((ch, i) => {
      const on = DIG[+ch] || "";
      return `<g transform="translate(${i * 15} 0) skewX(-6)">` + Object.entries(SEG).map(([k, d]) => `<path d="${d}" class="${on.includes(k) ? "on" : "off"}"/>`).join("") + "</g>";
    }).join("") + "</svg>";
  }

  async function build() {
    const layout = $("#view-roulette .rouLayout"), wrap = $("#view-roulette .rouWheelWrap"), panel = $("#view-roulette .rouTablePanel");
    if (!layout || !wrap || !panel || $("#rt3")) return;
    const box = document.createElement("div"); box.id = "rt3"; box.className = "rt3";
    box.innerHTML = `<div class="rt3Row"><aside class="rt3Board rt3Hist" aria-label="Last numbers"></aside>
      <div class="rt3Stage"><img class="rt3Bg" alt="Roulette table"/><div class="rt3Wheel"></div><div class="rt3Spots"></div><div class="rt3Chips"></div>
      <div class="rt3Result" aria-live="polite"></div></div>
      <aside class="rt3Board rt3Stats" aria-label="Table stats"></aside></div><div class="rt3Strip" aria-label="Last numbers"></div>`;
    layout.parentElement.insertBefore(box, layout);
    layout.classList.add("rt3-on");
    const stage = $(".rt3Stage", box), bg = $(".rt3Bg", box), wheelHold = $(".rt3Wheel", box), spotsEl = $(".rt3Spots", box), chipsEl = $(".rt3Chips", box);
    const resEl = $(".rt3Result", box), histEl = $(".rt3Hist", box), statsEl = $(".rt3Stats", box), stripEl = $(".rt3Strip", box);
    wheelHold.appendChild(wrap);
    box.appendChild(panel);
    const clear = $("#rouClearBtn");
    if (clear && !$("#rouUndoBtn")) {
      const u = document.createElement("button"); u.type = "button"; u.id = "rouUndoBtn"; u.className = clear.className; u.textContent = "Undo";
      u.addEventListener("click", () => window.__rou && window.__rou.undo()); clear.parentElement.insertBefore(u, clear);
    }

    // the amount box starts on the chip that is lit
    const act = $(".rouChipBtn.active"), amt = $("#rouBetAmt"); if (act && amt) amt.value = act.dataset.val;
    let mode = null, L = null, skin = "";   // skin "live-" = the live table's own felt
    const R = (key) => L && L.spots[key];
    const ctr = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
    const avg = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
    const clampTo = (r, p) => [Math.min(r[2], Math.max(r[0], p[0])), Math.min(r[3], Math.max(r[1], p[1]))];
    function outward() { const a = ctr(R("s_1")), b = ctr(R("s_2")); const dx = a[0] - b[0], dy = a[1] - b[1]; const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; }
    function streetPoint(row) {
      const r = R("s_" + (row * 3 - 2)), c = ctr(r), u = outward();
      return [c[0] + u[0] * (r[2] - r[0]) / 2, c[1] + u[1] * (r[3] - r[1]) / 2];
    }
    function posFor(key, bet) {
      if (R(key)) return ctr(R(key));
      const nums = bet.numbers.slice().sort((a, b) => a - b), z = R("s_0");
      const others = nums.filter((n) => n !== 0);
      if (bet.type === "six") return avg([streetPoint(Math.ceil(others[0] / 3)), streetPoint(Math.ceil(others[3] / 3))]);
      if (nums.includes(0)) {
        if (others.length === 3) return clampTo(z, streetPoint(1));
        return clampTo(z, avg(others.map((n) => ctr(R("s_" + n)))));
      }
      if (bet.type === "street") return streetPoint(Math.ceil(others[0] / 3));
      return avg(others.map((n) => ctr(R("s_" + n))));
    }

    // the live table draws other players' chips with the same positions
    window.__rt3 = { stage, posFor: (k, b) => (L ? posFor(k, b) : null), chipPx: () => parseFloat(chipsEl.style.getPropertyValue("--chip")) || 22,
      mode: () => mode, setSkin: (sk) => { skin = sk || ""; if (mode) bg.src = `./assets/3d/table-${skin}${mode}.webp?v=${V}`; } };
    function place(key, label, type, numbers) { if (window.__rou) window.__rou.place(key, label, type, numbers); }
    function tapNumber(px, py, fallbackKey) {
      const r1 = R("s_1"), cw = r1[2] - r1[0], ch = r1[3] - r1[1], mx = cw * 0.27, my = ch * 0.27;
      const touched = [];
      for (let n = 0; n <= 36; n++) {
        const r = R("s_" + n); if (!r) continue;
        if (px >= r[0] - mx && px <= r[2] + mx && py >= r[1] - my && py <= r[3] + my) touched.push(n);
      }
      const u = outward(); let outer = false;
      for (const n of touched) {
        if (n === 0 || n % 3 !== 1) continue;
        const r = R("s_" + n), c = ctr(r), hx = (r[2] - r[0]) / 2, hy = (r[3] - r[1]) / 2;
        const d = ((px - c[0]) * u[0]) / (hx || 1) + ((py - c[1]) * u[1]) / (hy || 1);
        if (d > 0.46) outer = true;
      }
      const nums = touched.filter((n) => n !== 0), hasZero = touched.includes(0);
      const rows = [...new Set(nums.map((n) => Math.ceil(n / 3)))].sort((a, b) => a - b);
      if (outer && rows.length) {
        if (hasZero && rows[0] === 1) return place("ff_0_1_2_3", "0-1-2-3", "corner", [0, 1, 2, 3]);
        if (rows.length === 1) { const r = rows[0]; return place("st_" + r, `Street ${r * 3 - 2}-${r * 3}`, "street", [r * 3 - 2, r * 3 - 1, r * 3]); }
        const r = rows[0]; return place("six_" + r, `Six ${r * 3 - 2}-${r * 3 + 3}`, "six", [r * 3 - 2, r * 3 - 1, r * 3, r * 3 + 1, r * 3 + 2, r * 3 + 3]);
      }
      if (hasZero && nums.length === 1) return place("sp_0_" + nums[0], "0/" + nums[0], "split", [0, nums[0]]);
      if (hasZero && nums.length === 2) return place("tr_0_" + nums.join("_"), "0/" + nums.join("/"), "street", [0, ...nums]);
      if (!hasZero && nums.length === 2) return place("sp_" + nums.join("_"), nums.join("/"), "split", nums);
      if (!hasZero && nums.length === 4) return place("co_" + nums.join("_"), nums.join("/"), "corner", nums);
      const k = touched.length === 1 ? "s_" + touched[0] : fallbackKey;
      const n = +k.slice(2); return place(k, String(n), "straight", [n]);
    }

    function renderChips() {
      if (!L || !window.__rou) return;
      const bets = window.__rou.bets(); const keys = Object.keys(bets).filter((k) => bets[k].amount > 0);
      const r1 = R("s_1"); const size = Math.max(16, Math.min(stage.clientWidth * (r1[2] - r1[0]) / 100, stage.clientHeight * (r1[3] - r1[1]) / 100) * 0.95);
      chipsEl.style.setProperty("--chip", size + "px");
      const have = new Map([...chipsEl.children].map((c) => [c.dataset.key, c]));
      for (const k of keys) {
        const b = bets[k], p = posFor(k, b); if (!p) continue;
        let el = have.get(k); have.delete(k);
        if (!el) { el = document.createElement("span"); el.className = "rt3Bet is-new"; el.dataset.key = k; chipsEl.appendChild(el); setTimeout(() => el.classList.remove("is-new"), 350); }
        const n = Math.min(4, 1 + Math.floor(Math.log10(Math.max(1, b.amount / 0.01)) / 1.2));
        el.style.left = p[0] + "%"; el.style.top = p[1] + "%"; el.style.setProperty("--stack", n);
        el.style.backgroundImage = `url("./assets/3d/chip-${CHIP(b.amount)}.webp?v=${V}")`;
        el.dataset.amt = fmtAmt(b.amount); el.title = `${b.label}: ${fmtAmt(b.amount)}`;
      }
      have.forEach((el) => el.remove());
    }

    let resT = 0;
    function showResult(d) {
      const c = colorOf(d.num), win = d.payout > 0;
      resEl.className = `rt3Result show ${c} ${win ? "win" : "lose"}`;
      resEl.innerHTML = `<div class="rt3ResNum">${d.num}</div><div class="rt3ResCol">${c.toUpperCase()}${d.num ? " · " + (d.num % 2 ? "ODD" : "EVEN") : ""}</div>
        <div class="rt3ResOut">${win ? "WIN +" + fmtAmt(Math.round((d.payout - d.bet) * 100) / 100) : "NO WIN"}</div>`;
      clearTimeout(resT); resT = setTimeout(() => resEl.classList.remove("show"), 3400);
    }

    let hist = loadHist();
    function renderBoards(flash) {
      const last = hist.slice(0, 11);
      histEl.innerHTML = `<div class="rt3BoardHd">LAST</div><div class="rt3Screen">` + (last.length ? last.map((n, i) => {
        const c = colorOf(n);
        return `<div class="rt3HRow ${c}${i === 0 ? " now" : ""}${i === 0 && flash ? " flash" : ""}">${seg7(n, c)}</div>`;
      }).join("") : `<div class="rt3Idle">NO<br>SPINS<br>YET</div>`) + `</div>`;
      const N = hist.slice(0, 100), tot = N.length || 1;
      const red = N.filter((n) => colorOf(n) === "red").length, blk = N.filter((n) => colorOf(n) === "black").length, zer = N.filter((n) => n === 0).length;
      const freq = {}; N.forEach((n) => (freq[n] = (freq[n] || 0) + 1));
      const hot = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => +n);
      const pct = (x) => Math.round((x / tot) * 100);
      statsEl.innerHTML = `<div class="rt3BoardHd">STATS</div><div class="rt3Screen">
        <div class="rt3Stat red"><span>RED</span>${seg7(String(pct(red)).padStart(2, "0"), "red")}<i>%</i></div>
        <div class="rt3Stat black"><span>BLK</span>${seg7(String(pct(blk)).padStart(2, "0"), "black")}<i>%</i></div>
        <div class="rt3Stat green"><span>ZERO</span>${seg7(String(Math.min(99, zer)).padStart(2, "0"), "green")}</div>
        <div class="rt3StatHot"><span>HOT</span>${hot.length ? hot.map((n) => `<b class="${colorOf(n)}">${seg7(n, colorOf(n))}</b>`).join("") : "<em>—</em>"}</div>
        <div class="rt3Spins"><span>SPINS</span>${seg7(String(Math.min(99, N.length)).padStart(2, "0"), "black")}</div></div>`;
      stripEl.innerHTML = hist.slice(0, 14).map((n, i) => `<span class="${colorOf(n)}${i === 0 ? " now" : ""}">${seg7(n, colorOf(n))}</span>`).join("") || `<em>Last numbers show here</em>`;
    }
    function fitBoards() {
      const side = (box.clientWidth - stage.clientWidth) / 2 - 8;
      box.classList.toggle("rt3-sides", side >= 44);
      box.style.setProperty("--side", Math.min(130, Math.max(0, side)) + "px");
    }

    async function apply() {
      if (box.clientWidth < 50) return;
      const want = box.clientWidth < 700 ? "port" : "land";
      if (want === mode) { renderChips(); fitBoards(); return; }
      mode = want;
      let lay;
      try { lay = await load(want); } catch (_) { mode = null; return; }
      if (mode !== want) return;
      L = lay;
      stage.style.aspectRatio = String(L.aspect);
      bg.src = `./assets/3d/table-${skin}${mode}.webp?v=${V}`;
      const [wx, wy, ww, wh] = L.wheel;
      Object.assign(wheelHold.style, { left: wx + "%", top: wy + "%", width: ww + "%", height: wh + "%" });
      Object.assign(resEl.style, { left: wx + ww / 2 + "%", top: wy + wh / 2 + "%" });
      spotsEl.innerHTML = "";
      for (const [key, [x0, y0, x1, y1]] of Object.entries(L.spots)) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "rt3Spot"; b.dataset.key = key;
        b.setAttribute("aria-label", key.startsWith("c2to1_") ? "Column " + key.slice(6) + " (2 to 1)" : key.replace("s_", "Number ").replace("doz_", "").replace("_", " "));
        Object.assign(b.style, { left: x0 - 0.06 + "%", top: y0 - 0.06 + "%", width: (x1 - x0) + 0.12 + "%", height: (y1 - y0) + 0.12 + "%" });
        b.addEventListener("click", (e) => {
          if (window.__rou && window.__rou.spinning()) return;
          const sr = stage.getBoundingClientRect();
          if (/^s_\d+$/.test(key)) tapNumber(((e.clientX - sr.left) / sr.width) * 100, ((e.clientY - sr.top) / sr.height) * 100, key);
          else if (key.startsWith("c2to1_")) { const c = +key.slice(6); place(key, "2 to 1 (col " + c + ")", "col", Array.from({ length: 12 }, (_, i) => i * 3 + c)); }
          else { const cell = [...document.querySelectorAll("#view-roulette .rouCell, #view-roulette .rouBottomCell")].find((x) => x._rouKey === key); if (cell) cell.click(); }
          pulse(b);
        });
        spotsEl.appendChild(b);
      }
      renderChips(); fitBoards();
      requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    }
    // a tap that lands exactly on a line between two boxes still counts
    spotsEl.addEventListener("click", (e) => {
      if (e.target !== spotsEl || !L || (window.__rou && window.__rou.spinning())) return;
      const sr = stage.getBoundingClientRect(), px = ((e.clientX - sr.left) / sr.width) * 100, py = ((e.clientY - sr.top) / sr.height) * 100;
      let best = null, bd = 1e9;
      for (let n = 0; n <= 36; n++) { const c = ctr(R("s_" + n)), d = Math.hypot(c[0] - px, c[1] - py); if (d < bd) { bd = d; best = "s_" + n; } }
      const r1 = R("s_1"); if (best && bd < Math.hypot(r1[2] - r1[0], r1[3] - r1[1])) tapNumber(px, py, best);
    });
    function pulse(b) { b.classList.remove("hit"); void b.offsetWidth; b.classList.add("hit"); }

    window.addEventListener("rou:bets", renderChips);
    window.addEventListener("rou:spin", () => { resEl.classList.remove("show"); box.classList.add("is-spinning"); });
    window.addEventListener("rou:result", (e) => {
      const d = e.detail || {}; box.classList.remove("is-spinning");
      if (!Number.isInteger(d.num)) return;
      hist.unshift(d.num); hist = hist.slice(0, 100); saveHist(hist);
      showResult(d); renderBoards(true);
    });
    new ResizeObserver(() => { apply(); setTimeout(apply, 200); }).observe(box);
    window.addEventListener("resize", () => apply());
    window.addEventListener("hashchange", () => setTimeout(apply, 50));
    const tick = setInterval(() => { if (mode && spotsEl.children.length) clearInterval(tick); else apply(); }, 600);
    renderBoards(false);
    await apply();
  }

  function init() {
    if ($("#view-roulette .rouLayout")) build();
    else setTimeout(init, 400);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
