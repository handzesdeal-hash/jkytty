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
  const cd = () => `<div class="hzCd" aria-label="Race ends in">${["Days", "Hours", "Minutes", "Seconds"].map((l) => `<div class="hzCdBox"><b>00</b><span>${l}</span></div>`).join("")}</div>`;

  function ava(p, cls = "hzRAva") {
    const u = p && p.avatar_url && /^https?:|^data:/.test(p.avatar_url) ? p.avatar_url : null;
    if (u) return `<span class="${cls}" style="background-image:url('${esc(u)}')"></span>`;
    const n = (p && p.display_name) || "?";
    return `<span class="${cls} ltr" style="--h:${hue(n)}">${esc(n[0].toUpperCase())}</span>`;
  }
  function prizeText() { const b = $("#view-leaderboard .lbHero p b"); return ((b && b.textContent) || "+3.00").replace(/^\+/, "").trim(); }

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
            <div class="hzPAmt" data-v="${Number(p.month_wager) || 0}">${fmt(p.month_wager)}</div><div class="hzPLbl">Wagered</div>
            ${n === 1 ? `<div class="hzPWin">Wins +${esc(prizeText())}</div>` : ""}`
          : `<span class="hzRAva empty">?</span><div class="hzPN dim">Open spot</div><div class="hzPLbl">Wager to take it</div>`}
        </div>
      </div>`).join("") + `</div>`;
  }

  /* ---------- race page ---------- */
  function countUp(el, to) {
    if (!el || el.dataset.done === String(to)) return;
    el.dataset.done = String(to);
    if (reduce) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 1300;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  // the Blender aurora, rendered as a seamless loop; phones that ask for less motion or data keep the still picture
  function bgVideo() {
    const saver = navigator.connection && navigator.connection.saveData;
    if (reduce || saver) return "";
    return `<video class="hzBgVid" muted loop playsinline autoplay preload="auto" poster="./assets/3d/race-aurora-2.webp?v=2" disablepictureinpicture>
      <source src="./assets/3d/race-aurora.mp4?v=3" type="video/mp4"><source src="./assets/3d/race-aurora.webm?v=3" type="video/webm"></video>`;
  }
  // Sky show: Blender-rendered firework bursts (sprite sheets) on the left, and shooting stars across the sky.
  // Both come 1, 2 or 3 at a time at random spots. One small canvas, paused when the page is hidden.
  const FW = [{ n: "peony", f: 36 }, { n: "chrys", f: 40 }, { n: "willow", f: 48, big: 1.25 }, { n: "ring", f: 34 }];
  const FW_CELL = 256, FW_COLS = 8;
  function fireworks(cv, root) {
    if (!cv) return;
    const g = cv.getContext("2d"); let W = 0, H = 0; const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = () => { const r = cv.getBoundingClientRect(); if (!r.width) return false;
      if (Math.round(r.width) !== W || Math.round(r.height) !== H) { W = Math.round(r.width); H = Math.round(r.height); cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); } return true; };
    // sheets load after the page is up, so they never slow the first paint
    setTimeout(() => FW.forEach((t) => { const im = new Image(); im.decoding = "async"; im.onload = () => { t.img = im; }; im.src = `./assets/3d/fw-${t.n}.webp?v=1`; }), 1500);
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pickCount = () => { const r = Math.random(); return r < .5 ? 1 : r < .82 ? 2 : 3; };
    const rockets = [], bursts = [], stars = [];
    let nextFw = 1.2, nextStar = 2.0, t = 0, last = 0, raf = 0;
    function show() {
      const ready = FW.filter((x) => x.img); if (!ready.length) return;
      const n = pickCount(), used = [];
      for (let i = 0; i < n; i++) {
        let x, tries = 0;
        do { x = rnd(.06, .5) * W; tries++; } while (used.some((u) => Math.abs(u - x) < W * .14) && tries < 8);
        used.push(x);
        const type = ready[(Math.random() * ready.length) | 0], ty = rnd(.2, .5) * H;
        rockets.push({ x, y: H + 6, x0: x, ty, at: t + i * rnd(.15, .45), dur: rnd(.75, 1.05), type, D: rnd(230, 320) * (type.big || 1), wob: rnd(-8, 8) });
      }
    }
    function starGroup() {
      const n = pickCount(), dir = Math.random() < .7 ? -1 : 1, ang = rnd(.38, .62);
      const bx = rnd(.25, .95) * W, by = rnd(.02, .3) * H;
      for (let i = 0; i < n; i++) stars.push({ x: bx + rnd(-90, 90), y: by + rnd(-30, 40), vx: dir * Math.cos(ang), vy: Math.sin(ang) + rnd(-.05, .05),
        sp: rnd(520, 860), len: rnd(90, 170), life: rnd(.55, .95), age: -i * rnd(.08, .35), w: rnd(1.2, 2) });
    }
    function frame(now) {
      raf = 0;
      if (!root.offsetParent || document.hidden || !size()) { last = 0; return; }
      const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; t += dt;
      g.clearRect(0, 0, W, H);
      if ((nextFw -= dt) <= 0) { show(); nextFw = rnd(2.4, 4.6); }
      if ((nextStar -= dt) <= 0) { starGroup(); nextStar = rnd(2.8, 7); }
      g.globalCompositeOperation = "lighter";
      // shooting stars: bright head, long fading tail
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i]; s.age += dt; if (s.age < 0) continue; if (s.age > s.life) { stars.splice(i, 1); continue; }
        const k = s.age / s.life, al = Math.min(1, k * 6) * (1 - k) ** .6;
        const hx = s.x + s.vx * s.sp * s.age, hy = s.y + s.vy * s.sp * s.age, L = s.len * Math.min(1, k * 3);
        const tx = hx - s.vx * L, ty = hy - s.vy * L, nx = -s.vy * s.w, ny = s.vx * s.w;
        const gr = g.createLinearGradient(hx, hy, tx, ty);
        gr.addColorStop(0, `rgba(255,255,255,${al})`); gr.addColorStop(.25, `rgba(215,195,255,${al * .6})`); gr.addColorStop(1, "rgba(160,120,255,0)");
        g.fillStyle = gr; g.beginPath(); g.moveTo(hx + nx, hy + ny); g.lineTo(tx, ty); g.lineTo(hx - nx, hy - ny); g.closePath(); g.fill();
        const rg = g.createRadialGradient(hx, hy, 0, hx, hy, 7); rg.addColorStop(0, `rgba(255,255,255,${al})`); rg.addColorStop(1, "rgba(200,170,255,0)");
        g.fillStyle = rg; g.fillRect(hx - 7, hy - 7, 14, 14);
      }
      // rockets climb with a sparkling trail, then burst
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i], k = (t - r.at) / r.dur; if (k < 0) continue;
        if (k >= 1) { bursts.push({ x: r.x, y: r.ty, type: r.type, D: r.D, t0: t }); rockets.splice(i, 1); continue; }
        const e = 1 - (1 - k) ** 2.2, y = r.y + (r.ty - r.y) * e, x = r.x0 + r.wob * k;
        const gr = g.createLinearGradient(x, y, x - r.wob * .2, y + 46);
        gr.addColorStop(0, "rgba(255,240,220,.95)"); gr.addColorStop(1, "rgba(255,190,140,0)");
        g.strokeStyle = gr; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - r.wob * .2, y + 46); g.stroke();
        if (Math.random() < .6) { g.fillStyle = "rgba(255,225,190,.8)"; g.fillRect(x + rnd(-3, 3), y + rnd(8, 40), 1.4, 1.4); }
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i], f = Math.floor((t - b.t0) * 24);
        if (f >= b.type.f) { bursts.splice(i, 1); continue; }
        const sx = (f % FW_COLS) * FW_CELL, sy = Math.floor(f / FW_COLS) * FW_CELL;
        // drawn twice with additive light so the sparks glow as brightly as real ones against the sky
        for (let k = 0; k < 2; k++) g.drawImage(b.type.img, sx, sy, FW_CELL, FW_CELL, b.x - b.D / 2, b.y - b.D / 2, b.D, b.D);
      }
      g.globalCompositeOperation = "source-over";
      raf = requestAnimationFrame(frame);
    }
    setInterval(() => { if (!raf && root.offsetParent && !document.hidden) raf = requestAnimationFrame(frame); }, 800);
  }
  // the Blender aurora, rendered as a seamless loop; phones that ask for less motion or data keep the still picture
  function bgVideo() {
    const saver = navigator.connection && navigator.connection.saveData;
    if (reduce || saver) return "";
    return `<video class="hzBgVid" muted loop playsinline autoplay preload="auto" poster="./assets/3d/race-aurora-2.webp?v=2" disablepictureinpicture>
      <source src="./assets/3d/race-aurora.mp4?v=3" type="video/mp4"><source src="./assets/3d/race-aurora.webm?v=3" type="video/webm"></video>`;
  }
  // Fireworks over the left side of the sky, behind everything else. Small canvas, paused when the page is hidden.
  function fireworks(cv, root) {
    if (!cv) return;
    const g = cv.getContext("2d"); let W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const size = () => { const r = cv.getBoundingClientRect(); if (!r.width) return false;
      if (Math.round(r.width) !== W || Math.round(r.height) !== H) { W = Math.round(r.width); H = Math.round(r.height); cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); } return true; };
    const PAL = [["#B794FF", "#FFFFFF"], ["#F0ABFC", "#FFFFFF"], ["#8B5CF6", "#C4B5FD"], ["#FFFFFF", "#C4B5FD"], ["#FF9AD5", "#B794FF"], ["#FFE6A8", "#FFFFFF"]];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const rockets = [], sparks = []; let next = 0.6, t = 0, last = 0, raf = 0;
    function launch() {
      const x = rnd(.12, .62) * W, ty = rnd(.28, .52) * H;
      rockets.push({ x, y: H + 4, vx: rnd(-14, 14), vy: -Math.sqrt(2 * 260 * (H - ty)), ty, col: PAL[(Math.random() * PAL.length) | 0], kind: Math.random() });
    }
    function burst(r) {
      const n = r.kind < .25 ? 52 : 80, ring = r.kind < .25, willow = r.kind > .82, sp = rnd(115, 165);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + rnd(-.05, .05), v = ring ? sp : sp * Math.sqrt(Math.random());
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: willow ? rnd(1.6, 2.2) : rnd(.9, 1.4), age: 0,
          col: i % 3 ? r.col[0] : r.col[1], drag: willow ? 1.6 : 2.2, grav: willow ? 40 : 60, tw: Math.random() < .35 });
      }
      sparks.push({ x: r.x, y: r.y, flash: true, age: 0, life: .22 });
    }
    function frame(now) {
      raf = 0;
      if (!root.offsetParent || document.hidden || !size()) { last = 0; return; }
      const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; t += dt;
      // fade the old picture a little each frame: this leaves the glowing trails
      g.globalCompositeOperation = "destination-out"; g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = "lighter";
      if ((next -= dt) <= 0) { launch(); next = rnd(1.4, 2.8); }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]; r.vy += 260 * dt; r.x += r.vx * dt; r.y += r.vy * dt;
        g.fillStyle = "rgba(255,236,210,.9)"; g.fillRect(r.x - 1, r.y - 1, 2, 3);
        if (r.vy >= -10 || r.y <= r.ty) { burst(r); rockets.splice(i, 1); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]; p.age += dt; if (p.age >= p.life) { sparks.splice(i, 1); continue; }
        const k = 1 - p.age / p.life;
        if (p.flash) { const rg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 26); rg.addColorStop(0, `rgba(255,255,255,${.7 * k})`); rg.addColorStop(1, "rgba(180,140,255,0)");
          g.fillStyle = rg; g.fillRect(p.x - 26, p.y - 26, 52, 52); continue; }
        const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        let a = k * k; if (p.tw && p.age > p.life * .5) a *= Math.random() < .5 ? .2 : 1;
        g.globalAlpha = a; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, 1.5 + k * .9, 0, 6.283); g.fill(); g.globalAlpha = 1;
      }
      raf = requestAnimationFrame(frame);
    }
    setInterval(() => { if (!raf && root.offsetParent && !document.hidden) raf = requestAnimationFrame(frame); }, 800);
  }
  function buildPage() {
    const view = $("#view-leaderboard"); if (!view) return null;
    let root = $("#hzRace", view);
    if (!root) {
      view.classList.add("hzRaceOn");
      root = document.createElement("div"); root.id = "hzRace";
      root.innerHTML = `
        <div class="hzRHero">
          <div class="hzSky" aria-hidden="true">${bgVideo()}<i class="shim"></i><i class="stars"></i>${reduce ? "" : `<canvas class="hzFw"></canvas>`}</div>
          <div class="hzRTitle"></div>
          <div class="hzRBig"><img src="./assets/3d/cash.webp" alt="" aria-hidden="true"><span>0.00</span></div>
          <div class="hzRSub">goes to 1st place on the 1st</div>
          <div class="hzREnds">Ends in</div>${cd()}
          <div class="hzRLive"><i></i><b>LIVE</b><span class="pl">0 players racing</span></div>
          <div class="hzRPod"></div>
        </div>
        <div class="hzRTabs" role="tablist"><button type="button" class="hzNoSkin on" data-t="month" role="tab">This month</button><button type="button" class="hzNoSkin" data-t="day" role="tab">Last 24 hours</button><i></i></div>
        <div class="hzRList">
          <div class="hzRHead"><span>#</span><span>Player</span><span>Wagered</span></div>
          <ol class="hzRRows"></ol>
        </div>
        <div class="hzRMe" hidden></div>`;
      const sec = $(".section", view) || view; sec.prepend(root);
      root.querySelector(".hzRTabs").addEventListener("click", (e) => {
        const b = e.target.closest("button[data-t]"); if (!b) return;
        root.querySelectorAll(".hzRTabs button").forEach((x) => x.classList.toggle("on", x === b));
        view.classList.toggle("hzT24", b.dataset.t === "day");
      });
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
      setInterval(() => { const sBox = root.querySelector(".hzCd .hzCdBox:last-child"); if (!sBox || reduce || !root.offsetParent) return;
        sBox.classList.remove("tk"); void sBox.offsetWidth; sBox.classList.add("tk"); }, 1000);
    }
    return root;
  }
  function renderPage(rows) {
    const root = buildPage(); if (!root) return;
    $(".hzRTitle", root).textContent = `${monthName()} Race ${new Date().getFullYear()}`;
    countUp($(".hzRBig span", root), Number(prizeText().replace(/[^\d.]/g, "")) || 0);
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
      <span class="n">${ava(p, "hzRAva sm")}<span class="nw"><em>${esc(p.display_name)}${move(p, k + 4)}</em><span class="bar"><i style="width:${Math.max(3, Math.min(100, (Number(p.month_wager) || 0) / top * 100)).toFixed(1)}%"></i></span></span></span>
      <b>${fmt(p.month_wager)}</b></li>`).join("");
    const pl = $(".hzRLive .pl", root); if (pl) pl.textContent = `${players || rows.length} player${(players || rows.length) === 1 ? "" : "s"} racing`;
    // podium amounts count up the first time they are shown
    root.querySelectorAll(".hzPAmt[data-v]").forEach((el) => countUp(el, Number(el.dataset.v)));
    const bar = $(".hzRMe", root);
    if (meId && me) {
      bar.hidden = false;
      bar.innerHTML = `<div><span>Your position</span><b>${me.rank ? "#" + me.rank : "Not ranked yet"}</b></div><div><span>Wagered</span><b>${fmt(me.wager)}</b></div>
        ${me.rank === 1 ? `<div class="lead">You're in the lead</div>` : me.rank && cache[me.rank - 2] ? `<div class="gap"><span>To pass #${me.rank - 1}</span><b>${fmt(cache[me.rank - 2].month_wager - me.wager + 0.01)}</b></div>` : ""}
        <span class="meBar"><i style="width:${me.rank === 1 ? 100 : me.rank && cache[me.rank - 2] ? Math.max(3, Math.min(100, me.wager / cache[me.rank - 2].month_wager * 100)).toFixed(1) : 0}%"></i></span>`;
    } else bar.hidden = true;
  }

  /* ---------- home card ---------- */
  function renderHome(rows) {
    const old = $("#lxPodium"); if (!old) return;
    const panel = old.closest(".lxPanel") || old.parentElement;
    panel.classList.add("hzRaceCard");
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
