/* PROFILE — tab switch + mark the chosen colour dot. Presentation only. */
(() => {
  const root = document.getElementById("profileOverlay"); if (!root) return;
  root.addEventListener("click", (e) => {
    const t = e.target.closest(".pfTabs button[data-pf]");
    if (t) {
      root.querySelectorAll(".pfTabs button").forEach((b) => b.classList.toggle("on", b === t));
      root.querySelectorAll(".pfPane").forEach((p) => p.classList.toggle("on", p.dataset.pane === t.dataset.pf));
      return;
    }
    const d = e.target.closest(".pfDot");
    if (d) root.querySelectorAll(".pfDot").forEach((x) => x.classList.toggle("sel", x === d));
  });
})();
