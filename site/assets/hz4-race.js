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
  let cache = null, at = 0, busy = null, meId = null, me = null;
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
        <img class="hzTro" src="./assets/3d/trophy-${n}.webp" alt="Place ${n}" draggable="false">
        <div class="hzCol">
          ${p ? `${ava(p)}<div class="hzPN">${esc(p.display_name)}</div>
            <div class="hzPAmt">${fmt(p.month_wager)}</div><div class="hzPLbl">Wagered</div>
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
          <div class="hzSky" aria-hidden="true"><i></i><i></i><i></i>
            <svg class="hzHills" viewBox="0 0 400 90" preserveAspectRatio="none"><path d="M0 62 L38 40 L70 54 L112 22 L150 50 L190 34 L232 58 L270 28 L318 52 L356 36 L400 50 V90 H0Z" fill="#0d0819"/><path d="M0 74 L50 58 L96 70 L150 52 L210 72 L262 56 L320 70 L372 60 L400 66 V90 H0Z" fill="#090512"/></svg>
          </div>
          <div class="hzRTitle"></div>
          <div class="hzRBig"><img src="./assets/3d/cash.webp" alt="" aria-hidden="true"><span>0.00</span></div>
          <div class="hzRSub">goes to 1st place on the 1st</div>
          <div class="hzREnds">Ends in</div>${cd()}
          <div class="hzRPod"></div>
        </div>
        <div class="hzRList">
          <div class="hzRHead"><span>#</span><span>Player</span><span>Wagered</span></div>
          <ol class="hzRRows"></ol>
        </div>
        <div class="hzRMe" hidden></div>`;
      const sec = $(".section", view) || view; sec.prepend(root);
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
    $(".hzRRows", root).innerHTML = rest.map((p, k) => `<li class="${p.id === meId ? "me" : ""}"><span class="r">${k + 4}</span><span class="n">${ava(p, "hzRAva sm")}<em>${esc(p.display_name)}</em></span><b>${fmt(p.month_wager)}</b></li>`).join("");
    const bar = $(".hzRMe", root);
    if (meId && me) {
      bar.hidden = false;
      bar.innerHTML = `<div><span>Your position</span><b>${me.rank ? "#" + me.rank : "Not ranked yet"}</b></div><div><span>Wagered</span><b>${fmt(me.wager)}</b></div>
        ${me.rank === 1 ? `<div class="lead">You're in the lead</div>` : me.rank && cache[me.rank - 2] ? `<div class="gap"><span>To pass #${me.rank - 1}</span><b>${fmt(cache[me.rank - 2].month_wager - me.wager + 0.01)}</b></div>` : ""}`;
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

  let lastSig = "";
  async function tick(force) {
    const page = $("#view-leaderboard"), home = $("#view-home");
    const pageOn = page && page.offsetParent !== null, homeOn = home && home.offsetParent !== null;
    if (!pageOn && !homeOn) return;
    if (!sb()) return;
    const rows = await load(force); if (!rows) return;
    const sig = JSON.stringify([rows.map((r) => [r.id, r.month_wager, r.avatar_url]), me, pageOn, homeOn]);
    if (sig === lastSig && !force) return; lastSig = sig;
    if (pageOn) renderPage(rows);
    if (homeOn) renderHome(rows);
  }
  function init() {
    tick(true);
    setInterval(() => tick(false), 2500);
    addEventListener("hashchange", () => setTimeout(() => { lastSig = ""; const s = $("#hzRace .hzRBig span"); if (s) s.dataset.done = ""; tick(false); }, 120));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
