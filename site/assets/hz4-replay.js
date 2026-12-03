/* LIVE WINS — tap a win to watch it again: the player, the game, the multiplier climbing to the
   final number and the payout. Built from the win announcement (player, game, multiplier, payout);
   the exact moves of the round are not stored, so the card says "win replay", not "round replay".
   Presentation only: nothing is written. */
(() => {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const ART = { dice: "games/dice/tile.jpg", mines: "games/mines/tile.jpg", plinko: "assets/plinko-tile.jpg", blackjack: "assets/blackjack-tile.jpg", roulette: "assets/roulette-tile.jpg", slots: "assets/le-voleur-bg.jpg", "le voleur": "assets/le-voleur-bg.jpg" };
  const VIEW = { dice: "dice", mines: "mines", plinko: "plinko", blackjack: "blackjack", roulette: "roulette", slots: "slots", "le voleur": "slots", case: "case", cases: "cases" };
  const num = (s) => parseFloat(String(s).replace(/[^\d.]/g, "")) || 0;
  const fmt = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/,/g, " ");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let root, raf = 0, timer = 0;

  function ensure() {
    if (root) return root;
    root = document.createElement("div"); root.id = "hzReplay"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "Win replay");
    document.body.appendChild(root);
    root.addEventListener("click", (e) => {
      if (e.target === root || e.target.closest(".hzRpX")) return close();
      const b = e.target.closest("button[data-rp]"); if (!b) return;
      if (b.dataset.rp === "again") play(root.__w);
      else { const v = b.dataset.rp; close(); const n = document.querySelector(`.navBtn[data-view="${v}"]`); if (n) n.click(); else location.hash = "#/" + v; }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && root.classList.contains("open")) close(); });
    return root;
  }
  function close() { cancelAnimationFrame(raf); clearTimeout(timer); root.classList.remove("open"); }

  function play(w) {
    cancelAnimationFrame(raf); clearTimeout(timer);
    const mult = num(w.mult), won = num(w.won), stake = mult > 0 ? won / mult : 0;
    const m = root.querySelector(".hzRpMult"), bar = root.querySelector(".hzRpBar i"), pay = root.querySelector(".hzRpPay"), dice = root.querySelector(".hzRpDice");
    m.classList.remove("done"); pay.textContent = "+0.00"; pay.classList.remove("win");
    if (dice) { dice.classList.add("hzRpRoll"); }
    const T = reduce ? 1 : 2400, t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / T), e = 1 - Math.pow(1 - p, 3);
      m.textContent = (1 + (mult - 1) * e).toFixed(2) + "×";
      bar.style.width = (e * 100).toFixed(1) + "%";
      pay.textContent = "+" + fmt(won * e);
      if (dice && Math.random() < .35) dice.querySelectorAll(".hzRpDie").forEach((d) => { d.textContent = 1 + Math.floor(Math.random() * 6); });
      if (p < 1) raf = requestAnimationFrame(step);
      else { m.textContent = w.mult + "×"; pay.textContent = "+" + w.won; m.classList.add("done"); pay.classList.add("win"); if (dice) dice.classList.remove("hzRpRoll"); }
    };
    timer = setTimeout(() => { raf = requestAnimationFrame(step); }, 350);
    root.querySelector(".hzRpStake").textContent = fmt(stake);
  }

  window.hzReplay = (w) => {
    ensure(); root.__w = w;
    const key = Object.keys(ART).find((k) => String(w.game).toLowerCase().includes(k)) || "";
    const view = VIEW[key] || "games";
    const isDice = key === "dice";
    root.innerHTML = `<div class="hzRp">
      <div class="hzRpArt" style="background-image:url('./${ART[key] || "assets/roulette-tile.jpg"}')"><span class="hzRpTag">Win replay</span><button class="hzRpX hzNoSkin" type="button" aria-label="Close">✕</button></div>
      <div class="hzRpWho"><span class="lxWinAva" style="${w.avaStyle || ""}" data-l="${esc(w.avaLetter || "")}"></span><div><b>${esc(w.name)}</b><span class="s">${esc(w.game)}</span></div></div>
      <div class="hzRpStage">
        ${isDice ? '<div class="hzRpDice"><span class="hzRpDie">?</span><span class="hzRpDie">?</span></div>' : ""}
        <div class="hzRpMult">1.00×</div>
        <div class="hzRpBar"><i></i></div>
        <div class="hzRpRow"><span>Bet</span><b class="hzRpStake">0.00</b></div>
        <div class="hzRpRow" style="margin-top:6px"><span>Won</span><b class="hzRpPay">+0.00</b></div>
      </div>
      <div class="hzRpBtns"><button class="btn" type="button" data-rp="again">Watch again</button><button class="btn purple" type="button" data-rp="${view}">Play ${esc(key ? w.game : "games")}</button></div>
    </div>`;
    requestAnimationFrame(() => root.classList.add("open"));
    play(w);
  };
})();
