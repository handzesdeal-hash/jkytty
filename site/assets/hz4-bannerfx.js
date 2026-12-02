/* HANDZES.BET — every banner has something moving: the mine explodes, Plinko balls drop, the daily case
   pops open, the trophy shines, the Wanted poster swings with coins falling, the dice hop.
   Builds an effects layer over each slide's 3D art; the motion itself is CSS (hz4-bannerfx.css). */
(() => {
  "use strict";
  const make = (cls, n = 1, fn) => Array.from({ length: n }, (_, i) => { const e = document.createElement("i"); e.className = cls; if (fn) fn(e, i); return e; });
  const FX = {
    mines: (fx) => {
      fx.append(...make("fxSpark"), ...make("fxFlash"), ...make("fxRing"), ...make("fxSmoke", 3, (e, i) => e.style.setProperty("--k", i)));
      fx.append(...make("fxFrag", 10, (e, i) => { const a = (i / 10) * Math.PI * 2 + 0.3; e.style.setProperty("--dx", Math.cos(a) * (60 + (i % 3) * 18) + "px"); e.style.setProperty("--dy", Math.sin(a) * (60 + (i % 2) * 22) + "px"); }));
    },
    plinko: (fx) => {
      const paths = [[0, -1, 1, 1, -1, 1, 1, 2], [0, 1, 1, -1, -1, -1, 1, -1], [0, -1, -1, 1, -1, -1, 1, -3], [0, 1, -1, 1, 1, 1, -1, 3]];
      paths.forEach((p, k) => {
        const b = document.createElement("i"); b.className = "fxBall"; b.style.setProperty("--d", k * 0.75 + "s");
        let x = 0; p.forEach((s, i) => { x += s; b.style.setProperty(`--x${i}`, x * 5.2 + "%"); });
        fx.appendChild(b);
      });
      fx.append(...make("fxSlotGlow"));
    },
    case: (fx) => {
      fx.append(...make("fxRays"), ...make("fxBurst"));
      fx.append(...make("fxConf", 14, (e, i) => { const a = -Math.PI / 2 + (i / 13 - 0.5) * 2.4; e.style.setProperty("--dx", Math.cos(a) * (50 + (i % 4) * 14) + "px"); e.style.setProperty("--dy", Math.sin(a) * (60 + (i % 3) * 16) + "px"); e.style.setProperty("--c", ["#FFD45A", "#A78BFA", "#fff", "#FF6FB5"][i % 4]); e.style.setProperty("--r", (i * 47) % 360 + "deg"); }));
    },
    leaderboard: (fx) => { fx.append(...make("fxRays"), ...make("fxStar", 5, (e, i) => { e.style.setProperty("--d", i * 0.45 + "s"); e.style.left = [12, 80, 22, 70, 50][i] + "%"; e.style.top = [20, 14, 70, 66, 4][i] + "%"; })); },
    slots: (fx) => { fx.append(...make("fxCoin", 6, (e, i) => { e.style.left = [8, 30, 55, 78, 18, 66][i] + "%"; e.style.setProperty("--d", i * 0.55 + "s"); e.style.setProperty("--s", 0.7 + (i % 3) * 0.18); })); },
    games: (fx) => { fx.append(...make("fxStar", 4, (e, i) => { e.style.setProperty("--d", i * 0.6 + "s"); e.style.left = [10, 84, 30, 70][i] + "%"; e.style.top = [16, 22, 82, 76][i] + "%"; })); },
  };
  const ART = { mines: ".lxArtBomb", plinko: ".lxArtPlinko", case: ".lxSlideIcon", leaderboard: ".lxTrophy", slots: ".lxSlideArt", games: ".lxSpinDice" };

  function place(slide) {
    const fx = slide.querySelector(".hzFx"), art = slide.querySelector(ART[slide.dataset.nav]);
    if (!fx || !art) return;
    const s = slide.getBoundingClientRect(), a = art.getBoundingClientRect();
    if (!s.width || !a.width) return;
    Object.assign(fx.style, { left: a.left - s.left + "px", top: a.top - s.top + "px", width: a.width + "px", height: a.height + "px" });
  }
  function init() {
    const hero = document.getElementById("lxHero"); if (!hero) return setTimeout(init, 400);
    const slides = [...hero.querySelectorAll(".lxSlide")];
    slides.forEach((sl) => {
      const k = sl.dataset.nav; if (!FX[k] || sl.querySelector(".hzFx")) return;
      const fx = document.createElement("div"); fx.className = "hzFx hzFx-" + k; fx.setAttribute("aria-hidden", "true");
      FX[k](fx); sl.appendChild(fx); sl.classList.add("hzFxOn");
    });
    const all = () => slides.forEach(place);
    new MutationObserver(() => requestAnimationFrame(all)).observe(hero, { subtree: true, attributes: true, attributeFilter: ["class"] });
    addEventListener("resize", () => requestAnimationFrame(all));
    slides.forEach((s) => s.querySelectorAll("img").forEach((im) => { im.loading = "eager"; im.addEventListener("load", all); }));
    setTimeout(all, 300); setTimeout(all, 1500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
