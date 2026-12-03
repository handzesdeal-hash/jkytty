/* HANDZES.BET v4 — the light follows the device. On phones the roulette table, banners and podium
   catch a moving sheen and lean a few degrees as you tilt the phone; on desktop the mouse does it. */
(() => {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const SEL = ".rt3Stage, .lxHero, .lxPodium, .lbHero";
  const MAX = 6;                                  // degrees of lean
  let gx = 0, gy = 0, tx = 0, ty = 0, raf = 0, hasGyro = false;

  function decorate() {
    document.querySelectorAll(SEL).forEach((el) => { if (!el.classList.contains("hz4-sheen")) el.classList.add("hz4-sheen", "hz4-tilt3d"); });
  }
  function paint() {
    raf = 0;
    gx += (tx - gx) * 0.18; gy += (ty - gy) * 0.18;
    document.querySelectorAll(".hz4-sheen").forEach((el) => {
      el.style.setProperty("--gx", (50 + gx * 45).toFixed(1) + "%");
      el.style.setProperty("--gy", (40 + gy * 40).toFixed(1) + "%");
      el.style.setProperty("--ry", (gx * MAX).toFixed(2) + "deg");
      el.style.setProperty("--rx", (-gy * MAX * 0.7).toFixed(2) + "deg");
    });
    if (Math.abs(tx - gx) > 0.002 || Math.abs(ty - gy) > 0.002) raf = requestAnimationFrame(paint);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(paint); };

  // phone tilt
  function onOrient(e) {
    if (e.gamma == null) return; hasGyro = true;
    tx = Math.max(-1, Math.min(1, e.gamma / 30));            // left / right
    ty = Math.max(-1, Math.min(1, ((e.beta || 0) - 45) / 30)); // forward / back around a natural holding angle
    kick();
  }
  function enableGyro() {
    const D = window.DeviceOrientationEvent;
    if (!D) return;
    if (typeof D.requestPermission === "function") {
      window.__hzSuppressRecoverUntil = Date.now() + 10000;   // the system dialog is not a tab switch
      D.requestPermission().then((s) => {
        window.__hzSuppressRecoverUntil = Date.now() + 1500;
        try { localStorage.setItem("hz_tilt", s === "granted" ? "on" : "no"); } catch (_) {}
        if (s === "granted") addEventListener("deviceorientation", onOrient);
      }).catch(() => { window.__hzSuppressRecoverUntil = 0; });
    } else addEventListener("deviceorientation", onOrient);
  }
  window.hzEnableTilt = enableGyro;   // the profile menu offers this instead of a pill on the home page
  function offerTilt() {
    return;
    const place = () => {
      const hero = document.getElementById("lxHero"); if (!hero || document.getElementById("hzTiltPill")) return !!hero;
      const b = document.createElement("div"); b.id = "hzTiltPill";
      b.innerHTML = `<button type="button" class="hzTiltYes">✦ Turn on tilt shine</button><button type="button" class="hzTiltNo" aria-label="No thanks">✕</button>`;
      hero.after(b);
      b.querySelector(".hzTiltYes").addEventListener("click", () => { enableGyro(); b.remove(); });
      b.querySelector(".hzTiltNo").addEventListener("click", () => { try { localStorage.setItem("hz_tilt", "no"); } catch (_) {} b.remove(); });
      return true;
    };
    if (!place()) { const t = setInterval(() => { if (place()) clearInterval(t); }, 800); }
  }
  // desktop: the pointer plays the light
  document.addEventListener("pointermove", (e) => {
    if (hasGyro || e.pointerType !== "mouse") return;
    const el = e.target.closest && e.target.closest(".hz4-sheen"); if (!el) { tx = ty = 0; kick(); return; }
    const r = el.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2 * 0.6; ty = ((e.clientY - r.top) / r.height - 0.5) * 2 * 0.6; kick();
  }, { passive: true });

  function init() {
    decorate();
    new MutationObserver(decorate).observe(document.body, { childList: true, subtree: true });
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") {
      // iPhone: never pop the system question by surprise (it used to fire on the first tap, often a bet).
      // A small pill on the home page asks once; the answer is remembered.
      let pref = null; try { pref = localStorage.getItem("hz_tilt"); } catch (_) {}
      if (pref === "on") { /* permission is per visit on iOS; ask again only from the pill */ }
      if (pref !== "no") offerTilt();
    } else enableGyro();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
