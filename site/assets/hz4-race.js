/* RACE — the monthly race as a show: aurora sky, the prize big, a live countdown, a lit podium with
   Blender trophies, the full ranking and a "your position" bar that stays in view. The home race card
   gets the same podium in a smaller size. Read only: it reads profiles like the old board did. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const fmt = (n) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/,/g, " ");
  const sb = () => window.__hzSb;
  const monthKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const monthName = () => new Date().toLocaleString("en-US", { month: "long" });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const HUES = [265, 290, 220, 320, 200, 250, 340];
  const hue = (s) => HUES[[...String(s || "?")].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
  const cd = () => `<div class="hzCd" aria-label="Race ends in">${["Days", "Hours", "Minutes", "Seconds"].map((l) => `<div class="hzCdBox"><b>00</b><span>${l}</span></div>`).join("")}</div>`;

  function ava(p, cls = "hzRAva") {
    const u = p && p.avatar_url && /^https?:|^data:/.test(p.avatar_url) ? p.avatar_url : null;
    if (u) return `<span class="${cls}" style="background-image:url('${esc(u)}')"></span>`;
    const n = (p && p.display_name) || "?";
    return `<span class="${cls} ltr" style="--h:${hue(n)}">${esc(n[0].toUpperCase())}</span>`;
  }
  function prizeText() { const b = $("#view-leaderboard .lbHero p b"); return ((b && b.textContent) || "+3.00").replace(/^\+/, "").trim(); }

  /* ---------- data, shared by both views, refreshed at most every 30 s ---------- */
  let cache = null, at = 0, busy = null, meId = null, me = null, players = 0;
  // ranks from the last visit, so the list can show who moved up or down
  const RK = "hzRaceRanks:" + monthKey();
  let prevRanks = null;
  try { prevRanks = JSON.parse(localStorage.getItem(RK) || "null"); } catch (_) { }
  function saveRanks(rows) { try { const m = {}; rows.forEach((r, i) => { m[r.id] = i + 1; }); localStorage.setItem(RK, JSON.stringify(m)); } catch (_) { } }
  async function load(force) {
    if (!force && cache && Date.now() - at < 30000) return cache;
    if (busy) return busy;
    busy = (async () => {
      try {
        const { data, error } = await sb().from("profiles").select("id,display_name,month_wager,avatar_url,is_public")
          .eq("month_key", monthKey()).gt("month_wager", 0).order("month_wager", { ascending: false }).limit(50);
        if (error) throw error;
        cache = (data || []).map((p) => ({ ...p, display_name: p.is_public === false ? "Hidden player" : (p.display_name || "Player") }));
        at = Date.now();
        try {
          const { count } = await sb().from("profiles").select("id", { count: "exact", head: true }).eq("month_key", monthKey()).gt("month_wager", 0);
          players = count || cache.length;
        } catch (_) { players = cache.length; }
        try {
          const { data: s } = await sb().auth.getSession(); meId = s?.session?.user?.id || null;
          me = null;
          if (meId) {
            const i = cache.findIndex((p) => p.id === meId);
            if (i >= 0) me = { rank: i + 1, wager: cache[i].month_wager };
            else {
              const { data: mine } = await sb().from("profiles").select("month_wager,month_key,display_name").eq("id", meId).maybeSingle();
              const w = mine && mine.month_key === monthKey() ? Number(mine.month_wager || 0) : 0;
              let rank = null;
              if (w > 0) {
                const { count } = await sb().from("profiles").select("id", { count: "exact", head: true }).eq("month_key", monthKey()).gt("month_wager", w);
                rank = (count || 0) + 1;
              }
              me = { rank, wager: w };
            }
          }
        } catch (_) { }
      } catch (e) { console.warn("race load", e); }
      busy = null; return cache;
    })();
    return busy;
  }

  /* ---------- podium ---------- */
  function podium(rows, compact) {
    const order = [[rows[1], 2], [rows[0], 1], [rows[2], 3]];
    return `<div class="hzPod${compact ? " compact" : ""}">` + order.map(([p, n]) => `
      <div class="hzPill p${n}" style="--d:${[1, 0, 2][[2, 1, 3].indexOf(n)] * 140}ms">
        <div class="hzTroWrap">${n === 1 ? '<i class="hzRays"></i><i class="hzSpark s1"></i><i class="hzSpark s2"></i><i class="hzSpark s3"></i><i class="hzSpark s4"></i>' : ""}<i class="hzHalo"></i>
          <img class="hzTro" src="./assets/3d/trophy-${n}.webp?v=2" alt="Place ${n}" draggable="false"></div>
        <div class="hzLid"></div>
        <div class="hzCol">
          ${p ? `${ava(p)}<div class="hzPN">${esc(p.display_name)}</div>
            <div class="hzPAmt" data-v="${Number(p.month_wager) || 0}">${fmt(p.month_wager)}</div><div class="hzPLbl">Wagered</div>
            ${n === 1 ? `<div class="hzPWin">Wins +${esc(prizeText())}</div>` : ""}`
          : `<span class="hzRAva empty">?</span><div class="hzPN dim">Open spot</div><div class="hzPLbl">Wager to take it</div>`}
        </div>
      </div>`).join("") + `</div>`;
  }

  /* ---------- race page ---------- */
  function countUp(el, to) {
    if (!el || el.dataset.done === String(to)) return;
    el.dataset.done = String(to);
    if (reduce) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 1300;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function buildPage() {
    const view = $("#view-leaderboard"); if (!view) return null;
    let root = $("#hzRace", view);
    if (!root) {
      view.classList.add("hzRaceOn");
      root = document.createElement("div"); root.id = "hzRace";
      root.innerHTML = `
        <div class="hzRHero">
          <div class="hzSky" aria-hidden="true"><i class="shim"></i><i class="stars"></i></div>
          <div class="hzRTitle"></div>
          <div class="hzRBig"><img src="./assets/3d/cash.webp" alt="" aria-hidden="true"><span>0.00</span></div>
          <div class="hzRSub">goes to 1st place on the 1st</div>
          <div class="hzREnds">Ends in</div>${cd()}
          <div class="hzRLive"><i></i><b>LIVE</b><span class="pl">0 players racing</span></div>
          <div class="hzRPod"></div>
        </div>
        <div class="hzRTabs" role="tablist"><button type="button" class="hzNoSkin on" data-t="month" role="tab">This month</button><button type="button" class="hzNoSkin" data-t="day" role="tab">Last 24 hours</button><i></i></div>
        <div class="hzRList">
          <div class="hzRHead"><span>#</span><span>Player</span><span>Wagered</span></div>
          <ol class="hzRRows"></ol>
        </div>
        <div class="hzRMe" hidden></div>`;
      const sec = $(".section", view) || view; sec.prepend(root);
      root.querySelector(".hzRTabs").addEventListener("click", (e) => {
        const b = e.target.closest("button[data-t]"); if (!b) return;
        root.querySelectorAll(".hzRTabs button").forEach((x) => x.classList.toggle("on", x === b));
        view.classList.toggle("hzT24", b.dataset.t === "day");
      });
      // the seconds box gives a small tick each second
      setInterval(() => { const sBox = root.querySelector(".hzCd .hzCdBox:last-child"); if (!sBox || reduce || !root.offsetParent) return;
        sBox.classList.remove("tk"); void sBox.offsetWidth; sBox.classList.add("tk"); }, 1000);
    }
    return root;
  }
  function renderPage(rows) {
    const root = buildPage(); if (!root) return;
    $(".hzRTitle", root).textContent = `${monthName()} Race ${new Date().getFullYear()}`;
    countUp($(".hzRBig span", root), Number(prizeText().replace(/[^\d.]/g, "")) || 0);
    $(".hzRPod", root).innerHTML = rows.length ? podium(rows, false)
      : `<div class="hzREmpty"><b>The ${esc(monthName())} race is wide open</b><span>Nobody has wagered yet. Your first bet puts you in 1st place.</span><button type="button" class="hzRBtn hzNoSkin" onclick="location.hash='#/games'">Play now</button></div>`;
    const rest = rows.slice(3);
    $(".hzRList", root).hidden = !rest.length;
    const top = Number(rows[0] && rows[0].month_wager) || 1;
    const move = (p, rank) => {
      if (!prevRanks) return "";
      const was = prevRanks[p.id];
      if (!was) return `<i class="mv new">NEW</i>`;
      if (was > rank) return `<i class="mv up">▲${was - rank}</i>`;
      if (was < rank) return `<i class="mv dn">▼${rank - was}</i>`;
      return "";
    };
    $(".hzRRows", root).innerHTML = rest.map((p, k) => `<li class="${p.id === meId ? "me" : ""}" style="--i:${k}"><span class="r">${k + 4}</span>
      <span class="n">${ava(p, "hzRAva sm")}<span class="nw"><em>${esc(p.display_name)}${move(p, k + 4)}</em><span class="bar"><i style="width:${Math.max(3, Math.min(100, (Number(p.month_wager) || 0) / top * 100)).toFixed(1)}%"></i></span></span></span>
      <b>${fmt(p.month_wager)}</b></li>`).join("");
    const pl = $(".hzRLive .pl", root); if (pl) pl.textContent = `${players || rows.length} player${(players || rows.length) === 1 ? "" : "s"} racing`;
    // podium amounts count up the first time they are shown
    root.querySelectorAll(".hzPAmt[data-v]").forEach((el) => countUp(el, Number(el.dataset.v)));
    const bar = $(".hzRMe", root);
    if (meId && me) {
      bar.hidden = false;
      bar.innerHTML = `<div><span>Your position</span><b>${me.rank ? "#" + me.rank : "Not ranked yet"}</b></div><div><span>Wagered</span><b>${fmt(me.wager)}</b></div>
        ${me.rank === 1 ? `<div class="lead">You're in the lead</div>` : me.rank && cache[me.rank - 2] ? `<div class="gap"><span>To pass #${me.rank - 1}</span><b>${fmt(cache[me.rank - 2].month_wager - me.wager + 0.01)}</b></div>` : ""}
        <span class="meBar"><i style="width:${me.rank === 1 ? 100 : me.rank && cache[me.rank - 2] ? Math.max(3, Math.min(100, me.wager / cache[me.rank - 2].month_wager * 100)).toFixed(1) : 0}%"></i></span>`;
    } else bar.hidden = true;
  }

  /* ---------- home card ---------- */
  function renderHome(rows) {
    const old = $("#lxPodium"); if (!old) return;
    const panel = old.closest(".lxPanel") || old.parentElement;
    panel.classList.add("hzRaceCard");
    let box = $(".hzHomePod", panel);
    if (!box) { box = document.createElement("div"); box.className = "hzHomePod"; old.before(box); }
    box.innerHTML = rows.length ? podium(rows, true) : `<div class="hzREmpty"><b>The ${esc(monthName())} race is wide open</b><span>Your first bet puts you in 1st place.</span></div>`;
  }

  function confetti() {
    const hero = $("#hzRace .hzRHero"); if (!hero || reduce) return;
    const box = document.createElement("div"); box.className = "hzConf"; box.setAttribute("aria-hidden", "true");
    const C = ["#FFD45A", "#FFF1B8", "#B794FF", "#8B5CF6", "#FF9AD5", "#FFFFFF"];
    let h = "";
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * 100, d = Math.random() * 600, t = 1800 + Math.random() * 1600, r = Math.random() * 720 - 360, w = 5 + Math.random() * 6;
      h += `<i style="left:${x.toFixed(1)}%;--d:${d | 0}ms;--t:${t | 0}ms;--r:${r | 0}deg;--x:${(Math.random() * 60 - 30) | 0}px;width:${w.toFixed(1)}px;height:${(w * (Math.random() < .5 ? .45 : 1.4)).toFixed(1)}px;background:${C[i % C.length]}"></i>`;
    }
    box.innerHTML = h; hero.appendChild(box); setTimeout(() => box.remove(), 4200);
  }
  let shownAt = 0;
  let lastSig = "";
  async function tick(force) {
    const page = $("#view-leaderboard"), home = $("#view-home");
    const pageOn = page && page.offsetParent !== null, homeOn = home && home.offsetParent !== null;
    if (!pageOn && !homeOn) return;
    if (!sb()) return;
    const rows = await load(force); if (!rows) return;
    const sig = JSON.stringify([rows.map((r) => [r.id, r.month_wager, r.avatar_url]), me, pageOn, homeOn]);
    if (sig === lastSig && !force) return; lastSig = sig;
    if (pageOn) {
      renderPage(rows);
      if (Date.now() - shownAt > 5000) { shownAt = Date.now(); confetti(); }
      saveRanks(rows);
    }
    if (homeOn) renderHome(rows);
  }
  function init() {
    tick(true);
    setInterval(() => tick(false), 2500);
    addEventListener("hashchange", () => setTimeout(() => { lastSig = ""; const s = $("#hzRace .hzRBig span"); if (s) s.dataset.done = ""; document.querySelectorAll("#hzRace .hzPAmt").forEach((x) => { x.dataset.done = ""; }); tick(false); }, 120));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
