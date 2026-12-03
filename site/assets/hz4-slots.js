/* SLOTS — both slot games have their own hand-made controls (round spin button, gold coin,
   toggles). Keep the site-wide purple button skin off them so they look as designed. */
(() => {
  const mark = () => document.querySelectorAll("#sbClient button:not(.hzNoSkin), #lvClient button:not(.hzNoSkin)").forEach((b) => b.classList.add("hzNoSkin"));
  const init = () => {
    mark();
    ["sbClient", "lvClient"].forEach((id) => { const n = document.getElementById(id); if (n) new MutationObserver(mark).observe(n, { childList: true, subtree: true }); });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
/* info strip under each slot: RTP, max win, volatility and a "How to play" link to the game's own rules */
(() => {
  const GAMES = {
    sbClient: { info: "sbInfoBtn", chips: [["RTP", "96.15%"], ["Max", "10 000×", "g"], ["", "High vol"]] },
    lvClient: { info: "lvInfoBtn", chips: [["RTP", "96.2%"], ["Max", "10 000×", "g"], ["", "Medium vol"]] },
  };
  const add = () => Object.entries(GAMES).forEach(([id, g]) => {
    const c = document.getElementById(id); if (!c || c.querySelector(".hzSlotInfo")) return;
    const d = document.createElement("div"); d.className = "hzSlotInfo";
    d.innerHTML = g.chips.map(([k, v, cl]) => `<span class="c ${cl || ""}"><i>${k}</i>${v}</span>`).join("") + `<button type="button" class="how hzNoSkin">How to play</button>`;
    d.querySelector(".how").onclick = () => { const b = document.getElementById(g.info); if (b) b.click(); };
    c.appendChild(d);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
})();
/* filled icons for the control buttons (the outline ones looked thin and generic) */
(() => {
  const I = {
    turbo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.6 1.8 4.2 13.3c-.4.5 0 1.2.6 1.2h5.6l-1.3 7.1c-.1.7.8 1.1 1.2.5l9.4-11.5c.4-.5 0-1.2-.6-1.2h-5.6l1.3-7.1c.1-.7-.8-1.1-1.2-.5z"/></svg>',
    auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.2v13.6c0 .8.9 1.3 1.6.8l10-6.8c.6-.4.6-1.2 0-1.6l-10-6.8C8.9 3.9 8 4.4 8 5.2z"/></svg>',
    buy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.5 7.5V7a3.5 3.5 0 0 1 7 0v.5H19l1.2 13.5H3.8L5 7.5zm2 0h3V7a1.5 1.5 0 0 0-3 0z"/></svg>',
    spin: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" d="M11.5 19.5A13.5 13.5 0 0 1 34 12.2"/><path fill="currentColor" d="M38.5 6.5v11.2c0 .9-1 1.4-1.7.8l-9-7.4c-.7-.6-.3-1.7.6-1.8l8.9-3.6c.6-.2 1.2.2 1.2.8z"/><path fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" d="M36.5 28.5A13.5 13.5 0 0 1 14 35.8"/><path fill="currentColor" d="M9.5 41.5V30.3c0-.9 1-1.4 1.7-.8l9 7.4c.7.6.3 1.7-.6 1.8l-8.9 3.6c-.6.2-1.2-.2-1.2-.8z"/></svg>',
  };
  const swap = (id, k) => { const b = document.getElementById(id); if (!b || b.dataset.hzIc) return; const s = b.querySelector("svg"); if (!s) return; s.outerHTML = I[k]; b.dataset.hzIc = "1"; };
  const run = () => { swap("sbTurboBtn", "turbo"); swap("sbAutoBtn", "auto"); swap("sbBuyBtn", "buy"); swap("lvTurboBtn", "turbo"); swap("lvAutoBtn", "auto"); swap("lvBuyBtn", "buy"); swap("lvSpinBtn", "spin");
    const sb = document.querySelector("#sbSpinBtn .sbSpinIco"); if (sb && !sb.dataset.hzIc) { sb.innerHTML = I.spin; sb.dataset.hzIc = "1"; }
    const bl = document.querySelector("#sbBuyBtn span"); if (bl) bl.textContent = "BUY"; };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();

/* Silver Bandit: same layout as Le Voleur. The balance bar joins the control grid, and
   Bandit Bet moves into the Buy menu as an on/off option (it still uses the game's own toggle). */
(() => {
  const run = () => {
    const bottom = document.querySelector("#sbClient .sbCabBottom"), strip = document.querySelector("#sbClient .sbBalStrip");
    if (bottom && strip && strip.parentElement !== bottom) {
      bottom.appendChild(strip);
      const sp = [...strip.children].filter((n) => n.tagName === "SPAN" && !n.classList.contains("sbBalDot"));
      ["hzBal", "hzBet", "hzWin"].forEach((c, i) => sp[i] && sp[i].classList.add(c));
    }
    const ante = document.getElementById("sbAnteBtn"), grid = document.querySelector("#sbBuyMenu .sbBuyGrid"), buy = document.getElementById("sbBuyBtn");
    if (ante && grid && !document.getElementById("hzAnteOpt")) {
      const o = document.createElement("button"); o.type = "button"; o.id = "hzAnteOpt"; o.className = "sbBuyOpt hzAnteOpt hzNoSkin";
      o.innerHTML = '<span class="sbBuyName">BANDIT BET</span><span class="sbBuyDesc">Each spin costs 2× your bet and the bonus comes about 3× more often. Wins still count from your normal bet.</span><span class="hzAnteRow"><span class="sbBuyMult">2× bet · per spin</span><span class="hzAnteSw" aria-hidden="true"></span></span>';
      o.onclick = () => ante.click();
      grid.prepend(o);
      const sync = () => { const on = ante.classList.contains("sbOn"); o.classList.toggle("on", on); o.setAttribute("aria-pressed", on); if (buy) buy.classList.toggle("sbOn", on); };
      new MutationObserver(sync).observe(ante, { attributes: true, attributeFilter: ["class"] }); sync();
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
