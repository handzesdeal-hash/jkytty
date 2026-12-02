/* HANDZES.BET v4 motion layer — "Joninės Night".
   Pure presentation: it only watches the page and adds motion. It never
   changes balances, bets or any data, and it switches itself off for
   players who ask the OS for reduced motion. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const num = (t) => { const n = parseFloat(String(t || "").replace(/[^\d.-]/g, "")); return Number.isFinite(n) ? n : null; };

  /* ---------- sparks: one canvas, confetti particles ---------- */
  let cvs, ctx, parts = [], raf = 0;
  const COLORS = ["#22D47E", "#3DE592", "#F5B941", "#FFFFFF", "#6E96FF"];
  function ensureCanvas() {
    if (cvs) return;
    cvs = document.createElement("canvas"); cvs.id = "hz4Sparks";
    document.body.appendChild(cvs); ctx = cvs.getContext("2d"); size();
    addEventListener("resize", size);
  }
  function size() { if (!cvs) return; const d = Math.min(devicePixelRatio || 1, 2); cvs.width = innerWidth * d; cvs.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  function burst(x, y, n = 28, power = 1) {
    if (reduce) return; ensureCanvas();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.1;
      const v = (2.5 + Math.random() * 5.5) * power;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 50 + Math.random() * 40, r: 1.2 + Math.random() * 2.4, c: COLORS[(Math.random() * COLORS.length) | 0] });
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function rain(n = 90) { // coins drifting down: a rain drop landing
    if (reduce) return; ensureCanvas();
    for (let i = 0; i < n; i++) parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .5, vx: (Math.random() - .5) * .6, vy: 2 + Math.random() * 3, life: 0, max: 140 + Math.random() * 80, r: 1.4 + Math.random() * 2.2, c: COLORS[(Math.random() * COLORS.length) | 0], fall: 1 });
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.life < p.max);
    for (const p of parts) {
      p.life++; p.x += p.vx; p.y += p.vy;
      if (p.fall) { p.vx += (Math.random() - .5) * .08; } else { p.vy += .16; p.vx *= .985; }
      const k = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, k);
      ctx.fillStyle = p.c; ctx.shadowColor = p.c; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + k * .4), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  function winBanner(amount, label) {
    if (reduce) return;
    const el = document.createElement("div"); el.className = "hz4-win";
    el.innerHTML = `<span>${label}</span><b>+${amount}</b>`;
    const back = document.createElement("div"); back.className = "hz4-winBack";
    document.body.appendChild(back); document.body.appendChild(el);
    setTimeout(() => { el.remove(); back.remove(); }, 2500);
    burst(innerWidth / 2, innerHeight * .28, 70, 1.4);
  }

  /* ---------- balance: count up, coal glows on wins ---------- */
  function watchBalance() {
    const el = $("#topPts"); if (!el) return;
    let last = num(el.textContent), animating = false, base = null, wins = [];
    const pill = $(".tbWallet");
    // the first values after sign-in are loading, not winning: arm after things settle
    let armed = false; const arm = () => setTimeout(() => (armed = true), 2500);
    const app = $("#app"); if (app) { if (app.classList.contains("show")) arm(); else new MutationObserver((r, o) => { if (app.classList.contains("show")) { arm(); o.disconnect(); } }).observe(app, { attributes: true }); }
    new MutationObserver(() => {
      if (animating) return;
      const now = num(el.textContent); if (now == null || last == null || !armed) { last = now; return; }
      const diff = +(now - last).toFixed(2);
      if (Math.abs(diff) < 0.005) return;
      const from = last; last = now;
      if (!pill) return;
      pill.classList.remove("hz4-up", "hz4-down");
      void pill.offsetWidth;
      if (diff > 0) {
        pill.classList.add("hz4-up");
        const r = el.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height / 2, Math.min(18 + diff * 2, 46), .8);
        // big win: compared with this session's typical stake movement
        wins.push(Math.abs(diff)); if (wins.length > 30) wins.shift();
        base = wins.slice().sort((a, b) => a - b)[Math.floor(wins.length / 2)] || diff;
        if (wins.length > 4 && diff >= Math.max(base * 8, 5)) winBanner(diff.toFixed(2), "BIG WIN");
        if (!reduce) countUp(el, from, now);
      } else {
        pill.classList.add("hz4-down");
      }
      setTimeout(() => pill.classList.remove("hz4-up", "hz4-down"), 1400);
    }).observe(el, { childList: true, characterData: true, subtree: true });

    function countUp(node, a, b) {
      const fmt = (v) => v.toFixed(2);
      const t0 = performance.now(), dur = Math.min(900, 300 + Math.abs(b - a) * 20);
      animating = true;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        node.textContent = fmt(a + (b - a) * e);
        if (k < 1) requestAnimationFrame(step); else { node.textContent = fmt(b); animating = false; node.classList.remove("hz4-flash"); void node.offsetWidth; node.classList.add("hz4-flash"); }
      };
      requestAnimationFrame(step);
    }
  }

  /* ---------- views: enter with one motion ---------- */
  function watchViews() {
    const views = [...document.querySelectorAll('section[id^="view-"]')];
    const shown = new WeakMap(views.map(v => [v, getComputedStyle(v).display !== "none"]));
    const mo = new MutationObserver((recs) => {
      for (const r of recs) {
        const v = r.target; const vis = v.style.display !== "none" && getComputedStyle(v).display !== "none";
        if (vis && !shown.get(v)) { v.classList.remove("hz4-enter"); void v.offsetWidth; v.classList.add("hz4-enter"); }
        shown.set(v, vis);
      }
    });
    views.forEach(v => mo.observe(v, { attributes: true, attributeFilter: ["style", "class"] }));
  }

  /* ---------- tiles: light follows the pointer ---------- */
  function tileLight() {
    if (reduce) return;
    document.addEventListener("pointermove", (e) => {
      const t = e.target.closest && e.target.closest(".gTile"); if (!t) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
      t.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
      // 3D tilt toward the pointer
      if (e.pointerType === "mouse") {
        const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        t.classList.add("hz4-tilt");
        t.style.transform = `translateY(-6px) rotateX(${(-y * 14).toFixed(2)}deg) rotateY(${(x * 16).toFixed(2)}deg)`;
      }
    }, { passive: true });
    document.addEventListener("pointerout", (e) => {
      const t = e.target.closest && e.target.closest(".gTile"); if (!t) return;
      if (e.relatedTarget && t.contains(e.relatedTarget)) return;
      t.classList.remove("hz4-tilt"); t.style.transform = "";
    }, { passive: true });
  }

  /* ---------- chat: rain and big wins become events ---------- */
  function watchChat() {
    const seen = new WeakSet();
    new MutationObserver((recs) => {
      for (const r of recs) for (const n of r.addedNodes) {
        if (!(n instanceof HTMLElement) || seen.has(n)) continue; seen.add(n);
        const t = n.textContent || "";
        if (/☔\s*Rain dropped!/.test(t) && n.closest && n.closest(".chatPanel, .chatBody, #chatList, .chatMsgs")) rain(110);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- level up ---------- */
  function watchLevel() {
    const el = $("#topLevel"); if (!el) return;
    let last = num(el.textContent);
    new MutationObserver(() => {
      const now = num(el.textContent);
      if (last != null && now != null && now > last) { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + 10, 40, 1); }
      last = now;
    }).observe(el, { childList: true, characterData: true, subtree: true });
  }


  /* ---------- horizontal rows scroll with a normal mouse wheel ---------- */
  function wheelRows() {
    const SEL = ".catRow,.mobileNavInner,.homeGamesGrid,.diceTabs,.rouChipBar,.tradingTabs,.casesFilters,.lxTicker";
    document.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const row = e.target.closest && e.target.closest(SEL); if (!row) return;
      if (row.scrollWidth <= row.clientWidth + 2) return;
      const atStart = row.scrollLeft <= 0 && e.deltaY < 0, atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1 && e.deltaY > 0;
      if (atStart || atEnd) return;
      row.scrollLeft += e.deltaY; e.preventDefault();
    }, { passive: false });
  }

  function init() { watchBalance(); watchViews(); tileLight(); watchChat(); watchLevel(); wheelRows(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.hz4 = { burst, rain, winBanner }; // for staff to preview effects from the console
})();
