/* HANDZES.BET — banner effects v2: a small particle engine.
   One canvas per banner, running only while that banner is on screen. Every effect loops:
   Mines  — fuse sparks, the bomb shakes, then a fireball with smoke, embers, debris, shockwave, flash
            and a screen shake; a gem pops out and the bomb drops back in.
   Plinko — gold balls with real physics bouncing off the pegs found in the board image.
   Case   — the gift pops and throws confetti that tumbles and flutters down, with sparkles.
   Voleur — gold coins rain down, spin and bounce.
   Race / Originals — glitter, twinkles, and a puff of dust each time the dice land. */
(() => {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const R = Math.random, TAU = Math.PI * 2;
  const rnd = (a, b) => a + R() * (b - a);
  const ART = { mines: ".lxArtBomb", plinko: ".lxArtPlinko", case: ".lxSlideIcon", leaderboard: ".lxTrophy", slots: ".lxSlideArt", games: ".lxSpinDice" };

  /* ---------- drawing helpers ---------- */
  function blob(ctx, x, y, r, c0, c1, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${c0},${a})`); g.addColorStop(0.45, `rgba(${c1},${a * 0.6})`); g.addColorStop(1, `rgba(${c1},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  function fireColor(a) {   // age 0..1 -> core / edge colours
    if (a < 0.12) return ["255,255,240", "255,230,150"];
    if (a < 0.3) return ["255,235,150", "255,160,50"];
    if (a < 0.55) return ["255,150,50", "230,70,20"];
    return ["200,70,25", "90,25,15"];
  }
  function star(ctx, x, y, r, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(255,240,200,.6)"); g.addColorStop(1, "rgba(255,220,150,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath();
    for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.moveTo(0, 0); ctx.lineTo(r * 0.12, r * 0.12); ctx.lineTo(0, r * 1.25); ctx.lineTo(-r * 0.12, r * 0.12); }
    ctx.fill(); ctx.restore();
  }

  const BOOM = new Image(); BOOM.decoding = "async";   // Blender fire + smoke sim, fetched the first time the Mines banner shows
  /* the bomb with its fuse burning down: 14 Blender frames (7 x 2 sheet); TIPS = the burning end in each frame, as a share of the picture */
  const BURN = new Image(); BURN.decoding = "async"; BURN.src = "./assets/3d/bomb-burn.webp";
  const BURN_N = 14, BURN_C = 7;
  const TIPS = [[0.816, 0.065], [0.781, 0.055], [0.745, 0.051], [0.708, 0.053], [0.673, 0.061], [0.639, 0.072], [0.608, 0.088], [0.581, 0.106],
    [0.557, 0.128], [0.538, 0.151], [0.524, 0.176], [0.514, 0.202], [0.507, 0.228], [0.503, 0.255]];
  /* ---------- per-banner effects ---------- */
  const FX = {};

  FX.mines = (S) => {
    // the fuse burns down for F seconds, the bomb blows, a gem pops out, a fresh bomb drops back in
    const T = 5.8, F = 2.8, bomb = S.slide.querySelector(".lxArtBomb"), gem = S.slide.querySelector(".lxArtGem");
    let P = [], boomDone = -1, boomAt = -9;
    const sheet = BOOM; const SC = 10, SR = 6, SN = 60, SDUR = 2.5;   // Blender fire + smoke simulation, 60 frames
    return (t, dt, ctx) => {
      if (!BOOM.src) BOOM.src = "./assets/3d/boom2.webp";
      const lt = t % T, cyc = Math.floor(t / T), A = S.art, live = BURN.complete && BURN.naturalWidth > 0;
      const c = [A.x + A.w * 0.48, A.y + A.h * 0.63];
      // bomb pose: it starts to tremble as the flame nears the neck, vanishes in the blast, then a new one pops back
      let sc = 1, rot = 0, show = true;
      if (lt < F) { const k = Math.max(0, (lt - (F - 0.9)) / 0.9); rot = Math.sin(lt * (18 + 30 * k)) * 7 * k * k; sc = 1 + 0.1 * k * k * k; }
      else if (lt < F + 2.2) show = false;
      else { const k = Math.min(1, (lt - F - 2.2) / 0.4); sc = k < 0.7 ? k / 0.7 * 1.12 : 1.12 - (k - 0.7) / 0.3 * 0.12; }
      const bob = live ? Math.sin(t * 1.4) * 3.5 : 0, px = A.x + A.w * 0.5, py = A.y + A.h * 0.6 + bob, ra = rot * Math.PI / 180;
      const xf = (u, v) => { const dx = (A.x + u * A.w - px) * sc, dy = (A.y + v * A.h + bob - py) * sc; return [px + dx * Math.cos(ra) - dy * Math.sin(ra), py + dx * Math.sin(ra) + dy * Math.cos(ra)]; };
      // the burning end follows the rendered frames, smoothly between them
      const fpos = Math.min(1, lt / F) * (BURN_N - 1), fi = Math.min(BURN_N - 1, Math.floor(fpos)), fr = fpos - fi;
      const t0 = TIPS[fi], t1 = TIPS[Math.min(BURN_N - 1, fi + 1)];
      const fuse = live ? xf(t0[0] + (t1[0] - t0[0]) * fr, t0[1] + (t1[1] - t0[1]) * fr) : [A.x + A.w * 0.8, A.y + A.h * 0.08];
      if (bomb) {
        if (live) { bomb.style.opacity = "0"; bomb.style.scale = ""; bomb.style.rotate = ""; }
        else { bomb.style.rotate = rot.toFixed(2) + "deg"; bomb.style.scale = show ? sc.toFixed(3) : "0"; bomb.style.opacity = show ? "1" : "0"; }
      }
      if (live && show && sc > 0.01) {
        const cw = BURN.naturalWidth / BURN_C, ch = BURN.naturalHeight / Math.ceil(BURN_N / BURN_C), f = lt < F ? fi : 0;
        ctx.save(); ctx.translate(px, py); ctx.rotate(ra); ctx.scale(sc, sc);
        ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 12;
        ctx.drawImage(BURN, (f % BURN_C) * cw, Math.floor(f / BURN_C) * ch, cw, ch, -A.w * 0.5, -A.h * 0.6, A.w, A.h);
        ctx.restore();
      }
      if (gem) {
        const g0 = F + 0.25, g1 = F + 1.5;
        if (lt > g0 && lt < g1) { const k = (lt - g0) / 0.25; const s = k < 1 ? k * 1.35 : Math.max(1, 1.35 - (k - 1) * 0.6); gem.style.scale = s.toFixed(3); gem.style.opacity = lt > g1 - 0.25 ? ((g1 - lt) / 0.25).toFixed(2) : "1"; gem.style.translate = `0 ${(-Math.min(1, k) * 22).toFixed(1)}px`; }
        else { gem.style.opacity = "0"; gem.style.scale = "0.3"; }
      }
      // the burning fuse: sparks spitting out, a thin trail of smoke rising from it
      if (lt < F) {
        for (let i = 0; i < 3; i++) P.push({ k: "spark", x: fuse[0], y: fuse[1], vx: rnd(-90, 90), vy: rnd(-140, 10), life: 0, max: rnd(0.25, 0.55) });
        if (R() < dt * 14) P.push({ k: "smoke", x: fuse[0], y: fuse[1] - 2, vx: rnd(-10, 10), vy: rnd(-45, -25), life: 0, max: rnd(0.7, 1.1), r0: 2, r1: rnd(7, 12), a: 0.45 });
      }
      // the blast
      if (lt >= F && boomDone !== cyc) {
        boomDone = cyc; S.shake = 0.5; boomAt = t;
        P.push({ k: "flash", life: 0, max: 0.22 }, { k: "glow", life: 0, max: 0.9 }, { k: "ring", life: 0.02, max: 0.5 }, { k: "ring", life: -0.06, max: 0.7, thin: 1 });
        for (let i = 0; i < (sheet.complete && sheet.naturalWidth ? 18 : 90); i++) { const a = R() * TAU, s = rnd(30, 260) * (R() < 0.3 ? 0.4 : 1); P.push({ k: "fire", x: c[0] + rnd(-8, 8), y: c[1] + rnd(-8, 8), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.75 - 40, life: -rnd(0, 0.08), max: rnd(0.5, 1.15), r0: rnd(5, 12), r1: rnd(22, 48), j: R() * 10 }); }
        for (let i = 0; i < (sheet.complete && sheet.naturalWidth ? 4 : 34); i++) { const a = R() * TAU, s = rnd(10, 90); P.push({ k: "smoke", x: c[0] + rnd(-16, 16), y: c[1] + rnd(-12, 12), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6 - rnd(25, 55), life: -rnd(0.02, 0.25), max: rnd(1.5, 2.3), r0: rnd(12, 20), r1: rnd(55, 95) }); }
        for (let i = 0; i < 70; i++) { const a = R() * TAU, s = rnd(160, 520); P.push({ k: "ember", x: c[0], y: c[1], vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0, max: rnd(0.4, 1.1) }); }
        for (let i = 0; i < 12; i++) { const a = R() * TAU, s = rnd(120, 300); P.push({ k: "debris", x: c[0], y: c[1], vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, rot: R() * TAU, vr: rnd(-12, 12), sz: rnd(4, 9), life: 0, max: rnd(0.8, 1.3) }); }
      }
      // simulate + draw (smoke under, fire over)
      P = P.filter((p) => (p.life += dt) < p.max);
      ctx.globalCompositeOperation = "source-over";
      for (const p of P) {
        if (p.life < 0) continue; const a = p.life / p.max;
        if (p.k === "smoke") { p.vx *= 0.97; p.vy = p.vy * 0.97 - 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const r = p.r0 + (p.r1 - p.r0) * Math.sqrt(a); blob(ctx, p.x, p.y, r, "52,45,62", "28,24,36", (p.a || (sheet.complete && sheet.naturalWidth ? 0.22 : 0.72)) * Math.sin(Math.PI * Math.min(1, a * 1.25))); }
        if (p.k === "debris") { p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = 1 - a * a; ctx.fillStyle = "#17121f";
          ctx.beginPath(); ctx.moveTo(-p.sz, -p.sz * 0.6); ctx.lineTo(p.sz, -p.sz * 0.3); ctx.lineTo(p.sz * 0.6, p.sz * 0.7); ctx.lineTo(-p.sz * 0.7, p.sz * 0.5); ctx.closePath(); ctx.fill();
          if (a < 0.4) { ctx.strokeStyle = `rgba(255,150,60,${0.9 - a * 2})`; ctx.lineWidth = 1.2; ctx.stroke(); } ctx.restore(); }
      }
      // the simulated fireball and smoke from Blender
      const bt = t - boomAt;
      if (bt >= 0 && bt < SDUR && sheet.complete && sheet.naturalWidth) {
        const fi = Math.min(SN - 1, Math.floor((bt / SDUR) * SN)), fw = sheet.naturalWidth / SC, fh = sheet.naturalHeight / SR;
        const size = A.w * 2.05, dx = c[0] - size * 0.5, dy = c[1] - size * 0.71;
        ctx.globalAlpha = bt > SDUR - 0.8 ? (SDUR - bt) / 0.8 : 1;
        ctx.drawImage(sheet, (fi % SC) * fw, Math.floor(fi / SC) * fh, fw, fh, dx, dy, size, size);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha *= bt < 0.5 ? 0.12 : 0.22;
        ctx.drawImage(sheet, (fi % SC) * fw, Math.floor(fi / SC) * fh, fw, fh, dx, dy, size, size);   // a second additive pass makes the fire glow
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      }
      ctx.globalCompositeOperation = "lighter";
      for (const p of P) {
        if (p.life < 0) continue; const a = p.life / p.max;
        if (p.k === "spark") { p.vy += 380 * dt; p.x += p.vx * dt; p.y += p.vy * dt; ctx.strokeStyle = `rgba(255,${200 - a * 120},${90 - a * 80},${1 - a})`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); }
        if (p.k === "fire") { p.vx *= 0.9; p.vy = p.vy * 0.9 - 130 * dt; p.vx += Math.sin(p.j + p.life * 9) * 40 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const r = (p.r0 + (p.r1 - p.r0) * Math.sqrt(a)) * (0.9 + 0.2 * Math.sin(p.j + p.life * 30)); const [c0, c1] = fireColor(a); blob(ctx, p.x, p.y, r, c0, c1, Math.pow(1 - a, 1.3) * 0.42); }
        if (p.k === "ember") { p.vx *= 0.985; p.vy = p.vy * 0.985 + 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; ctx.strokeStyle = `rgba(255,${230 - a * 120},${150 - a * 140},${1 - a})`; ctx.lineWidth = 1.8 * (1 - a) + 0.4; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); ctx.stroke(); }
        if (p.k === "flash") { const r = Math.max(S.W, S.H) * (0.25 + 0.7 * a); blob(ctx, c[0], c[1], r, "255,248,230", "255,170,80", (1 - a) * (1 - a) * 0.9); }
        if (p.k === "glow") { blob(ctx, c[0], c[1] - a * 20, A.w * (0.9 + a * 0.4), "255,150,60", "200,60,20", (1 - a) * 0.35); }
        if (p.k === "ring") { const r = A.w * 1.7 * Math.sqrt(a); ctx.strokeStyle = `rgba(255,${p.thin ? 255 : 235},${p.thin ? 255 : 210},${(1 - a) * (p.thin ? 0.25 : 0.45)})`; ctx.lineWidth = (p.thin ? 1.2 : 3) * (1 - a) + 0.4; ctx.beginPath(); ctx.ellipse(c[0], c[1], r, r * 0.75, 0, 0, TAU); ctx.stroke(); }
      }
      // glow on the bomb while the fuse burns
      if (lt < F) { const near = Math.max(0, (lt - (F - 0.25)) / 0.25); blob(ctx, fuse[0], fuse[1], 14 + Math.sin(t * 40) * 3 + R() * 3 + near * 26, "255,240,200", "255,140,40", 0.9); }
      ctx.globalCompositeOperation = "source-over";
    };
  };

  /* Plinko board (Blender, plinko2-pegs.webp): 3.88 x 4.2 world units. Row i has i+3 pegs 0.40 apart, top row at z=1.65;
     9 slots sit between the 10 bottom pegs at z=-1.65. Image coords: x = (wx + 1.94) / 3.88, y = (2.1 - wz) / 4.2 */
  const PL = { W: 3.88, H: 4.2 };
  const plx = (wx) => (wx + 1.94) / 3.88, ply = (wz) => (2.1 - wz) / 4.2;
  const PEGS = []; for (let i = 0; i < 8; i++) for (let j = 0; j < i + 3; j++) PEGS.push([plx((j - (i + 2) / 2) * 0.4), ply(1.65 - i * 0.4), 0.075 / 3.88]);
  const SLOTS = []; for (let k = 0; k < 9; k++) SLOTS.push({ x: plx((k - 4) * 0.4), y: ply(-1.65), c: [0, 1, 2, 3, 4, 3, 2, 1, 0][k] });
  const SLOT_TOP = ply(-1.65 + 0.16), SLOT_CELL = 0.6 / 3.88;   // sprite cell is 0.6 world units wide
  const SLOT_IMG = new Image(); SLOT_IMG.decoding = "async"; SLOT_IMG.src = "./assets/3d/plinko-slots.webp";
  const PEG_IMG = new Image(); PEG_IMG.decoding = "async"; PEG_IMG.src = "./assets/3d/plinko2-pegs.webp";
  const SLOT_GLOW = ["255,60,130", "255,110,60", "255,160,40", "255,200,40", "255,230,90"];

  FX.plinko = (S) => {
    const pegs = PEGS, pr = PEGS[0][2], hits = new Array(9).fill(-9), pegHit = new Array(PEGS.length).fill(-9);
    let balls = [], sucks = [], next = 0;
    const img = S.slide.querySelector(".lxArtPlinko");
    // the board picture with the slots baked in stays for anyone without the effects; here the slots are drawn live
    const swap = () => { if (img && !img.dataset.full) img.dataset.full = img.src; if (img && PEG_IMG.complete && PEG_IMG.naturalWidth && SLOT_IMG.complete && SLOT_IMG.naturalWidth && !img.src.includes("pegs")) img.src = PEG_IMG.src; };
    return (t, dt, ctx) => {
      const A = S.art; swap();
      const live = img && img.src.includes("pegs");
      const top = pegs[0][1];
      if (t > next && balls.length < 6) { next = t + rnd(0.5, 0.9); balls.push({ x: 0.5 + rnd(-0.015, 0.015), y: top - 0.08, vx: 0, vy: 0, tr: [] }); }
      const g = 5.2, rb = Math.max(pr * 1.5, 0.026), sub = 5, h = dt / sub, asp = A.h / A.w;
      for (const b of balls) { if (Math.abs(b.vx) + Math.abs(b.vy) < 0.08) b.vx += (R() < 0.5 ? -1 : 1) * 0.25; }   // never rest on a peg
      for (const b of balls) for (let s = 0; s < sub; s++) {
        b.vy += g * h; b.vx *= 0.992; b.vx = Math.max(-0.32, Math.min(0.32, b.vx)); b.x += b.vx * h; b.y += b.vy * h; b.x = Math.max(0.04, Math.min(0.96, b.x));
        for (let pi = 0; pi < pegs.length; pi++) {
          const p = pegs[pi], dx = b.x - p[0], dy = (b.y - p[1]) * asp, dist = Math.hypot(dx, dy), m = rb + p[2];
          if (dist < m && dist > 1e-6) {
            const nx = dx / dist, ny = dy / dist; b.x = p[0] + nx * m; b.y = p[1] + (ny * m) / asp;
            const vn = b.vx * nx + b.vy * asp * ny; if (vn < 0) { if (vn < -0.15) pegHit[pi] = t; b.vx -= 1.35 * vn * nx; b.vy -= (1.35 * vn * ny) / asp; b.vx += rnd(-0.05, 0.05); if (Math.abs(nx) < 0.15) b.vx += (R() < 0.5 ? -1 : 1) * 0.12; }
          }
        }
      }
      // a ball that reaches the slot row is pulled into the nearest slot
      balls = balls.filter((b) => {
        b.tr.push([b.x, b.y]); if (b.tr.length > 7) b.tr.shift();
        if (b.y + rb * asp * 0.4 >= SLOT_TOP) {
          const k = Math.max(0, Math.min(8, Math.round((b.x * 3.88 - 1.94) / 0.4) + 4));
          sucks.push({ k, x0: b.x, y0: b.y, life: 0 }); return false;
        }
        return true;
      });
      const SUCK = 0.2;
      sucks = sucks.filter((q) => { q.life += dt; if (q.life >= SUCK) { hits[q.k] = t; return false; } return true; });
      const ballAt = (x, y, r, alpha) => {
        ctx.globalAlpha = alpha;
        const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        gr.addColorStop(0, "#fffbe8"); gr.addColorStop(0.35, "#ffd968"); gr.addColorStop(0.8, "#e0920f"); gr.addColorStop(1, "#7a4600");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(x - r * 0.38, y - r * 0.42, r * 0.22, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      };
      ctx.globalCompositeOperation = "source-over";
      // balls being swallowed go under the slots, so they vanish inside them
      for (const q of sucks) {
        const k = q.life / SUCK, e = k * k * (3 - 2 * k), sl = SLOTS[q.k];
        const x = q.x0 + (sl.x - q.x0) * e, y = q.y0 + (sl.y - q.y0) * e;
        ballAt(A.x + x * A.w, A.y + y * A.h, rb * A.w * (1 - 0.75 * e), 1 - 0.6 * e);
      }
      // the slots: each one swells when a ball drops in, overshoots a little and settles
      if (live) {
        const cw = SLOT_IMG.naturalWidth / 5, ch = SLOT_IMG.naturalHeight, dw = SLOT_CELL * A.w, dh = dw * ch / cw;
        SLOTS.forEach((sl, k) => {
          const tau = t - hits[k], b = tau >= 0 && tau < 1.2 ? 0.42 * Math.exp(-6.5 * tau) * Math.sin(17 * tau) : 0;
          const cx = A.x + sl.x * A.w, cy = A.y + sl.y * A.h;
          ctx.save(); ctx.translate(cx, cy); ctx.scale(1 + b * 0.85, 1 + b);
          ctx.drawImage(SLOT_IMG, sl.c * cw, 0, cw, ch, -dw / 2, -dh / 2, dw, dh); ctx.restore();
          if (tau >= 0 && tau < 0.6) {   // a short flash of the slot's own colour
            ctx.globalCompositeOperation = "lighter";
            blob(ctx, cx, cy, dw * 0.75, "255,255,255", SLOT_GLOW[sl.c], 0.55 * (1 - tau / 0.6));
            ctx.globalCompositeOperation = "source-over";
          }
        });
      }
      ctx.globalCompositeOperation = "lighter";
      // a peg glows for a moment when a ball knocks it
      pegs.forEach((p, i) => { const age = t - pegHit[i]; if (age >= 0 && age < 0.35) blob(ctx, A.x + p[0] * A.w, A.y + p[1] * A.h, p[2] * A.w * 4.2, "255,250,235", "255,190,120", 0.85 * (1 - age / 0.35)); });
      for (const b of balls) b.tr.forEach((q, i) => blob(ctx, A.x + q[0] * A.w, A.y + q[1] * A.h, rb * A.w * (0.6 + i / 10), "255,220,120", "255,150,40", 0.05 * i));
      ctx.globalCompositeOperation = "source-over";
      for (const b of balls) ballAt(A.x + b.x * A.w, A.y + b.y * A.h, rb * A.w, 1);
    };
  };

  FX.case = (S) => {
    const T = 3.6; let P = [], done = -1;
    const COLS = ["#FFD45A", "#A78BFA", "#ffffff", "#FF6FB5", "#7DE3FF"];
    return (t, dt, ctx) => {
      const A = S.art, lt = t % T, cyc = Math.floor(t / T), o = [A.x + A.w * 0.5, A.y + A.h * 0.2];
      if (lt > 1.58 && done !== cyc) {
        done = cyc;
        for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + rnd(-1.15, 1.15), s = rnd(160, 420); P.push({ k: "conf", x: o[0], y: o[1], vx: Math.cos(a) * s, vy: Math.sin(a) * s, rot: R() * TAU, vr: rnd(-9, 9), fl: R() * TAU, vf: rnd(6, 14), w: rnd(4, 7), h: rnd(7, 11), c: COLS[i % 5], life: 0, max: rnd(1.6, 2.4) }); }
        for (let i = 0; i < 10; i++) P.push({ k: "tw", x: o[0] + rnd(-A.w * 0.7, A.w * 0.7), y: o[1] + rnd(-A.h * 0.5, A.h * 0.4), life: -rnd(0, 0.5), max: rnd(0.6, 1.1), r: rnd(6, 11) });
        P.push({ k: "pop", life: 0, max: 0.45 });
      }
      if (R() < dt * 3) P.push({ k: "tw", x: A.x + rnd(0, A.w), y: A.y + rnd(0, A.h), life: 0, max: rnd(0.6, 1), r: rnd(4, 8) });
      P = P.filter((p) => (p.life += dt) < p.max);
      for (const p of P) {
        if (p.life < 0) continue; const a = p.life / p.max;
        if (p.k === "conf") {
          p.vx *= 0.975; p.vy = p.vy * 0.975 + 260 * dt; p.vx += Math.sin(p.fl) * 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.fl += p.vf * dt;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.fl)); ctx.globalAlpha = a > 0.8 ? (1 - a) / 0.2 : 1;
          ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * 0.3); ctx.restore();
        }
        if (p.k === "tw") star(ctx, p.x, p.y, p.r, Math.sin(Math.PI * a));
        if (p.k === "pop") { ctx.globalCompositeOperation = "lighter"; blob(ctx, o[0], o[1], A.w * (0.4 + a), "255,255,240", "255,210,120", (1 - a) * 0.9); ctx.globalCompositeOperation = "source-over"; }
      }
    };
  };

  FX.slots = (S) => {
    let P = [], next = 0;
    return (t, dt, ctx) => {
      if (t > next) { next = t + rnd(0.12, 0.3); P.push({ x: rnd(S.W * 0.45, S.W * 0.98), y: -14, vx: rnd(-20, 20), vy: rnd(40, 110), ph: R() * TAU, vp: rnd(6, 12), r: rnd(6, 10), life: 0, max: 3, b: 0 }); }
      const floor = S.H - 10;
      P = P.filter((p) => (p.life += dt) < p.max && p.b < 3);
      for (const p of P) {
        p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.ph += p.vp * dt;
        if (p.y > floor - p.r) { p.y = floor - p.r; p.vy *= -0.38; p.vx *= 0.7; p.vp *= 0.6; p.b++; }
        const sx = Math.abs(Math.cos(p.ph)), a = p.life > 2.4 ? (3 - p.life) / 0.6 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y);
        ctx.fillStyle = "#8a5a00"; ctx.beginPath(); ctx.ellipse(0, 1.5, p.r * Math.max(0.12, sx), p.r, 0, 0, TAU); ctx.fill();
        const g = ctx.createLinearGradient(-p.r, -p.r, p.r, p.r); g.addColorStop(0, "#fff4c4"); g.addColorStop(0.45, "#ffcf4a"); g.addColorStop(1, "#c98a08");
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, p.r * Math.max(0.1, sx), p.r, 0, 0, TAU); ctx.fill();
        if (sx > 0.5) { ctx.strokeStyle = "rgba(255,240,190,.8)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, p.r * sx * 0.65, p.r * 0.65, 0, 0, TAU); ctx.stroke(); }
        ctx.restore();
      }
    };
  };

  FX.leaderboard = (S) => {
    let P = [];
    return (t, dt, ctx) => {
      const A = S.art;
      if (R() < dt * 14) P.push({ k: "gl", x: A.x + rnd(0.15, 0.85) * A.w, y: A.y + A.h * rnd(0.45, 0.95), vy: rnd(-34, -12), vx: rnd(-6, 6), life: 0, max: rnd(1.2, 2.2), r: rnd(0.8, 1.8) });
      if (R() < dt * 2.5) P.push({ k: "tw", x: A.x + rnd(0, A.w), y: A.y + rnd(0, A.h * 0.7), life: 0, max: rnd(0.6, 1), r: rnd(6, 11) });
      P = P.filter((p) => (p.life += dt) < p.max);
      for (const p of P) {
        const a = p.life / p.max;
        if (p.k === "gl") { p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalCompositeOperation = "lighter"; blob(ctx, p.x, p.y, p.r * 3, "255,250,225", "255,205,110", Math.sin(Math.PI * a) * 0.75); ctx.globalCompositeOperation = "source-over"; }
        else star(ctx, p.x, p.y, p.r, Math.sin(Math.PI * a));
      }
    };
  };

  FX.games = (S) => {
    let P = [], last = -1; const HOP = 2.4;
    return (t, dt, ctx) => {
      const A = S.art, k = Math.floor((t + HOP * 0.5) / HOP);
      if (k !== last) { last = k; for (let i = 0; i < 18; i++) { const dir = i % 2 ? 1 : -1; P.push({ k: "dust", x: A.x + A.w * 0.5 + rnd(-A.w * 0.2, A.w * 0.2), y: A.y + A.h * 0.9, vx: dir * rnd(40, 120), vy: rnd(-12, -2), life: 0, max: rnd(0.6, 1), r: rnd(5, 10) }); } }
      if (R() < dt * 3) P.push({ k: "tw", x: A.x + rnd(-0.1, 1.1) * A.w, y: A.y + rnd(0, A.h), life: 0, max: rnd(0.6, 1.1), r: rnd(5, 9) });
      P = P.filter((p) => (p.life += dt) < p.max);
      for (const p of P) {
        const a = p.life / p.max;
        if (p.k === "dust") { p.vx *= 0.94; p.vy *= 0.94; p.x += p.vx * dt; p.y += p.vy * dt; blob(ctx, p.x, p.y, p.r * (1 + a), "200,180,255", "120,90,200", 0.35 * (1 - a)); }
        else star(ctx, p.x, p.y, p.r, Math.sin(Math.PI * a));
      }
    };
  };

  /* ---------- engine ---------- */
  const states = new Map();
  if (location.hostname === "127.0.0.1") { window.__hzFx = states; window.__hzFxNew = (k, S) => FX[k](S); }   // local preview only
  function measure(S) {
    const s = S.slide.getBoundingClientRect(), art = S.slide.querySelector(ART[S.key]);
    const dpr = Math.min(2, devicePixelRatio || 1);
    S.W = s.width; S.H = s.height;
    if (S.cv.width !== Math.round(s.width * dpr) || S.cv.height !== Math.round(s.height * dpr)) { S.cv.width = Math.round(s.width * dpr); S.cv.height = Math.round(s.height * dpr); }
    S.dpr = dpr;
    if (art) {
      // measure the art at rest: take away the hop / sway offset it may have at this moment
      const a = art.getBoundingClientRect(), tr = (getComputedStyle(art).translate || "").split(" ");
      const ox = parseFloat(tr[0]) || 0, oy = parseFloat(tr[1]) || 0;
      S.art = { x: a.left - s.left - ox, y: a.top - s.top - oy, w: a.width || 1, h: a.height || 1 };
    }
  }
  function reset(S) {
    S.slide.querySelectorAll(".lxArtBomb,.lxArtGem").forEach((e) => { e.style.scale = e.style.rotate = e.style.opacity = e.style.translate = ""; });
    S.slide.style.translate = ""; S.shake = 0;
    const pi = S.slide.querySelector(".lxArtPlinko"); if (pi && pi.dataset.full && pi.src !== pi.dataset.full) pi.src = pi.dataset.full;   // slots back in the picture while the canvas is off
  }
  let raf = 0, lastT = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
    let any = false;
    states.forEach((S) => {
      const on = S.slide.classList.contains("is-on") && !document.hidden && S.slide.offsetParent !== null;
      if (!on) { if (S.running) { S.running = false; S.ctx.clearRect(0, 0, S.cv.width, S.cv.height); reset(S); } return; }
      if (!S.running) { S.running = true; S.t = 0; reset(S); measure(S); S.run = FX[S.key](S); }   // fresh state on every visit, so every loop plays in full
      any = true; S.t += dt;
      // re-measure now and then (layout can change), but never while the mine is blown away
      // (not the mine, which gets blown away, nor the dice, which hop and squash: those are measured once, at rest)
      if (S.key !== "mines" && S.key !== "games" && S.t % 1 < dt) measure(S);
      const c = S.ctx; c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); c.clearRect(0, 0, S.W, S.H);
      if (S.art) S.run(S.t, dt, c);
      if (S.shake > 0) { S.shake -= dt; const k = Math.max(0, S.shake / 0.4) * 4; S.slide.style.translate = `${rnd(-k, k).toFixed(1)}px ${rnd(-k, k).toFixed(1)}px`; } else if (S.slide.style.translate) S.slide.style.translate = "";
    });
    if (any) raf = requestAnimationFrame(frame); else setTimeout(kick, 400);
  }
  function kick() { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } }

  function init() {
    const hero = document.getElementById("lxHero"); if (!hero) return setTimeout(init, 400);
    hero.querySelectorAll(".lxSlide").forEach((sl) => {
      const key = sl.dataset.nav; if (!FX[key] || states.has(sl)) return;
      sl.querySelectorAll("img").forEach((im) => { im.loading = "eager"; });
      const cv = document.createElement("canvas"); cv.className = "hzFxCanvas"; cv.setAttribute("aria-hidden", "true"); sl.appendChild(cv);
      const S = { slide: sl, key, cv, ctx: cv.getContext("2d"), t: 0, running: false, shake: 0 };
      S.run = FX[key](S); states.set(sl, S); sl.classList.add("hzFxOn");
    });
    addEventListener("resize", () => states.forEach((S) => { if (S.running) { if (S.key === "mines") reset(S); measure(S); } }));
    new MutationObserver(kick).observe(hero, { subtree: true, attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", kick);
    kick();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
