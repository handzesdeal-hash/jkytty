/* HANDZES.BET v4 — long info and rules text folds into a small "Details ›" toggle.
   Minimal by default; tap to read more. Only presentation: the text itself is unchanged. */
(() => {
  "use strict";
  const MIN = 55;                         // characters before a text block gets folded
  const SKIP = "#view-home, table, .chatPanel, .lxPanel, .toast, .overlay .modalHd, .rt3, .lbHero, .sbStage, .lvStage, button, label, .hz4-fold";

  function isTextBlock(el) {
    if (el.closest(SKIP)) return false;
    if (el.querySelector("input,select,button,textarea,canvas,img,table")) return false;
    const t = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (t.length < MIN) return false;
    // only the innermost block that holds the text
    return ![...el.children].some((c) => (c.textContent || "").trim().length >= MIN && getComputedStyle(c).display !== "inline");
  }

  function fold(el) {
    if (el.dataset.hz4Fold) return; el.dataset.hz4Fold = "1";
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "hz4-fold"; btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = `<span>Details</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
    el.classList.add("hz4-folded");
    el.parentElement.insertBefore(btn, el);
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      btn.querySelector("span").textContent = open ? "Hide" : "Details";
      el.classList.toggle("hz4-open", open);
    });
  }

  function scan(root = document) {
    root.querySelectorAll("#app section[id^='view-'] .sub, #app section[id^='view-'] .muted, #app section[id^='view-'] p, #app section[id^='view-'] .bjBlock > div, #app section[id^='view-'] .sbInfoBody, #app section[id^='view-'] .sbSheetNote, #app section[id^='view-'] .sbGateNote, .modalBd p, .modalBd .muted")
      .forEach((el) => { if (isTextBlock(el)) fold(el); });
  }

  function init() {
    scan();
    let t = 0;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 400); }).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
