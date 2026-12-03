/* TOP BAR — the HZ logo takes you back home, and the profile ring follows the level bar. */
(() => {
  "use strict";
  function goHome() {
    const n = document.querySelector('.navBtn[data-view="home"]');
    if (n) n.click(); else location.hash = "#/home";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function wire() {
    const logo = document.querySelector(".topbar .tbLeft");
    if (logo && !logo.dataset.hzHome) {
      logo.dataset.hzHome = "1";
      logo.setAttribute("role", "link"); logo.setAttribute("aria-label", "Home"); logo.tabIndex = 0;
      logo.addEventListener("click", goHome);
      logo.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goHome(); } });
    }
  }
  function ring() {
    const f = document.getElementById("lvlFill"), b = document.getElementById("profileBtn");
    if (f && b) { const w = f.style.width || "0%"; if (b.style.getPropertyValue("--hzLvl") !== w) b.style.setProperty("--hzLvl", w); }
  }
  function init() { wire(); ring(); setInterval(ring, 1500); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
