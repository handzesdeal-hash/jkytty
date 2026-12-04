/* RACE — the monthly race as a show: aurora sky, the prize big, a live countdown, a lit podium with
   Blender trophies, the full ranking and a "your position" bar that stays in view. The home race card
   gets the same podium in a smaller size. Read only: it reads profiles like the old board did. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const fmt = (n) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/,/g, " ");
  const sb = () => window.__hzSb;
  const monthKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const monthName = () => new Date().toLocaleString("en-US", { month: "long" });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const HUES = [265, 290, 220, 320, 200, 250, 340];
  const hue = (s) => HUES[[...String(s || "?")].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];

  function ava(p, cls = "hzRAva") {
    const u = p && p.avatar_url && /^https?:|^data:/.test(p.avatar_url) ? p.avatar_url : null;
    if (u) return `<span class="${cls}" style="background-image:url('${esc(u)}')"></span>`;
    const n = (p && p.display_name) || "?";
    return `<span class="${cls} ltr" style="--h:${hue(n)}">${esc(n[0].toUpperCase())}</span>`;
  }
  // the prize comes from the page's own race text (index.html .lbHero p): the pool in <b>, the split per place in data-split
  function prizeText() { const b = $("#view-leaderboard .lbHero p b"); return ((b && b.textContent) || "").replace(/^\+/, "").trim(); }
  function prizeSplit() { const p = $("#view-leaderboard .lbHero p[data-split]"); return p ? p.dataset.split.split(",").map(Number).filter((x) => x > 0) : []; }
  const fmt0 = (n) => Math.round(Number(n || 0)).toLocaleString("en-US").replace(/,/g, " ");
  // money as 10,000$ / 62,801.82$
  const usd0 = (n) => Math.round(Number(n || 0)).toLocaleString("en-US") + "$";
  const usd2 = (n) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "$";
  // the podium headline is the prize that place wins; what they wagered sits underneath
  const podAmt = (p, n) => {
    const v = prizeSplit()[n - 1];
    return v ? `<div class="hzPAmt" data-v="${v}" data-usd="1">${usd0(v)}</div><div class="hzPLbl">Wagered</div><div class="hzPWag">${usd2(p.month_wager)}</div>`
      : `<div class="hzPAmt" data-v="${Number(p.month_wager) || 0}">${fmt(p.month_wager)}</div><div class="hzPLbl">Wagered</div>`;
  };

  /* ---------- data, shared by both views, refreshed at most every 30 s ---------- */
  let cache = null, at = 0, busy = null, meId = null, me = null, players = 0;
  // ranks from the last visit, so the list can show who moved up or down
  const RK = "hzRaceRanks:" + monthKey();
  let prevRanks = null;
  try { prevRanks = JSON.parse(localStorage.getItem(RK) || "null"); } catch (_) { }
  function saveRanks(rows) { try { const m = {}; rows.forEach((r, i) => { m[r.id] = i + 1; }); localStorage.setItem(RK, JSON.stringify(m)); } catch (_) { } }
  async function load(force) {
    if (!force && cache && Date.now() - at < 30000) return cache;
    if (busy) return busy;
    busy = (async () => {
      try {
        const { data, error } = await sb().from("profiles").select("id,display_name,month_wager,avatar_url,is_public")
          .eq("month_key", monthKey()).gt("month_wager", 0).order("month_wager", { ascending: false }).limit(50);
        if (error) throw error;
        cache = (data || []).map((p) => ({ ...p, display_name: p.is_public === false ? "Hidden player" : (p.display_name || "Player") }));
        at = Date.now();
        try {
          const { count } = await sb().from("profiles").select("id", { count: "exact", head: true }).eq("month_key", monthKey()).gt("month_wager", 0);
          players = count || cache.length;
        } catch (_) { players = cache.length; }
        try {
          const { data: s } = await sb().auth.getSession(); meId = s?.session?.user?.id || null;
          me = null;
          if (meId) {
            const i = cache.findIndex((p) => p.id === meId);
            if (i >= 0) me = { rank: i + 1, wager: cache[i].month_wager };
            else {
              const { data: mine } = await sb().from("profiles").select("month_wager,month_key,display_name").eq("id", meId).maybeSingle();
              const w = mine && mine.month_key === monthKey() ? Number(mine.month_wager || 0) : 0;
              let rank = null;
              if (w > 0) {
                const { count } = await sb().from("profiles").select("id", { count: "exact", head: true }).eq("month_key", monthKey()).gt("month_wager", w);
                rank = (count || 0) + 1;
              }
              me = { rank, wager: w };
            }
          }
        } catch (_) { }
      } catch (e) { console.warn("race load", e); }
      busy = null; return cache;
    })();
    return busy;
  }

  /* ---------- podium ---------- */
  function podium(rows, compact) {
    const order = [[rows[1], 2], [rows[0], 1], [rows[2], 3]];
    return `<div class="hzPod${compact ? " compact" : ""}">` + order.map(([p, n]) => `
      <div class="hzPill p${n}" style="--d:${[1, 0, 2][[2, 1, 3].indexOf(n)] * 140}ms">
        <div class="hzTroWrap">${n === 1 ? '<i class="hzRays"></i><i class="hzSpark s1"></i><i class="hzSpark s2"></i><i class="hzSpark s3"></i><i class="hzSpark s4"></i>' : ""}<i class="hzHalo"></i>
          <img class="hzTro" src="./assets/3d/trophy-${n}.webp?v=4" alt="Place ${n}" draggable="false"></div>
        <div class="hzLid"></div>
        <div class="hzCol">
          ${p ? `${ava(p)}<div class="hzPN">${esc(p.display_name)}</div>
            ${podAmt(p, n)}`
          : `<span class="hzRAva empty">?</span><div class="hzPN dim">Open spot</div><div class="hzPLbl">Wager to take it</div>`}
        </div>
      </div>`).join("") + `</div>`;
  }

  /* ---------- race page ---------- */
  function countUp(el, to, whole) {
    if (!el || el.dataset.done === String(to)) return;
    el.dataset.done = String(to);
    const f = typeof whole === "function" ? whole : whole ? fmt0 : fmt;
    if (reduce) { el.textContent = f(to); return; }
    const t0 = performance.now(), dur = 1300;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = f(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  // the Blender aurora, rendered as a seamless loop; phones that ask for less motion or data keep the still picture
  function bgVideo() {
    const saver = navigator.connection && navigator.connection.saveData;
    if (reduce || saver) return "";
    return `<video class="hzBgVid" muted loop playsinline autoplay preload="auto" poster="./assets/3d/race-aurora-2.webp?v=2" disablepictureinpicture>
      <source src="./assets/3d/race-aurora.mp4?v=3" type="video/mp4"><source src="./assets/3d/race-aurora.webm?v=3" type="video/webm"></video>`;
  }
  function keepPlaying(vid, box) {
    vid.muted = true; vid.loop = true;
    vid.addEventListener("playing", () => { vid.classList.add("on"); box.classList.add("vidOn"); }, { once: true });
    vid.addEventListener("ended", () => { vid.currentTime = 0; vid.play().catch(() => { }); });
    let lastT = -1, stuck = 0;
    setInterval(() => {
      const on = !!box.offsetParent && !document.hidden;
      if (!on) { if (!vid.paused) vid.pause(); lastT = -1; return; }
      if (vid.paused) { vid.play().catch(() => { }); return; }
      if (vid.currentTime === lastT) { if (++stuck >= 2) { stuck = 0; vid.currentTime = 0; vid.play().catch(() => { }); } } else stuck = 0;
      lastT = vid.currentTime;
    }, 1000);
  }
  // Sky show: Blender-rendered firework bursts and Blender shooting stars, drawn on one canvas over the sky.
  // Both come 1, 2 or 3 at a time, a split second apart, at random spots. Paused when the page is hidden.
  const FW = [{ n: "peony", f: 40 }, { n: "chrys", f: 44 }, { n: "willow", f: 48, big: 1.12 }, { n: "ring", f: 36 }, { n: "palm", f: 44 }];
  const FW_CELL = 320, FW_COLS = 8, FW_FPS = 24;
  const MET_W = 512, MET_H = 64, MET_N = 6;
  function fireworks(cv, root) {
    if (!cv) return;
    const g = cv.getContext("2d"); let W = 0, H = 0; const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = () => { const r = cv.getBoundingClientRect(); if (!r.width) return false;
      if (Math.round(r.width) !== W || Math.round(r.height) !== H) { W = Math.round(r.width); H = Math.round(r.height); cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); } return true; };
    // sheets load after the page is up, so they never slow the first paint;
    // 3 of the 5 kinds per visit keeps the download and phone memory small, and every visit looks a bit different
    const pick = FW.slice().sort(() => Math.random() - .5).slice(0, 3);
    let met = null;
    setTimeout(() => {
      pick.forEach((t) => { const im = new Image(); im.decoding = "async"; im.onload = () => { t.img = im; }; im.src = `./assets/3d/fw-${t.n}.webp?v=2`; });
      const m = new Image(); m.decoding = "async"; m.onload = () => { met = m; }; m.src = "./assets/3d/meteor.webp?v=1";
    }, 1200);
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pickCount = () => { const r = Math.random(); return r < .3 ? 1 : r < .7 ? 2 : 3; };
    // gaps like real random events: mostly short, sometimes a longer pause, never on a fixed beat;
    // fireworks and shooting stars each run on their own clock, so stars also cross a quiet sky
    const gap = (min, mean, max) => Math.min(max, min - Math.log(1 - Math.random()) * mean);
    const starCount = () => { const r = Math.random(); return r < .5 ? 1 : r < .82 ? 2 : 3; };
    const rockets = [], bursts = [], stars = [];
    if (location.search.includes("fwdebug")) window.__hzFw = { rockets, bursts, stars };
    let nextFw = 1.4, nextStar = rnd(.4, 1.6), t = 0, last = 0, raf = 0;
    function show() {
      const ready = FW.filter((x) => x.img); if (!ready.length) return;
      const n = pickCount(), used = []; let at = t;
      for (let i = 0; i < n; i++) {
        let x, tries = 0;
        do { x = rnd(.1, .9) * W; tries++; } while (used.some((u) => Math.abs(u - x) < W * .2) && tries < 10);
        used.push(x);
        const type = ready[(Math.random() * ready.length) | 0];
        // like a real show: the next shell leaves the tube a beat after the last one
        rockets.push({ x, y: H + 6, x0: x, ty: rnd(.18, .5) * H, at, dur: rnd(.75, 1.05), type, D: rnd(118, 162) * (type.big || 1), wob: rnd(-8, 8) });
        at += rnd(.18, .55);
      }
    }
    function starGroup() {
      const n = starCount(), dir = Math.random() < .65 ? -1 : 1, ang = rnd(.32, .58);
      const vx = dir * Math.cos(ang), vy = Math.sin(ang);
      const bx = (dir < 0 ? rnd(.4, 1.0) : rnd(0, .6)) * W, by = rnd(.03, .4) * H;
      let delay = 0;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * rnd(30, 55);
        stars.push({ x: bx - vy * off * dir + rnd(-14, 14), y: by + vx * off * dir + rnd(-10, 10), vx, vy: vy + rnd(-.03, .03),
          sp: rnd(300, 440), len: rnd(70, 115), life: rnd(.9, 1.3), age: -delay, v: (Math.random() * MET_N) | 0 });
        delay += rnd(.12, .5);
      }
    }
    function frame(now) {
      raf = 0;
      if (!root.offsetParent || document.hidden || !size()) { last = 0; return; }
      const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; t += dt;
      g.clearRect(0, 0, W, H);
      if ((nextFw -= dt) <= 0) { if (rockets.length + bursts.length < 5) show(); nextFw = gap(.9, 2.3, 7); }
      if (met && (nextStar -= dt) <= 0) { starGroup(); nextStar = gap(.35, 1.25, 5); }
      g.globalCompositeOperation = "lighter";
      // shooting stars: the Blender streak, turned to its direction, fading in and out as it crosses
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i]; s.age += dt; if (s.age < 0) continue; if (s.age > s.life) { stars.splice(i, 1); continue; }
        const k = s.age / s.life, al = Math.min(1, k * 5) * Math.min(1, (1 - k) * 2.5);
        const hx = s.x + s.vx * s.sp * s.age, hy = s.y + s.vy * s.sp * s.age, L = s.len * (0.35 + 0.65 * Math.min(1, k * 3));
        g.save(); g.globalAlpha = al; g.translate(hx, hy); g.rotate(Math.atan2(s.vy, s.vx));
        const vv = (s.v + ((s.age * 14) | 0)) % MET_N;            // swap variants so the fragments twinkle
        g.drawImage(met, 0, vv * MET_H, MET_W, MET_H, -L * (MET_W - 20) / MET_W, -L * MET_H / MET_W, L, L * MET_H / MET_W);
        g.restore();
      }
      // rockets climb with a sparkling trail, then burst
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i], k = (t - r.at) / r.dur; if (k < 0) continue;
        if (k >= 1) { bursts.push({ x: r.x, y: r.ty, type: r.type, D: r.D, t0: t }); rockets.splice(i, 1); continue; }
        const e = 1 - (1 - k) ** 2.2, y = r.y + (r.ty - r.y) * e, x = r.x0 + r.wob * k;
        const gr = g.createLinearGradient(x, y, x - r.wob * .2, y + 40);
        gr.addColorStop(0, "rgba(255,240,220,.9)"); gr.addColorStop(1, "rgba(255,190,140,0)");
        g.strokeStyle = gr; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - r.wob * .2, y + 40); g.stroke();
        if (Math.random() < .6) { g.fillStyle = "rgba(255,225,190,.75)"; g.fillRect(x + rnd(-3, 3), y + rnd(8, 34), 1.3, 1.3); }
      }
      // bursts: blend between neighbouring Blender frames so the 24 fps render plays smoothly at any refresh rate,
      // and fade the last quarter all the way to nothing
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i], ft = (t - b.t0) * FW_FPS, n = b.type.f;
        if (ft >= n - 1) { bursts.splice(i, 1); continue; }
        const f0 = Math.floor(ft), fr = ft - f0;
        const pop = ft < 5 ? .3 + ft * .14 : 1;
        const tail = Math.min(1, Math.max(0, (n - 1 - ft) / (n * .28)));
        const env = pop * tail * tail;
        const x = b.x - b.D / 2, y = b.y - b.D / 2;
        for (const [fi, wgt] of [[f0, 1 - fr], [f0 + 1, fr]]) {
          if (wgt <= .01) continue;
          g.globalAlpha = env * wgt;
          g.drawImage(b.type.img, (fi % FW_COLS) * FW_CELL, Math.floor(fi / FW_COLS) * FW_CELL, FW_CELL, FW_CELL, x, y, b.D, b.D);
        }
        g.globalAlpha = 1;
      }
      g.globalCompositeOperation = "source-over";
      raf = requestAnimationFrame(frame);
    }
    setInterval(() => { if (!raf && root.offsetParent && !document.hidden) raf = requestAnimationFrame(frame); }, 800);
  }
  /* ---------- countdown: rolling digit tiles, updated exactly on the second ---------- */
  const UNITS = ["Days", "Hours", "Minutes", "Seconds"];
  function clockHTML() {
    return `<div class="hzClock" role="timer" aria-label="Race ends in">${UNITS.map((l, i) =>
      `${i ? '<b class="sep" aria-hidden="true"><i></i><i></i></b>' : ""}<div class="u${i === 3 ? " sec" : ""}"><div class="dg"><span class="d"></span><span class="d"></span></div><em>${l}</em></div>`).join("")}</div>`;
  }
  function clock(el) {
    if (!el) return;
    const digits = [...el.querySelectorAll(".d")], seps = [...el.querySelectorAll(".sep")];
    const left = () => {
      const now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + 1, 1), ms = Math.max(0, end - now);
      return [Math.floor(ms / 864e5), Math.floor(ms / 36e5) % 24, Math.floor(ms / 6e4) % 60, Math.floor(ms / 1e3) % 60];
    };
    let first = true;
    function paint() {
      const str = left().map((v) => String(Math.min(99, v)).padStart(2, "0")).join("");
      const live = !first && !reduce && !!el.offsetParent && !document.hidden;
      digits.forEach((d, i) => {
        const nv = str[i], cur = d.dataset.v;
        if (cur === nv) return;
        d.dataset.v = nv;
        const still = (v) => `<span class="h up"><i>${v}</i></span><span class="h lo"><i>${v}</i></span>`;
        if (!live || cur === undefined) { d.innerHTML = still(nv); return; }
        // the old digit drops out as the new one drops in, in the same frame the number changes
        // split-flap: the top half of the old card folds down over the middle, then the new card's
        // bottom half swings down into place; behind them the new top and the old bottom wait
        d.innerHTML = `<span class="h up"><i>${nv}</i></span><span class="h lo"><i>${cur}</i></span>`
          + `<span class="h up f1"><i>${cur}</i></span><span class="h lo f2"><i>${nv}</i></span>`;
        clearTimeout(d._t); d._t = setTimeout(() => { if (d.dataset.v === nv) d.innerHTML = still(nv); }, 620);
      });
      if (live) seps.forEach((s) => { s.classList.remove("blink"); void s.offsetWidth; s.classList.add("blink"); });
      first = false;
      // wake again just after the next whole second, so every change lands on the real tick
      setTimeout(paint, 1000 - (Date.now() % 1000) + 8);
    }
    paint();
  }
  /* ---------- last 24 hours board (server keeps an hourly wager tally, see race-24h.sql) ---------- */
  let dayAt = 0, dayBusy = false;
  async function loadDay(force) {
    const list = $("#hzRace .hzDayRows"); if (!list || !sb() || dayBusy) return;
    if (!force && Date.now() - dayAt < 25000) return;
    dayBusy = true;
    try {
      const { data, error } = await sb().rpc("race_24h", { lim: 50 });
      if (error) throw error;
      dayAt = Date.now();
      const rows = (data || []).map((p) => ({ ...p, display_name: p.is_public === false ? "Hidden player" : (p.display_name || "Player") }));
      list.innerHTML = rows.length ? rows.map((p, k) => `<li class="${p.id === meId ? "me" : ""}" style="--i:${Math.min(k, 12)}"><span class="r">${k + 1}</span>
        <span class="n">${ava(p, "hzRAva sm")}<span class="nw"><em>${esc(p.display_name)}</em></span></span>
        <span class="w">${usd2(p.wager)}</span></li>`).join("")
        : `<li class="hzDayMsg"><b>Nobody has wagered in the last 24 hours</b><span>Your next bet puts you on this board.</span></li>`;
    } catch (e) {
      console.warn("race 24h", e);
      list.innerHTML = `<li class="hzDayMsg"><b>The 24 hour board is not available right now</b><span>Try again in a moment.</span></li>`;
    }
    dayBusy = false;
  }
  function buildPage() {
    const view = $("#view-leaderboard"); if (!view) return null;
    let root = $("#hzRace", view);
    if (!root) {
      view.classList.add("hzRaceOn");
      root = document.createElement("div"); root.id = "hzRace";
      root.innerHTML = `
        <div class="hzRHero">
          <div class="hzSky" aria-hidden="true">${bgVideo()}<i class="shim"></i><i class="stars"></i></div>${reduce ? "" : `<canvas class="hzFw" aria-hidden="true"></canvas>`}
          <div class="hzRTitle"></div>
          <div class="hzRBig"><span>0</span></div>
          <div class="hzREnds">Ends in</div>${clockHTML()}
          <div class="hzRPod"></div>
        </div>
        <div class="hzRTabs" role="tablist"><button type="button" class="hzNoSkin on" data-t="month" role="tab">This month</button><button type="button" class="hzNoSkin" data-t="day" role="tab">Last 24 hours</button><i></i></div>
        <div class="hzRList">
          <div class="hzRHead"><span>#</span><span>Player</span><span>Wagered</span><span>Prize</span></div>
          <ol class="hzRRows"></ol>
        </div>
        <div class="hzRDay">
          <div class="hzRHead"><span>#</span><span>Player</span><span>Wagered</span></div>
          <ol class="hzRRows hzDayRows"><li class="hzDayMsg">Loading…</li></ol>
        </div>
        <div class="hzRMe" hidden></div>`;
      const sec = $(".section", view) || view; sec.prepend(root);
      root.querySelector(".hzRTabs").addEventListener("click", (e) => {
        const b = e.target.closest("button[data-t]"); if (!b) return;
        root.querySelectorAll(".hzRTabs button").forEach((x) => x.classList.toggle("on", x === b));
        view.classList.toggle("hzT24", b.dataset.t === "day");
        if (b.dataset.t === "day") loadDay(true);
      });
      // keep the 24 hour board fresh while it is open
      setInterval(() => { if (view.classList.contains("hzT24") && root.offsetParent && !document.hidden) loadDay(false); }, 30000);
      // the seconds box gives a small tick each second
      const vid = root.querySelector(".hzBgVid");
      if (vid) {
        const hero = root.querySelector(".hzRHero");
        vid.muted = true; vid.loop = true;
        vid.addEventListener("playing", () => { vid.classList.add("on"); hero.classList.add("vidOn"); }, { once: true });
        // some phones stop at the end of the loop instead of wrapping: restart it by hand
        vid.addEventListener("ended", () => { vid.currentTime = 0; vid.play().catch(() => { }); });
        let lastT = -1, stuck = 0;
        setInterval(() => {
          const on = !!root.offsetParent && !document.hidden;
          if (!on) { if (!vid.paused) vid.pause(); lastT = -1; return; }
          if (vid.paused) { vid.play().catch(() => { }); return; }
          if (vid.currentTime === lastT) { if (++stuck >= 2) { stuck = 0; vid.currentTime = 0; vid.play().catch(() => { }); } } else stuck = 0;
          lastT = vid.currentTime;
        }, 1000);
      }
      fireworks(root.querySelector(".hzFw"), root);
      clock(root.querySelector(".hzClock"));
    }
    return root;
  }
  function renderPage(rows) {
    const root = buildPage(); if (!root) return;
    $(".hzRTitle", root).textContent = `${monthName()} Race ${new Date().getFullYear()}`;
    countUp($(".hzRBig span", root), Number(prizeText().replace(/[^\d.]/g, "")) || 0, usd0);
    $(".hzRPod", root).innerHTML = rows.length ? podium(rows, false)
      : `<div class="hzREmpty"><b>The ${esc(monthName())} race is wide open</b><span>Nobody has wagered yet. Your first bet puts you in 1st place.</span><button type="button" class="hzRBtn hzNoSkin" onclick="location.hash='#/games'">Play now</button></div>`;
    const rest = rows.slice(3);
    $(".hzRList", root).hidden = !rest.length;
    const top = Number(rows[0] && rows[0].month_wager) || 1;
    const move = (p, rank) => {
      if (!prevRanks) return "";
      const was = prevRanks[p.id];
      if (!was) return `<i class="mv new">NEW</i>`;
      if (was > rank) return `<i class="mv up">▲${was - rank}</i>`;
      if (was < rank) return `<i class="mv dn">▼${rank - was}</i>`;
      return "";
    };
    $(".hzRRows", root).innerHTML = rest.map((p, k) => `<li class="${p.id === meId ? "me" : ""}" style="--i:${k}"><span class="r">${k + 4}</span>
      <span class="n">${ava(p, "hzRAva sm")}<span class="nw"><em>${esc(p.display_name)}${move(p, k + 4)}</em></span></span>
      <span class="w">${usd2(p.month_wager)}</span><b class="pr${prizeSplit()[k + 3] ? "" : " none"}">${prizeSplit()[k + 3] ? usd0(prizeSplit()[k + 3]) : "–"}</b></li>`).join("");
    // podium amounts count up the first time they are shown
    root.querySelectorAll(".hzPAmt[data-v]").forEach((el) => countUp(el, Number(el.dataset.v), el.dataset.usd ? usd0 : false));
    const bar = $(".hzRMe", root);
    if (meId && me) {
      bar.hidden = false;
      bar.innerHTML = `<div><span>Your position</span><b>${me.rank ? "#" + me.rank : "Not ranked yet"}</b></div><div><span>Wagered</span><b>${usd2(me.wager)}</b></div>
        ${me.rank === 1 ? `<div class="lead">You're in the lead</div>` : me.rank && cache[me.rank - 2] ? `<div class="gap"><span>To pass #${me.rank - 1}</span><b>${usd2(cache[me.rank - 2].month_wager - me.wager + 0.01)}</b></div>` : ""}
        <span class="meBar"><i style="width:${me.rank === 1 ? 100 : me.rank && cache[me.rank - 2] ? Math.max(3, Math.min(100, me.wager / cache[me.rank - 2].month_wager * 100)).toFixed(1) : 0}%"></i></span>`;
    } else bar.hidden = true;
  }

  /* ---------- home card ---------- */
  function renderHome(rows) {
    const old = $("#lxPodium"); if (!old) return;
    const panel = old.closest(".lxPanel") || old.parentElement;
    panel.classList.add("hzRaceCard");
    if (!panel.querySelector(".hzCardSky")) {
      const sky = document.createElement("div"); sky.className = "hzCardSky"; sky.setAttribute("aria-hidden", "true");
      sky.innerHTML = `${bgVideo()}<i class="shade"></i>`;
      panel.prepend(sky);
      const v = sky.querySelector("video"); if (v) keepPlaying(v, panel);
    }
    let box = $(".hzHomePod", panel);
    if (!box) { box = document.createElement("div"); box.className = "hzHomePod"; old.before(box); }
    box.innerHTML = rows.length ? podium(rows, true) : `<div class="hzREmpty"><b>The ${esc(monthName())} race is wide open</b><span>Your first bet puts you in 1st place.</span></div>`;
  }

  // Confetti cannons: two volleys fly from the outer podium pillars to the middle, burst, then flutter down,
  // settle on the pillar tops or the ground and fade. Drawn on a canvas so every piece can tumble in 3D.
  function confetti() {
    const hero = $("#hzRace .hzRHero"); if (!hero || reduce) return;
    const old = hero.querySelector(".hzConf"); if (old) old.remove();
    const R = hero.getBoundingClientRect(), W = R.width, H = R.height; if (!W || !H) return;
    const cv = document.createElement("canvas"); cv.className = "hzConf"; cv.setAttribute("aria-hidden", "true");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); hero.appendChild(cv);
    const g = cv.getContext("2d"); g.scale(dpr, dpr);
    const rel = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left - R.left, r: r.right - R.left, t: r.top - R.top, b: r.bottom - R.top }; };
    const cols = [...hero.querySelectorAll(".hzPill .hzCol")].map(rel).filter(Boolean);
    const p2 = rel(hero.querySelector(".hzPill.p2 .hzCol")), p3 = rel(hero.querySelector(".hzPill.p3 .hzCol"));
    const tro = rel(hero.querySelector(".hzPill.p1 .hzTroWrap"));
    const gunL = p2 ? { x: p2.l + 6, y: p2.t + 4 } : { x: 10, y: H * .62 };
    const gunR = p3 ? { x: p3.r - 6, y: p3.t + 4 } : { x: W - 10, y: H * .62 };
    const burstY = Math.max(H * .16, (tro ? tro.t : H * .45) - 40);
    const floorAt = (x) => { for (const c of cols) if (x > c.l + 3 && x < c.r - 3) return c.t + 2; return H - 8; };
    const PAL = ["#8B5CF6", "#A78BFA", "#C4B5FD", "#6D28D9", "#FFFFFF", "#F0ABFC", "#E9E4F5", "#B794FF"];
    const GOLD = "#FFD45A";
    const rnd = (a, b) => a + Math.random() * (b - a);
    const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.round(v * k); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
    const parts = [], flashes = [];
    const FLY = 0.55;
    function volley(gun, tx, n, at) {
      for (let i = 0; i < n; i++) {
        const kind = Math.random(); const type = kind < .5 ? "paper" : kind < .7 ? "streamer" : kind < .9 ? "sequin" : "star";
        const col = type === "star" ? (Math.random() < .55 ? GOLD : "#FFFFFF") : (type === "sequin" && Math.random() < .2 ? GOLD : PAL[(Math.random() * PAL.length) | 0]);
        const ty = burstY + rnd(-18, 18), txx = tx + rnd(-26, 26), fly = FLY * rnd(.85, 1.1);
        const g1 = 900;
        parts.push({ type, col, back: shade(col.length === 7 ? col : "#FFFFFF", .55),
          t0: at + rnd(0, .16), fly, x: gun.x, y: gun.y,
          vx: (txx - gun.x) / fly, vy: (ty - gun.y) / fly - .5 * g1 * fly, g1, burst: false, land: 0, dead: false,
          w: type === "paper" ? rnd(6, 10) : type === "streamer" ? rnd(2.2, 3) : type === "sequin" ? rnd(2.4, 3.6) : rnd(3.6, 5.2),
          h: type === "paper" ? rnd(3.5, 5.5) : type === "streamer" ? rnd(14, 24) : 0,
          rot: rnd(0, 6.28), vr: rnd(-7, 7), flip: rnd(0, 6.28), vf: rnd(6, 13), sway: rnd(18, 46), fw: rnd(2.5, 5), ph: rnd(0, 6.28),
          drag: type === "sequin" || type === "star" ? 1.3 : type === "streamer" ? 2.7 : 2.2 });
      }
      flashes.push({ x: tx, y: burstY, t0: at + FLY, side: gun.x < W / 2 ? -1 : 1 });
    }
    const mid = W / 2;
    volley(gunL, mid - W * .06, 62, 0); volley(gunR, mid + W * .06, 62, 0);
    volley(gunL, mid - W * .14, 30, .75); volley(gunR, mid + W * .14, 30, .75);

    function star(x, y, r) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
    let t = 0, last = performance.now();
    function frame(now) {
      const dt = Math.min(.033, (now - last) / 1000); last = now; t += dt;
      g.clearRect(0, 0, W, H);
      // burst flashes
      for (const f of flashes) {
        const k = (t - f.t0) / .45; if (k < 0 || k > 1) continue;
        const rr = 10 + k * 46, al = (1 - k) * .9;
        const rg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, rr);
        rg.addColorStop(0, `rgba(255,255,255,${al})`); rg.addColorStop(.35, `rgba(200,170,255,${al * .6})`); rg.addColorStop(1, "rgba(139,92,246,0)");
        g.fillStyle = rg; g.beginPath(); g.arc(f.x, f.y, rr, 0, 6.283); g.fill();
        g.strokeStyle = `rgba(255,255,255,${al})`; g.lineWidth = 1.6; g.lineCap = "round";
        for (let s = 0; s < 10; s++) { const a = s * .628 + f.side * .3, r0 = 8 + k * 30, r1 = r0 + 7 * (1 - k) + 2;
          g.beginPath(); g.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0); g.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); g.stroke(); }
      }
      let alive = 0;
      for (const p of parts) {
        if (p.dead) continue; alive++;
        const age = t - p.t0; if (age < 0) continue;
        if (!p.burst) {
          if (age >= p.fly) {                      // the shell pops: pieces scatter, mostly up and out
            p.burst = true; const a = rnd(-Math.PI, 0) + rnd(-.5, .5), sp = rnd(140, 520);
            p.vx = p.vx * .12 + Math.cos(a) * sp; p.vy = p.vy * .12 + Math.sin(a) * sp - 60;
          } else { p.vy += p.g1 * dt; }
        } else if (!p.land) {
          const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k + 520 * dt;
          p.x += Math.sin(t * p.fw + p.ph) * p.sway * dt;     // flutter side to side
          const fl = floorAt(p.x);
          if (p.vy > 0 && p.y >= fl) { p.y = fl; p.land = t; p.vx = p.vy = 0; p.flip = Math.round(p.flip / Math.PI) * Math.PI; }
        }
        if (!p.land) { p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += p.vf * dt; }
        let al = 1;
        if (p.land) al = 1 - Math.max(0, (t - p.land - .35) / .7);
        if (age > 4.6) al = Math.min(al, 1 - (age - 4.6) / .6);
        if (al <= 0 || p.x < -30 || p.x > W + 30) { p.dead = true; continue; }
        const c = Math.cos(p.flip), front = c >= 0, sc = Math.max(.08, Math.abs(c));
        g.save(); g.globalAlpha = al; g.translate(p.x, p.y); g.rotate(p.rot);
        if (p.type === "paper") {
          g.scale(1, sc); g.fillStyle = front ? p.col : p.back; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          if (sc > .9) { g.fillStyle = `rgba(255,255,255,${(sc - .9) * 5})`; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }   // catches the light
        } else if (p.type === "streamer") {
          g.strokeStyle = front ? p.col : p.back; g.lineWidth = p.w; g.lineCap = "round"; g.beginPath();
          for (let s = 0; s <= 8; s++) { const yy = -p.h / 2 + p.h * s / 8, xx = Math.sin(s * .9 + t * 9 + p.ph) * 3.2 * sc; s ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
          g.stroke();
        } else if (p.type === "sequin") {
          g.scale(sc, 1); g.fillStyle = front ? p.col : p.back; g.beginPath(); g.arc(0, 0, p.w, 0, 6.283); g.fill();
          g.fillStyle = `rgba(255,255,255,${.35 + .65 * Math.max(0, c)})`; g.beginPath(); g.arc(-p.w * .3, -p.w * .3, p.w * .38, 0, 6.283); g.fill();
        } else {
          const tw = .75 + .25 * Math.sin(t * 14 + p.ph); g.fillStyle = p.col; g.shadowColor = p.col; g.shadowBlur = 6; star(0, 0, p.w * tw);
        }
        g.restore();
      }
      if (alive && t < 6.5) requestAnimationFrame(frame); else cv.remove();
    }
    requestAnimationFrame(frame);
  }
  let pageWasOn = false;
  let lastSig = "";
  async function tick(force) {
    const page = $("#view-leaderboard"), home = $("#view-home");
    const pageOn = page && page.offsetParent !== null, homeOn = home && home.offsetParent !== null;
    if (!pageOn) pageWasOn = false;
    if (!pageOn && !homeOn) return;
    if (!sb()) return;
    const rows = await load(force); if (!rows) return;
    const sig = JSON.stringify([rows.map((r) => [r.id, r.month_wager, r.avatar_url]), me, pageOn, homeOn]);
    if (sig === lastSig && !force) return; lastSig = sig;
    if (pageOn) {
      renderPage(rows);
      if (!pageWasOn) { pageWasOn = true; setTimeout(confetti, 1000); }
      saveRanks(rows);
    }
    if (homeOn) renderHome(rows);
  }
  function init() {
    tick(true);
    setInterval(() => tick(false), 2500);
    addEventListener("hashchange", () => setTimeout(() => { lastSig = ""; const s = $("#hzRace .hzRBig span"); if (s) s.dataset.done = ""; document.querySelectorAll("#hzRace .hzPAmt").forEach((x) => { x.dataset.done = ""; }); tick(false); }, 120));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
