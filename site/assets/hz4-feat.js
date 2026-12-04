/* HANDZES.BET — features borrowed from the big casino lobbies, built on our own data:
   a live countdown (days / hours / minutes / seconds) on the race, the prize shown big, win cards with
   the game's picture in the live strip, initials avatars in the ranking tables, and a profile menu on
   the avatar with the level progress and quick links. Presentation only: every link uses the page's own
   navigation and nothing is written to the database. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const pad = (n) => String(n).padStart(2, "0");

  /* ---------- race countdown ---------- */
  function left() {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + 1, 1), ms = Math.max(0, end - now);
    return [Math.floor(ms / 864e5), Math.floor(ms / 36e5) % 24, Math.floor(ms / 6e4) % 60, Math.floor(ms / 1e3) % 60];
  }
  const cdHTML = () => `<div class="hzCd" aria-label="Race ends in">${["Days", "Hours", "Minutes", "Seconds"].map((l) => `<div class="hzCdBox"><b>00</b><span>${l}</span></div>`).join("")}</div>`;
  function tickCd() {
    const v = left();
    document.querySelectorAll(".hzCd").forEach((cd) => cd.querySelectorAll("b").forEach((b, i) => { const t = pad(v[i]); if (b.textContent !== t) b.textContent = t; }));
  }
  function raceHero() {
    const hero = $("#view-leaderboard .lbHero"); if (!hero || hero.querySelector(".hzPrize")) return;
    const prize = (hero.querySelector("p b") || {}).textContent || "";
    const text = hero.querySelector(".lbHeroText"); const ends = hero.querySelector(".lbEnds");
    const box = document.createElement("div"); box.className = "hzPrize";
    box.innerHTML = `<span class="hzPrizeLbl">Prize pool, top 5</span><div class="hzPrizeAmt">${esc(prize.replace(/^\+/, ""))}<i class="hzGem" aria-hidden="true"></i></div><span class="hzPrizeLbl">Ends in</span>${cdHTML()}`;
    if (ends) ends.replaceWith(box); else if (text) text.appendChild(box);
  }
  function homeRace() {
    const panel = [...document.querySelectorAll("#view-home .lxPanel")].find((p) => p.querySelector("#lxPodium"));
    if (!panel || panel.querySelector(".hzCd")) return;
    const hd = panel.querySelector(".lxPanelHd"); if (!hd) return;
    const wrap = document.createElement("div"); wrap.className = "hzCdRow"; wrap.innerHTML = `<span>Ends in</span>${cdHTML()}`;
    hd.after(wrap);
  }

  /* ---------- live strip: each win as a card with the game's picture ---------- */
  const THUMB = { dice: "games/dice/tile.jpg", mines: "games/mines/tile.jpg", plinko: "assets/plinko-tile.jpg", blackjack: "assets/blackjack-tile.jpg", roulette: "assets/roulette-tile.jpg", slots: "assets/le-voleur-bg.jpg", "le voleur": "assets/le-voleur-bg.jpg" };
  function winCards() {
    document.querySelectorAll("#lxTickerTrack .lxWin:not(.hzCard):not([data-w])").forEach((w) => {
      w.classList.add("hzCard");
      const txt = (w.textContent || "").toLowerCase();
      const key = Object.keys(THUMB).find((k) => txt.includes(k));
      if (key && !w.querySelector(".lxWinAva")) w.insertAdjacentHTML("afterbegin", `<img class="hzWinThumb" src="./${THUMB[key]}" alt="" loading="lazy">`);
    });
  }

  /* ---------- ranking tables: initials avatars ---------- */
  const HUES = [265, 290, 220, 320, 200, 250, 340];
  function avatars() {
    document.querySelectorAll("#lbBody tr, #lbBodyDay tr").forEach((tr) => {
      const td = tr.cells && tr.cells[1]; if (!td || td.querySelector(".hzAv") || tr.cells.length < 3) return;
      const name = td.textContent.trim(); if (!name) return;
      const h = HUES[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % HUES.length];
      td.innerHTML = `<span class="hzAvName"><span class="hzAv" style="--h:${h}">${esc(name[0].toUpperCase())}</span>${esc(name)}</span>`;
    });
  }

  /* ---------- profile menu on the avatar ---------- */
  function profileMenu() {
    const btn = $("#profileBtn"); if (!btn || btn.dataset.hzMenu) return;
    btn.dataset.hzMenu = "1";
    const openProfile = btn.onclick;
    const menu = document.createElement("div"); menu.id = "hzPMenu"; menu.setAttribute("role", "menu"); document.body.appendChild(menu);
    const go = (v) => { const n = document.querySelector(`.navBtn[data-view="${v}"]`); if (n) n.click(); else location.hash = "#/" + v; };
    function build() {
      const name = ($("#topUser") || {}).textContent || "Player";
      const lvl = ($("#topLevel") || {}).textContent || "";
      const fill = ($("#lvlFill") || {}).style ? $("#lvlFill").style.width : "0%";
      const prog = ($("#lvlProg") || {}).textContent || "", pct = ($("#lvlPct") || {}).textContent || "";
      const av = btn.querySelector(".avatar"); const avStyle = av ? av.getAttribute("style") || "" : "";
      const admin = !!document.querySelector('.navBtn[data-view="admin"]') && getComputedStyle(document.querySelector('.navBtn[data-view="admin"]')).display !== "none";
      menu.innerHTML = `<div class="hzPMHead"><span class="avatar hzPMAv" style="${esc(avStyle)}"></span><div><b>${esc(name)}</b><span class="hzPMLvl">${esc(lvl || "Level")}</span></div></div>
        <div class="hzPMBar"><i style="width:${esc(fill || "0%")}"></i></div><div class="hzPMProg"><span>${esc(prog)}</span><span>${esc(pct)}</span></div>
        <div class="hzPMList">
          <button type="button" data-a="profile">Profile & stats</button>
          <button type="button" data-a="friends">Friends</button>
          <button type="button" data-a="wallet">Wallet</button>
          <button type="button" data-a="bets">My bets</button>
          <button type="button" data-a="case">Daily case</button>
          <button type="button" data-a="leaderboard">Monthly race</button>
          ${admin ? '<button type="button" data-a="admin">Admin</button>' : ""}
          ${window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function" ? '<button type="button" data-a="tilt">Turn on tilt shine</button>' : ""}
          <button type="button" data-a="out" class="hzPMOut">Sign out</button>
        </div>`;
    }
    const close = () => { menu.classList.remove("open"); document.removeEventListener("pointerdown", outside, true); };
    const outside = (e) => { if (!menu.contains(e.target) && !btn.contains(e.target)) close(); };
    btn.addEventListener("click", (e) => {
      e.stopImmediatePropagation(); e.preventDefault();
      if (menu.classList.contains("open")) return close();
      build(); const r = btn.getBoundingClientRect();
      menu.style.top = r.bottom + 8 + "px"; menu.style.right = Math.max(8, innerWidth - r.right) + "px";
      menu.classList.add("open"); document.addEventListener("pointerdown", outside, true);
    }, true);
    menu.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-a]"); if (!b) return; const a = b.dataset.a; close();
      if (a === "profile") { if (typeof openProfile === "function") openProfile(); }
      else if (a === "friends") { if (window.hzOpenFriends) window.hzOpenFriends(); }
      else if (a === "wallet") { const w = $("#walletBtn"); if (w) w.click(); }
      else if (a === "tilt") { if (window.hzEnableTilt) window.hzEnableTilt(); }
      else if (a === "out") { const s = $("#signOutBtn"); if (s) s.click(); }
      else go(a);
    });
  }

  function decorate() { raceHero(); homeRace(); winCards(); avatars(); profileMenu(); tickCd(); }
  function init() {
    decorate(); setInterval(tickCd, 1000);
    let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(decorate, 250); }).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
