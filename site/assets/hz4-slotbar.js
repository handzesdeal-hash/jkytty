/* SLOT BAR — one control bar for both slots, in the style of the big slot studios:
   Buy bonus disc, then a dark bar with a menu, balance, bet (with up / down), a big spin and autoplay.
   Every control here simply presses the game's own (hidden) button, and every number is read back
   from the game, so the game logic is untouched. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const GAMES = [
    { c: "sbClient", host: (c) => c.querySelector(".sbCab"), where: "append", bal: "sbBal", bet: "sbBetVal", win: "sbWinVal",
      up: "sbBetUp", down: "sbBetDown", spin: "sbSpinBtn", busy: "sbBusy", auto: "sbAutoBtn", autoTxt: "sbAutoTxt", turbo: "sbTurboBtn", sound: "sbSoundBtn", info: "sbInfoBtn", buy: "sbBuyBtn",
      cost: () => { const n = $("sbTotalBet"); return n ? n.textContent.trim() : ""; } },
    { c: "lvClient", host: (c) => c.querySelector(".lvScene"), where: "after", bal: "lvBal", bet: "lvBetVal", win: "lvWinVal",
      up: "lvBetUp", down: "lvBetDown", spin: "lvSpinBtn", busy: "lvBusy", auto: "lvAutoBtn", autoTxt: "lvAutoTxt", turbo: "lvTurboBtn", sound: "lvSoundBtn", info: "lvInfoBtn", buy: "lvBuyBtn",
      cost: () => {
        const m = (($("lvClient") || document).querySelector(".lvBetCol em") || {}).textContent || "";
        if (/^TOTAL\s/i.test(m)) return m.replace(/^TOTAL\s*/i, "").trim();
        const g = $("lvBuyGrid"); if (!g) return "";
        const f = g.querySelector('[data-buy="rainbow"].lvOn') ? 6.9 : g.querySelector('[data-buy="hunt"].lvOn') ? 5.2 : 1;
        return f > 1 ? (num(txt("lvBetVal")) * f).toFixed(2) : "";
      } },
  ];
  const ICON = {
    menu: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 5.5h18v2.6H3zm0 5.2h18v2.6H3zm0 5.2h18v2.6H3z"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="m5.6 3.8 6.4 6.4 6.4-6.4 1.8 1.8-6.4 6.4 6.4 6.4-1.8 1.8-6.4-6.4-6.4 6.4-1.8-1.8 6.4-6.4-6.4-6.4z"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M10.6 4h2.8v6.6H20v2.8h-6.6V20h-2.8v-6.6H4v-2.8h6.6z"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 10.6h16v2.8H4z"/></svg>',
    spin: '<svg viewBox="0 0 48 48"><path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M35.2 15.8A14 14 0 1 0 38 24"/><path fill="currentColor" d="M39.6 9.6 38.4 20.2c-.1.9-1.1 1.3-1.8.8l-8.3-6.2c-.7-.5-.5-1.6.3-1.8l10-3.9c.6-.2 1.1.2 1 .5z"/></svg>',
    auto: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M20 12a8 8 0 1 1-2.6-5.9"/><path fill="currentColor" d="M20.8 3.2v5.6h-5.6z"/><path fill="currentColor" d="M10 8.6v6.8l5.4-3.4z"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 9.5v5h4l5 4.5v-14L7 9.5zm13.5 2.5a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
    turbo: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13.6 1.8 4.2 13.3c-.4.5 0 1.2.6 1.2h5.6l-1.3 7.1c-.1.7.8 1.1 1.2.5l9.4-11.5c.4-.5 0-1.2-.6-1.2h-5.6l1.3-7.1c.1-.7-.8-1.1-1.2-.5z"/></svg>',
    info: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1.2 15h-2.4v-6.4h2.4zM12 9.1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></svg>',
  };
  const num = (t) => parseFloat(String(t).replace(/[^\d.\-]/g, "")) || 0;
  const press = (id) => { const b = $(id); if (b && !b.disabled) b.click(); };
  const txt = (id) => { const n = $(id); return n ? (n.value !== undefined && n.tagName === "INPUT" ? n.value : n.textContent).trim() : ""; };

  function build(g) {
    const client = $(g.c); if (!client || client.querySelector(".hzSB")) return;
    const host = g.host(client); if (!host) return;
    client.classList.add("hzHasSB");
    const w = document.createElement("div"); w.className = "hzSB";
    w.innerHTML = `
      <div class="hzSBStats">
        <div><span>Balance</span><b data-v="bal">0.00</b></div>
        <div class="w"><span>Win</span><b data-v="win">0.00</b></div>
        <div class="hzSBBet"><span data-v="betLbl">Bet</span><b data-v="bet">1.00</b></div>
      </div>
      <div class="hzSBRow">
        <button type="button" class="hzSBBuy hzNoSkin" data-a="buy"><b>BUY</b><span>BONUS</span></button>
        <button type="button" class="hzSBRound hzNoSkin" data-a="down" aria-label="Lower bet">${ICON.down}</button>
        <button type="button" class="hzSBSpin hzNoSkin" data-a="spin" aria-label="Spin">${ICON.spin}</button>
        <button type="button" class="hzSBRound hzNoSkin" data-a="up" aria-label="Raise bet">${ICON.up}</button>
        <div class="hzSBSide">
          <button type="button" class="hzSBSmall hzNoSkin" data-a="auto" aria-label="Autoplay">${ICON.auto}<i data-v="autoN"></i></button>
          <button type="button" class="hzSBSmall hzNoSkin" data-a="turbo" aria-label="Turbo">${ICON.turbo}</button>
        </div>
      </div>`;
    if (g.where === "append") host.appendChild(w); else host.after(w);
    w.addEventListener("click", (e) => {
      const b = e.target.closest("[data-a]"); if (!b) return;
      const a = b.dataset.a;
      press(g[a]); setTimeout(sync, 30);
    });
    const v = (k) => w.querySelector(`[data-v="${k}"]`);
    const set = (n, t) => { if (n && n.textContent !== t) n.textContent = t; };
    function sync() {
      set(v("bal"), txt(g.bal)); set(v("win"), txt(g.win) || "0.00");
      // with Bandit Bet / Bonushunt / Rainbow on, one spin costs more than the bet:
      // show that cost big in orange, and the plain bet small under it
      const base = txt(g.bet), cost = g.cost ? g.cost() : "";
      const boost = !!cost && num(cost) > num(base) + 0.001;
      w.querySelector(".hzSBBet").classList.toggle("boost", boost);
      set(v("bet"), boost ? cost : base); set(v("betLbl"), boost ? "Bet " + base : "Bet");
      const sp = $(g.spin), au = $(g.auto), tu = $(g.turbo);
      const busy = !!(sp && (sp.disabled || sp.classList.contains(g.busy)));
      w.querySelector(".hzSBSpin").classList.toggle("busy", busy);
      const on = !!(au && au.classList.contains("sbOn"));
      w.querySelector('[data-a="auto"]').classList.toggle("on", on);
      set(v("autoN"), on ? txt(g.autoTxt) : "");
      w.querySelector('[data-a="turbo"]').classList.toggle("on", !!(tu && tu.classList.contains("sbOn")));
      const by = $(g.buy); w.querySelector(".hzSBBuy").classList.toggle("on", !!(by && by.classList.contains("sbOn")));
    }
    // both bonus menus get the same title
    const hd = client.querySelector('[id$="BuyMenu"] .sbSheetHd h4'); if (hd) hd.textContent = "Bonus buy";
    setInterval(() => { if (client.offsetParent) sync(); }, 200);
    sync();
  }
  const run = () => GAMES.forEach(build);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
