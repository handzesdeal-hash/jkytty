/* HANDZES.BET v4 lobby: hero carousel, live wins, monthly race, my card.
   Reads data only (never writes). Uses the page's Supabase client. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const fmt = (n) => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/,/g, " ");
  const go = (v) => { location.hash = "#/" + v; };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const monthName = new Date().toLocaleString("en-US", { month: "long" });

  /* ---------- carousel ---------- */
  function carousel() {
    const hero = $("#lxHero"); if (!hero) return;
    const slides = [...hero.querySelectorAll(".lxSlide")], dots = [...hero.querySelectorAll(".lxDot")];
    const DUR = 6500; hero.style.setProperty("--lxDur", DUR + "ms");
    let i = 0, t = 0, paused = false;
    const show = (n) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle("is-on", k === i));
      dots.forEach((d, k) => { d.classList.remove("is-on"); if (k === i) { void d.offsetWidth; d.classList.add("is-on"); } });
      clearTimeout(t); if (!reduce) t = setTimeout(next, DUR);
    };
    const next = () => { if (paused || document.hidden) { t = setTimeout(next, 800); return; } show(i + 1); };
    dots.forEach((d, k) => d.addEventListener("click", (e) => { e.stopPropagation(); show(k); }));
    slides.forEach((s) => s.addEventListener("click", () => go(s.dataset.nav)));
    hero.addEventListener("mouseenter", () => (paused = true));
    hero.addEventListener("mouseleave", () => (paused = false));
    let x0 = null;
    hero.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
    hero.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
    show(0);
  }


  /* ---------- Blender turntables: play the frames from a sprite sheet ---------- */
  function spinners() {
    const els = [...document.querySelectorAll(".lxSpin[data-sprite]")]; if (!els.length) return;
    const st = els.map((el) => {
      const img = new Image(); img.decoding = "async"; img.src = el.dataset.sprite;
      const n = +el.dataset.frames || 48, cols = +el.dataset.cols || 8, rows = Math.ceil(n / cols);
      img.onload = () => { el.style.backgroundImage = `url("${el.dataset.sprite}")`; el.style.backgroundSize = `${cols * 100}% ${rows * 100}%`; el.classList.add("is-ready"); };
      return { el, n, cols, rows, fps: +el.dataset.fps || 20, f: 0, acc: 0, mx: 0, my: 0 };
    });
    let last = performance.now(), raf = 0;
    const slide = els[0].closest(".lxSlide");
    const show = (s) => { const c = s.f % s.cols, r = Math.floor(s.f / s.cols); s.el.style.backgroundPosition = `${s.cols > 1 ? (c / (s.cols - 1)) * 100 : 0}% ${s.rows > 1 ? (r / (s.rows - 1)) * 100 : 0}%`; };
    const tick = (t) => {
      const dt = Math.min(100, t - last); last = t;
      for (const s of st) { s.acc += dt; const step = 1000 / s.fps; while (s.acc >= step) { s.acc -= step; s.f = (s.f + 1) % s.n; } show(s); }
      raf = (slide && !slide.classList.contains("is-on")) || document.hidden ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf && !reduce) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    st.forEach(show);
    if (slide) new MutationObserver(kick).observe(slide, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", kick);
    // parallax: the renders lean toward the pointer
    if (slide && !reduce) slide.addEventListener("pointermove", (e) => {
      const r = slide.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      st.forEach((s, i) => { const k = i ? 26 : 14; s.el.style.translate = `${(x * k).toFixed(1)}px ${(y * k).toFixed(1)}px`; });
    });
    kick();
  }


  /* ---------- games row filter ---------- */
  const GROUP = { dice: "originals", mines: "originals", plinko: "originals", blackjack: "table", roulette: "table", slots: "slots", cases: "more", trading: "more", crash: "more", keno: "more" };
  function filters() {
    const row = $("#gamesGridHome"); const btns = [...document.querySelectorAll(".lxFilter")]; if (!row || !btns.length) return;
    let cur = "all";
    const nameOf = (t) => ((t.querySelector("img")?.alt) || (t.querySelector(".gName")?.textContent) || "").trim().toLowerCase();
    const apply = () => { [...row.children].forEach((t) => { const g = GROUP[nameOf(t)] || "more"; t.style.display = cur === "all" || g === cur ? "" : "none"; }); row.scrollTo({ left: 0 }); };
    btns.forEach((b) => b.addEventListener("click", () => { cur = b.dataset.filter; btns.forEach((x) => x.classList.toggle("active", x === b)); apply(); }));
    new MutationObserver(apply).observe(row, { childList: true });
  }

  /* ---------- row arrows ---------- */
  function arrows() {
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest(".lxArrow"); if (!b) return;
      const row = document.getElementById(b.dataset.scroll); if (!row) return;
      row.scrollBy({ left: Number(b.dataset.dir) * row.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
    });
  }

  /* ---------- my card mirrors the top bar ---------- */
  function myCard() {
    const map = () => {
      const pts = $("#topPts"), user = $("#topUser"), lvl = $("#topLevel"), prog = $("#lvlProg"), fill = $("#lvlFill");
      if ($("#lxMeName") && user) $("#lxMeName").textContent = user.textContent.trim() || "Player";
      if ($("#lxMeTier") && lvl) $("#lxMeTier").textContent = (lvl.textContent || "").trim() || "Level 1";
      if ($("#lxMeProg") && prog) $("#lxMeProg").textContent = (prog.textContent || "").trim();
      if ($("#lxMeFill") && fill) $("#lxMeFill").style.width = fill.style.width || "0%";
      const a = $(".topbar .avatar"), b = $("#lxMe .avatar");
      if (a && b) { b.style.cssText = a.style.cssText; b.innerHTML = a.innerHTML; b.className = a.className + " lxMeAva"; }
    };
    const mo = new MutationObserver(map);
    ["#topPts", "#topUser", "#topLevel", "#lvlProg", "#lvlFill", ".topbar .avatar"].forEach((s) => { const n = $(s); if (n) mo.observe(n, { childList: true, characterData: true, subtree: true, attributes: true }); });
    map();
  }

  /* ---------- data ---------- */
  const sb = () => window.__hzSb;
  async function myMonth() {
    try {
      const { data: s } = await sb().auth.getSession(); const id = s?.session?.user?.id; if (!id) return;
      const { data } = await sb().from("profiles").select("month_wager,month_key").eq("id", id).maybeSingle();
      if (data && $("#lxMeMonth")) $("#lxMeMonth").textContent = fmt(data.month_key === monthKey() ? data.month_wager : 0);
    } catch (_) { }
  }

  function avatarFor(p) {
    const u = p.avatar_url && /^https?:|^data:/.test(p.avatar_url) ? p.avatar_url : null;
    return u ? `<span class="avatar" style="background:center/cover url('${esc(u)}')"></span>`
      : `<span class="avatar" style="background:linear-gradient(135deg,#4C7DFF,#22D47E)"></span>`;
  }
  async function race() {
    try {
      const { data, error } = await sb().from("profiles").select("id,display_name,month_wager,avatar_url,is_public")
        .eq("month_key", monthKey()).gt("month_wager", 0).order("month_wager", { ascending: false }).limit(6);
      if (error) throw error;
      const rows = (data || []).map((p) => ({ ...p, display_name: p.is_public === false ? "Hidden player" : p.display_name || "Player" }));
      document.querySelectorAll("#view-home .lxPanelHd h3").forEach((h) => { if (/race$/i.test(h.textContent)) h.textContent = `${monthName} race`; });
      const mini = $("#lxRaceMini");
      if (mini) mini.innerHTML = rows.slice(0, 3).map((p, k) => `<li><span class="r">${k + 1}</span><span class="n">${esc(p.display_name)}</span><b>${fmt(p.month_wager)}</b></li>`).join("");
      const t = $("#lbHeroTitle"); if (t) t.textContent = `${monthName} race`;
      const order = [rows[1], rows[0], rows[2]];
      const cls = ["second", "first", "third"], place = [2, 1, 3];
      for (const pod of [$("#lxPodium"), $("#lbPodium")]) { if (!pod) continue;
      if (!rows.length) { pod.innerHTML = `<div class="lxRaceEmpty"><b>The ${esc(monthName)} race is wide open</b><span>Nobody has wagered yet. Your first bet puts you in 1st place.</span><button class="btn purple" type="button" onclick="location.hash='#/games'">Play now</button></div>`; continue; }
      pod.innerHTML = `<div class="lxPodRow">` + order.map((p, k) => p ? `<div class="lxStep ${cls[k]}" style="--d:${[1,0,2][k] * 120}ms"><span class="lxAvaWrap">${avatarFor(p)}<img class="lxMedal" src="./assets/3d/medal-${place[k]}.webp" alt="${place[k]}"/></span><div class="nm">${esc(p.display_name)}</div><div class="wg">${fmt(p.month_wager)}</div></div>` : `<div class="lxStep ${cls[k]}"></div>`).join("")
        + `</div><img class="lxPodImg" src="./assets/3d/podium.webp?v=48" alt=""/>`
        + (rows.length > 3 ? `<ol class="lxPodiumRest">${rows.slice(3).map((p, k) => `<li><span>${k + 4}</span><span>${esc(p.display_name)}</span><b>${fmt(p.month_wager)}</b></li>`).join("")}</ol>` : "");
      }
    } catch (_) { }
  }

  // big wins come from the chat's win announcements: "🏆 NAME hit 12.34× on GAME and won 56.78!"
  const RX = /^\S*\s*(.+?) hit ([\d.,]+)× on (.+?) and won ([\d.,]+)/;
  const parseWin = (r) => { const m = RX.exec(r.text || ""); return m ? { name: m[1], mult: m[2], game: m[3], won: m[4], at: r.created_at, uid: r.user_id } : null; };
  let wins = [];
  // each winner's picture, looked up once by their account id (read only)
  const AVA = { p1: "radial-gradient(circle at 30% 30%,#BECCFF,#506EF0)", p2: "radial-gradient(circle at 30% 30%,#FB7185,#EF4444)", p3: "radial-gradient(circle at 30% 30%,#93C5FD,#2563EB)", p4: "radial-gradient(circle at 30% 30%,#86EFAC,#22C55E)", p5: "radial-gradient(circle at 30% 30%,#FDE68A,#F59E0B)" };
  const pics = {};
  const isPhoto = (w) => /^https?:|^data:/.test(pics[w.uid] || "");
  const letter = (w) => isPhoto(w) ? "" : esc((w.name || "?")[0].toUpperCase());
  const picStyle = (w) => { const a = pics[w.uid]; if (a && /^https?:|^data:/.test(a)) return `background:url('${esc(a)}') center/cover no-repeat`; return `background:${AVA[a] || AVA.p1}`; };
  const avaHTML = (w) => `<span class="lxWinAva" style="${picStyle(w)}" data-l="${letter(w)}"></span>`;
  async function loadPics() {
    const ids = [...new Set(wins.map((w) => w.uid).filter((id) => id && !(id in pics)))]; if (!ids.length) return;
    try { const { data } = await sb().from("profiles").select("id,avatar_url").in("id", ids); (data || []).forEach((p) => { pics[p.id] = p.avatar_url || "p1"; }); ids.forEach((id) => { if (!(id in pics)) pics[id] = ""; }); } catch (_) { }
  }
  const openReplay = (k) => { const w = wins[k]; if (w && window.hzReplay) window.hzReplay({ ...w, avaStyle: picStyle(w), avaLetter: isPhoto(w) ? "" : (w.name || "?")[0].toUpperCase() }); };
  const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 6e4)); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
  function renderWins(newOne) {
    const body = $("#lxWinsBody"), track = $("#lxTickerTrack"), tick = $("#lxTicker");
    if (body) body.innerHTML = wins.length ? wins.slice(0, 8).map((w, k) => `<tr class="lxWinRow ${newOne && k === 0 ? "is-new" : ""}" data-w="${k}" tabindex="0" role="button" aria-label="Watch replay"><td><span class="lxWinWho">${avaHTML(w)}${esc(w.name)}</span></td><td>${esc(w.game)}</td><td class="t">${ago(w.at)}</td><td class="r m">${esc(w.mult)}×</td><td class="r p">+${esc(w.won)}</td></tr>`).join("")
      : `<tr><td colspan="5" class="lxEmpty">No big wins yet. Hit 10× or more to be the first.</td></tr>`;
    if (track && tick) {
      if (!wins.length) { tick.classList.add("is-empty"); return; }
      tick.classList.remove("is-empty");
      const items = wins.slice(0, 14).map((w, k) => `<span class="lxWin hzCard" data-w="${k}" role="button" tabindex="0" aria-label="Watch ${esc(w.name)}'s win">${avaHTML(w)}<b>${esc(w.name)}</b>${esc(w.game)} <span class="m">${esc(w.mult)}×</span><span class="p">+${esc(w.won)}</span><i class="lxPlay" aria-hidden="true"></i></span>`).join("");
      track.innerHTML = items + items; // doubled for a seamless loop
      tick.style.setProperty("--lxT", Math.max(20, Math.min(14, wins.length) * 5) + "s");
    }
  }
  async function loadWins() {
    try {
      const { data } = await sb().from("chat_messages").select("text,created_at,user_id").eq("kind", "win").order("created_at", { ascending: false }).limit(20);
      wins = (data || []).map(parseWin).filter(Boolean); renderWins(false); await loadPics(); renderWins(false);
      const onPick = (e) => { const el = e.target.closest("[data-w]"); if (el) openReplay(+el.dataset.w); };
      const onKey = (e) => { if (e.key === "Enter" || e.key === " ") { const el = e.target.closest("[data-w]"); if (el) { e.preventDefault(); openReplay(+el.dataset.w); } } };
      [$("#lxTickerTrack"), $("#lxWinsBody")].forEach((n) => { if (n) { n.addEventListener("click", onPick); n.addEventListener("keydown", onKey); } });
      sb().channel("hz4-wins").on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: "kind=eq.win" }, (p) => {
        const w = parseWin(p.new || {}); if (!w) return; wins.unshift(w); wins = wins.slice(0, 20); renderWins(true); loadPics().then(() => renderWins(false));
      }).subscribe();
    } catch (_) { renderWins(false); }
  }

  // time left in the month (Lithuanian clock), for the leaderboard header
  function endsIn() {
    const el = $("#lbEndsIn"); if (!el) return;
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const ms = end - now, d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
    el.textContent = d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
  }

  let started = false;
  function startData() {
    if (started || !sb()) return; started = true;
    race(); loadWins(); myMonth();
    setInterval(() => { if (!document.hidden) { race(); myMonth(); } }, 60000);
  }
  function init() {
    carousel(); spinners(); filters(); arrows(); myCard(); endsIn(); setInterval(endsIn, 60000);
    const app = $("#app");
    const tryStart = () => { if (app && app.classList.contains("show")) startData(); };
    if (app) new MutationObserver(tryStart).observe(app, { attributes: true, attributeFilter: ["class"] });
    tryStart();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
