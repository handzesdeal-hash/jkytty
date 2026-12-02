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

  const BOOM = new Image(); BOOM.decoding = "async"; BOOM.src = "./assets/3d/boom.webp?v=55";   // loaded once, used by every explosion
  /* ---------- per-banner effects ---------- */
  const FX = {};

  FX.mines = (S) => {
    const T = 3.4, F = 1.3, bomb = S.slide.querySelector(".lxArtBomb"), gem = S.slide.querySelector(".lxArtGem");
    let P = [], boomDone = -1, boomAt = -9;
    const sheet = BOOM; const SC = 8, SR = 6, SN = 48, SDUR = 2.3;   // Blender fire + smoke simulation, 48 frames
    return (t, dt, ctx) => {
      const lt = t % T, cyc = Math.floor(t / T), A = S.art;
      const fuse = [A.x + A.w * 0.64, A.y + A.h * 0.075], c = [A.x + A.w * 0.5, A.y + A.h * 0.6];
      // bomb + gem driven from here so everything stays in sync
      if (bomb) {
        if (lt < F) { const k = lt / F; bomb.style.rotate = (Math.sin(lt * (18 + 30 * k)) * 7 * k * k).toFixed(2) + "deg"; bomb.style.scale = (1 + 0.1 * k * k * k).toFixed(3); bomb.style.opacity = "1"; }
        else if (lt < 2.85) { bomb.style.scale = "0"; bomb.style.opacity = "0"; }
        else { const k = Math.min(1, (lt - 2.85) / 0.4); const s = k < 0.7 ? k / 0.7 * 1.12 : 1.12 - (k - 0.7) / 0.3 * 0.12; bomb.style.scale = s.toFixed(3); bomb.style.opacity = "1"; bomb.style.rotate = "0deg"; }
      }
      if (gem) {
        if (lt > 1.55 && lt < 2.8) { const k = (lt - 1.55) / 0.25; const s = k < 1 ? k * 1.35 : Math.max(1, 1.35 - (k - 1) * 0.6); gem.style.scale = s.toFixed(3); gem.style.opacity = lt > 2.55 ? ((2.8 - lt) / 0.25).toFixed(2) : "1"; gem.style.translate = `0 ${(-Math.min(1, k) * 22).toFixed(1)}px`; }
        else { gem.style.opacity = "0"; gem.style.scale = "0.3"; }
      }
      // fuse sparks
      if (lt < F) for (let i = 0; i < 3; i++) P.push({ k: "spark", x: fuse[0], y: fuse[1], vx: rnd(-90, 90), vy: rnd(-140, 10), life: 0, max: rnd(0.25, 0.55) });
      // the blast
      if (lt >= F && boomDone !== cyc) {
        boomDone = cyc; S.shake = 0.4; boomAt = t;
        P.push({ k: "flash", life: 0, max: 0.22 }, { k: "glow", life: 0, max: 0.9 }, { k: "ring", life: 0.02, max: 0.5 }, { k: "ring", life: -0.06, max: 0.7, thin: 1 });
        for (let i = 0; i < (sheet.complete && sheet.naturalWidth ? 34 : 90); i++) { const a = R() * TAU, s = rnd(30, 260) * (R() < 0.3 ? 0.4 : 1); P.push({ k: "fire", x: c[0] + rnd(-8, 8), y: c[1] + rnd(-8, 8), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.75 - 40, life: -rnd(0, 0.08), max: rnd(0.5, 1.15), r0: rnd(5, 12), r1: rnd(22, 48), j: R() * 10 }); }
        for (let i = 0; i < (sheet.complete && sheet.naturalWidth ? 12 : 34); i++) { const a = R() * TAU, s = rnd(10, 90); P.push({ k: "smoke", x: c[0] + rnd(-16, 16), y: c[1] + rnd(-12, 12), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6 - rnd(25, 55), life: -rnd(0.02, 0.25), max: rnd(1.5, 2.3), r0: rnd(12, 20), r1: rnd(55, 95) }); }
        for (let i = 0; i < 70; i++) { const a = R() * TAU, s = rnd(160, 520); P.push({ k: "ember", x: c[0], y: c[1], vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0, max: rnd(0.4, 1.1) }); }
        for (let i = 0; i < 12; i++) { const a = R() * TAU, s = rnd(120, 300); P.push({ k: "debris", x: c[0], y: c[1], vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, rot: R() * TAU, vr: rnd(-12, 12), sz: rnd(4, 9), life: 0, max: rnd(0.8, 1.3) }); }
      }
      // simulate + draw (smoke under, fire over)
      P = P.filter((p) => (p.life += dt) < p.max);
      ctx.globalCompositeOperation = "source-over";
      for (const p of P) {
        if (p.life < 0) continue; const a = p.life / p.max;
        if (p.k === "smoke") { p.vx *= 0.97; p.vy = p.vy * 0.97 - 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const r = p.r0 + (p.r1 - p.r0) * Math.sqrt(a); blob(ctx, p.x, p.y, r, "52,45,62", "28,24,36", (sheet.complete && sheet.naturalWidth ? 0.22 : 0.72) * Math.sin(Math.PI * Math.min(1, a * 1.25))); }
        if (p.k === "debris") { p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = 1 - a * a; ctx.fillStyle = "#17121f";
          ctx.beginPath(); ctx.moveTo(-p.sz, -p.sz * 0.6); ctx.lineTo(p.sz, -p.sz * 0.3); ctx.lineTo(p.sz * 0.6, p.sz * 0.7); ctx.lineTo(-p.sz * 0.7, p.sz * 0.5); ctx.closePath(); ctx.fill();
          if (a < 0.4) { ctx.strokeStyle = `rgba(255,150,60,${0.9 - a * 2})`; ctx.lineWidth = 1.2; ctx.stroke(); } ctx.restore(); }
      }
      // the simulated fireball and smoke from Blender
      const bt = t - boomAt;
      if (bt >= 0 && bt < SDUR && sheet.complete && sheet.naturalWidth) {
        const fi = Math.min(SN - 1, Math.floor((bt / SDUR) * SN)), fw = sheet.naturalWidth / SC, fh = sheet.naturalHeight / SR;
        const size = A.w * 1.5, dx = c[0] - size * 0.5, dy = c[1] - size * 0.6;
        ctx.globalAlpha = bt > SDUR - 0.3 ? (SDUR - bt) / 0.3 : 1;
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
      if (lt < F) blob(ctx, fuse[0], fuse[1], 16 + Math.sin(t * 40) * 3, "255,240,200", "255,140,40", 0.9);
      ctx.globalCompositeOperation = "source-over";
    };
  };

  FX.plinko = (S) => {
    let pegs = null, pr = 3, balls = [], next = 0, glows = [];
    const img = S.slide.querySelector(".lxArtPlinko");
    function findPegs() {   // white dots in the board image become collision pegs
      if (!img || !img.complete || !img.naturalWidth) return;
      const w = 160, h = Math.round(160 * img.naturalHeight / img.naturalWidth), cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      const c = cv.getContext("2d"); c.drawImage(img, 0, 0, w, h); let d; try { d = c.getImageData(0, 0, w, h).data; } catch (_) { return; }
      const on = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], al = d[i * 4 + 3]; on[i] = al > 200 && r > 225 && g > 225 && b > 225 ? 1 : 0; }
      const seen = new Uint8Array(w * h), out = [];
      for (let i = 0; i < w * h; i++) {
        if (!on[i] || seen[i]) continue;
        const st = [i]; seen[i] = 1; let n = 0, sx = 0, sy = 0;
        while (st.length) { const j = st.pop(), x = j % w, y = (j / w) | 0; n++; sx += x; sy += y;
          for (const q of [j - 1, j + 1, j - w, j + w]) if (q >= 0 && q < w * h && on[q] && !seen[q] && Math.abs((q % w) - x) <= 1) { seen[q] = 1; st.push(q); } }
        if (n >= 2 && n <= 60) out.push([sx / n / w, sy / n / h, Math.sqrt(n / Math.PI) / w]);
      }
      if (out.length >= 12) { pegs = out; pr = out.reduce((s, p) => s + p[2], 0) / out.length; }
    }
    return (t, dt, ctx) => {
      const A = S.art; if (!pegs) { findPegs(); if (!pegs) return; }
      const top = Math.min(...pegs.map((p) => p[1])), bottom = Math.max(...pegs.map((p) => p[1]));
      if (t > next && balls.length < 7) { next = t + rnd(0.45, 0.8); balls.push({ x: 0.5 + rnd(-0.015, 0.015), y: top - 0.08, vx: 0, vy: 0, tr: [] }); }
      const g = 5.2, rb = Math.max(pr * 1.5, 0.026), sub = 5, h = dt / sub, asp = A.h / A.w;
      for (const b of balls) { if (Math.abs(b.vx) + Math.abs(b.vy) < 0.08) b.vx += (R() < 0.5 ? -1 : 1) * 0.25; }   // never rest on a peg
      for (const b of balls) for (let s = 0; s < sub; s++) {
        b.vy += g * h; b.vx *= 0.992; b.vx = Math.max(-0.32, Math.min(0.32, b.vx)); b.x += b.vx * h; b.y += b.vy * h; b.x = Math.max(0.04, Math.min(0.96, b.x));
        for (const p of pegs) {
          const dx = b.x - p[0], dy = (b.y - p[1]) * asp, dist = Math.hypot(dx, dy), m = rb + p[2];
          if (dist < m && dist > 1e-6) {
            const nx = dx / dist, ny = dy / dist; b.x = p[0] + nx * m; b.y = p[1] + (ny * m) / asp;
            const vn = b.vx * nx + b.vy * asp * ny; if (vn < 0) { b.vx -= 1.35 * vn * nx; b.vy -= (1.35 * vn * ny) / asp; b.vx += rnd(-0.05, 0.05); if (Math.abs(nx) < 0.15) b.vx += (R() < 0.5 ? -1 : 1) * 0.12; }
          }
        }
      }
      ctx.globalCompositeOperation = "source-over";
      balls = balls.filter((b) => {
        b.tr.push([b.x, b.y]); if (b.tr.length > 7) b.tr.shift();
        if (b.y > bottom + 0.06) { glows.push({ x: b.x, life: 0 }); return false; }
        return true;
      });
      ctx.globalCompositeOperation = "lighter";
      glows = glows.filter((gl) => (gl.life += dt) < 0.6);
      for (const gl of glows) blob(ctx, A.x + gl.x * A.w, A.y + (bottom + 0.08) * A.h, A.w * 0.12, "255,240,170", "255,170,60", 0.9 * (1 - gl.life / 0.6));
      for (const b of balls) b.tr.forEach((q, i) => blob(ctx, A.x + q[0] * A.w, A.y + q[1] * A.h, rb * A.w * (0.6 + i / 10), "255,220,120", "255,150,40", 0.06 * i));
      ctx.globalCompositeOperation = "source-over";
      for (const b of balls) {
        const x = A.x + b.x * A.w, y = A.y + b.y * A.h, r = rb * A.w;
        const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        gr.addColorStop(0, "#fffbe8"); gr.addColorStop(0.35, "#ffd968"); gr.addColorStop(0.8, "#e0920f"); gr.addColorStop(1, "#8a5200");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
    };
  };

  FX.case = (S) => {
    const T = 3.6; let P = [], done = -1;
    const COLS = ["#FFD45A", "#A78BFA", "#ffffff", "#FF6FB5", "#7DE3FF"];
    return (t, dt, ctx) => {
      const A = S.art, lt = t % T, cyc = Math.floor(t / T), o = [A.x + A.w * 0.5, A.y + A.h * 0.28];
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
      if (R() < dt * 26) P.push({ k: "gl", x: A.x + rnd(0.1, 0.9) * A.w, y: A.y + A.h * rnd(0.55, 1), vy: rnd(-40, -15), vx: rnd(-8, 8), life: 0, max: rnd(1.2, 2.2), r: rnd(1, 2.4) });
      if (R() < dt * 2.5) P.push({ k: "tw", x: A.x + rnd(0, A.w), y: A.y + rnd(0, A.h * 0.7), life: 0, max: rnd(0.6, 1), r: rnd(6, 11) });
      P = P.filter((p) => (p.life += dt) < p.max);
      for (const p of P) {
        const a = p.life / p.max;
        if (p.k === "gl") { p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalCompositeOperation = "lighter"; blob(ctx, p.x, p.y, p.r * 3, "255,240,180", "255,190,60", Math.sin(Math.PI * a) * 0.9); ctx.globalCompositeOperation = "source-over"; }
        else star(ctx, p.x, p.y, p.r, Math.sin(Math.PI * a));
      }
    };
  };

  FX.games = (S) => {
    let P = [], last = -1; const HOP = 2.4;
    return (t, dt, ctx) => {
      const A = S.art, k = Math.floor((t + HOP * 0.5) / HOP);
      if (k !== last) { last = k; for (let i = 0; i < 18; i++) { const dir = i % 2 ? 1 : -1; P.push({ k: "dust", x: A.x + A.w * 0.5 + rnd(-A.w * 0.2, A.w * 0.2), y: A.y + A.h * 0.86, vx: dir * rnd(30, 110), vy: rnd(-30, -5), life: 0, max: rnd(0.6, 1), r: rnd(6, 12) }); } }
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
    if (art) { const a = art.getBoundingClientRect(); S.art = { x: a.left - s.left, y: a.top - s.top, w: a.width || 1, h: a.height || 1 }; }
  }
  function reset(S) {
    S.slide.querySelectorAll(".lxArtBomb,.lxArtGem").forEach((e) => { e.style.scale = e.style.rotate = e.style.opacity = e.style.translate = ""; });
    S.slide.style.translate = ""; S.shake = 0;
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
      if (S.key !== "mines" && S.t % 1 < dt) measure(S);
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
