/* HANDZES.BET — a bet box never holds more than your balance.
   Every game's stake box (typed, ½, 2×, Max, chip buttons) is checked: if the amount is above what you
   have, it is brought down to your balance and a short note says why. Signed out = no limit shown here
   (the game asks you to sign in when you play). */
(() => {
  "use strict";
  const IDS = ["diceStakeInput", "minesStake", "rouBetAmt", "bjStake", "bjStakeM", "mStake", "bjSidePairs", "bjSideBust", "bjSidePairsM", "bjSideBustM"];
  const bal = () => (typeof window.__hzBal === "function" ? window.__hzBal() : null);
  const money = (v) => (Math.floor(v * 100) / 100).toFixed(2);
  let tipEl = null, tipT = 0;
  function tip(el, msg) {
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "hzStakeTip"; tipEl.setAttribute("role", "status"); document.body.appendChild(tipEl); }
    const r = el.getBoundingClientRect();
    tipEl.textContent = msg;
    tipEl.style.left = Math.max(8, Math.min(window.innerWidth - 228, r.left)) + "px";
    tipEl.style.top = Math.max(8, r.top - 38) + "px";
    tipEl.classList.add("show"); el.classList.add("hzStakeOver");
    clearTimeout(tipT); tipT = setTimeout(() => { tipEl.classList.remove("show"); el.classList.remove("hzStakeOver"); }, 2200);
  }
  // side bets share the balance with the main blackjack stake
  const GROUP = { bjStake: ["bjSidePairs", "bjSideBust"], bjSidePairs: ["bjStake", "bjSideBust"], bjSideBust: ["bjStake", "bjSidePairs"],
    bjStakeM: ["bjSidePairsM", "bjSideBustM"], bjSidePairsM: ["bjStakeM", "bjSideBustM"], bjSideBustM: ["bjStakeM", "bjSidePairsM"] };
  let busy = false;
  function check(el, quiet) {
    if (busy || !el || !IDS.includes(el.id)) return;
    const b = bal(); if (b === null) return;
    const v = parseFloat(String(el.value).replace(",", "."));
    if (!Number.isFinite(v)) return;
    let others = 0;
    (GROUP[el.id] || []).forEach((id) => { const o = document.getElementById(id); if (o) others += parseFloat(o.value) || 0; });
    const cap = Math.max(0, Math.floor((b - others) * 100) / 100);
    if (v <= cap + 1e-9) return;
    busy = true;
    el.value = money(cap);
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
    busy = false;
    if (!quiet) tip(el, b < 0.01 ? "Your balance is 0.00, add funds to bet" : others > 0 ? `Max ${money(cap)} with your side bets` : `Max bet is your balance: ${money(b)}`);
  }
  document.addEventListener("input", (e) => check(e.target), true);
  document.addEventListener("change", (e) => check(e.target), true);
  // ½ / 2× / Max / chip buttons set the box without an input event: look again right after any tap
  // (only taps inside that game's own section show the note; other taps fix the box quietly)
  document.addEventListener("click", (e) => {
    const t = e.target;
    setTimeout(() => IDS.forEach((id) => { const el = document.getElementById(id); if (!el || !el.offsetParent) return; const sec = el.closest("section, .section"); check(el, !(sec && t instanceof Node && sec.contains(t))); }), 0);
  }, true);
})();
