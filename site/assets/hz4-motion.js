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
    if (typeof D.requestPermission === "function") {        // iPhone asks once, on a tap
      D.requestPermission().then((s) => { if (s === "granted") addEventListener("deviceorientation", onOrient); }).catch(() => {});
    } else addEventListener("deviceorientation", onOrient);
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
      const once = () => { enableGyro(); removeEventListener("touchend", once); };
      addEventListener("touchend", once, { passive: true });
    } else enableGyro();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
