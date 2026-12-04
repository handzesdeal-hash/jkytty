/* HANDZES.BET — roulette extras:
   1) Repeat: put your last bet back on the table (or doubled).
   2) Saved bets: name a bet layout ("my strategy") and load it again later (kept on this device).
   3) Live table: up to 6 players sit at one table, see each other's chips, and one ball spins for everyone.
      Seats, chips and the round timer travel over Supabase Realtime (presence + broadcast, no tables).
      The seated player with the lowest seat runs the round clock and draws the number with the browser's
      crypto random; every phone replays the same ball and pays its own bets through the game's own code.
   Every bet that goes back on the table is checked by the game (window.__rou) for size and balance. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (v) => (Math.round((Number(v) || 0) * 100) / 100).toFixed(2);
  const short = (v) => { v = Number(v) || 0; return v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + "K" : v >= 100 ? v.toFixed(0) : money(v); };
  const toast = (m) => { if (typeof window.__hzToast === "function") window.__hzToast(m); };
  const R = () => window.__rou;
  // local preview only (?rltest): a pretend player, so two browser windows can test seats without real accounts
  const TEST = location.hostname === "127.0.0.1" && /[?&]rltest/.test(location.search) ? { id: "t-" + Math.random().toString(36).slice(2, 8), name: "Tester " + Math.floor(Math.random() * 90 + 10), avatar: "" } : null;
  const me = () => TEST || (typeof window.__hzMe === "function" ? window.__hzMe() : null);
  const sb = () => window.__hzSb;
  const SKEY = "hz_rou_strats_v1";
  const loadStrats = () => { try { const a = JSON.parse(localStorage.getItem(SKEY) || "[]"); return Array.isArray(a) ? a.slice(0, 12) : []; } catch (_) { return []; } };
  const saveStrats = (a) => { try { localStorage.setItem(SKEY, JSON.stringify(a.slice(0, 12))); } catch (_) { toast("Could not save on this device"); } };
  const sumBets = (b) => Object.values(b || {}).reduce((s, x) => s + (Number(x.amount) || 0), 0);

  /* ================= dock tools ================= */
  function buildTools() {
    const panel = $("#view-roulette .rouTablePanel");
    if (!panel || $("#rlTools")) return !!panel;
    const bar = document.createElement("div"); bar.id = "rlTools"; bar.className = "rlTools";
    bar.innerHTML = `<button type="button" class="rlPill" data-a="repeat" title="Put your last bet back"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7"/></svg>Repeat</button>
      <button type="button" class="rlPill" data-a="repeat2" title="Your last bet, doubled">2× Repeat</button>
      <button type="button" class="rlPill" data-a="saved" title="Your saved bets"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg>Saved</button>`;
    panel.insertBefore(bar, panel.firstChild);
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const a = b.dataset.a;
      if (a === "repeat" || a === "repeat2") {
        if (!R()) return;
        if (!R().last()) return toast("No last bet yet: spin once first");
        if (R().spinning()) return toast("Wait for this spin to finish");
        if (Live.on && !Live.canBet()) return toast(Live.seat < 0 ? "Take a seat to bet" : "Bets are closed for this round");
        R().repeat(a === "repeat2" ? 2 : 1);
      } else if (a === "saved") openSaved();
    });
    const sync = () => { const has = !!(R() && R().last()); bar.querySelectorAll('[data-a^="repeat"]').forEach((x) => x.classList.toggle("off", !has)); };
    window.addEventListener("rou:bets", sync); window.addEventListener("rou:result", () => setTimeout(sync, 2700)); sync();
    return true;
  }

  /* ================= saved bets ================= */
  let sheet = null;
  function openSaved() {
    if (!sheet) {
      sheet = document.createElement("div"); sheet.className = "rlSheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", "Saved bets");
      sheet.innerHTML = `<div class="rlSheetBg" data-x></div><div class="rlSheetBox"><div class="rlSheetHd"><b>Saved bets</b><button type="button" class="rlX" data-x aria-label="Close">✕</button></div>
        <p class="rlSheetSub">Save the chips on the table as a strategy and put it back with one tap.</p>
        <form class="rlSaveRow"><input maxlength="24" placeholder="Name, e.g. Red + corners" aria-label="Strategy name"/><button type="submit" class="rlSaveBtn">Save current</button></form>
        <div class="rlList"></div></div>`;
      document.body.appendChild(sheet);
      sheet.addEventListener("click", (e) => {
        if (e.target.closest("[data-x]")) return closeSaved();
        const it = e.target.closest("[data-i]"); if (!it) return;
        const i = +it.dataset.i, list = loadStrats(), st = list[i]; if (!st) return;
        if (e.target.closest(".rlDel")) { list.splice(i, 1); saveStrats(list); return renderSaved(); }
        if (e.target.closest(".rlLoad")) {
          if (R().spinning()) return toast("Wait for this spin to finish");
          if (Live.on && !Live.canBet()) return toast(Live.seat < 0 ? "Take a seat to bet" : "Bets are closed for this round");
          if (R().load(st.bets)) { closeSaved(); toast(`"${st.name}" is on the table`); }
        }
      });
      $("form", sheet).addEventListener("submit", (e) => {
        e.preventDefault();
        const inp = $("input", sheet), bets = R() ? R().bets() : {};
        if (!Object.keys(bets).length) return toast("Put some chips on the table first");
        const name = (inp.value || "").trim() || `Bet ${loadStrats().length + 1}`;
        const list = loadStrats().filter((x) => x.name !== name);
        if (list.length >= 12) return toast("You can keep 12 saved bets: delete one first");
        list.unshift({ name, bets, at: Date.now() }); saveStrats(list); inp.value = ""; renderSaved(); toast(`Saved "${name}"`);
      });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && sheet.classList.contains("show")) closeSaved(); });
    }
    renderSaved(); sheet.classList.add("show");
  }
  function closeSaved() { if (sheet) sheet.classList.remove("show"); }
  function renderSaved() {
    const list = loadStrats(), box = $(".rlList", sheet);
    box.innerHTML = list.length ? list.map((s, i) => {
      const n = Object.keys(s.bets || {}).length, labels = Object.values(s.bets || {}).slice(0, 5).map((b) => esc(b.label)).join(", ");
      return `<div class="rlItem" data-i="${i}"><div class="rlItemTx"><b>${esc(s.name)}</b><span>${n} bet${n === 1 ? "" : "s"} · ${money(sumBets(s.bets))} · ${labels}${n > 5 ? "…" : ""}</span></div>
        <button type="button" class="rlLoad">Load</button><button type="button" class="rlDel" aria-label="Delete ${esc(s.name)}">✕</button></div>`;
    }).join("") : `<div class="rlEmpty">No saved bets yet. Place chips, give them a name and tap Save current.</div>`;
  }

  /* ================= live table ================= */
  const SEATS = 6, BET_MS = 20000, TABLES = 4;
  const COLORS = ["#a78bfa", "#f472b6", "#22d3ee", "#fbbf24", "#34d399", "#fb7185"];
  const Live = {
    on: false, table: 1, ch: null, key: "", seat: -1, joined: 0, players: [], round: null, lastBeat: 0, spunId: "", hostTimer: 0, uiTimer: 0, trackT: 0, lastWin: null,
    canBet() { return !this.on || (this.seat >= 0 && this.round && this.round.phase === "bet" && Date.now() < this.round.endsAt - 400); },
    isHost() { const seated = this.players.filter((p) => p.seat >= 0).sort((a, b) => a.seat - b.seat); return this.seat >= 0 && seated.length && seated[0].key === this.key; },
    async join(t) {
      const client = sb(); if (!client) return toast("Live table is not available right now");
      if (R() && R().spinning()) return toast("Wait for this spin to finish");
      this.leave(true);
      const m = me();
      this.on = true; this.table = t; this.seat = -1; this.joined = Date.now(); this.round = null; this.lastBeat = 0; this.spunId = ""; this.players = [];
      this.key = m ? m.id : "guest-" + Math.random().toString(36).slice(2, 10);
      document.body.classList.add("rlLiveOn"); buildLiveUi(); setLook(true); renderLive();
      if (R()) R().clear();
      const ch = client.channel("hz-rou-live-" + t, { config: { presence: { key: this.key }, broadcast: { self: false } } });
      this.ch = ch;
      ch.on("presence", { event: "sync" }, () => { if (this.ch === ch) this.onSync(); });
      ch.on("broadcast", { event: "round" }, ({ payload }) => { if (this.ch === ch) this.onRound(payload); });
      ch.on("broadcast", { event: "spin" }, ({ payload }) => { if (this.ch === ch) this.onSpin(payload); });
      ch.subscribe(async (status) => {
        if (this.ch !== ch) return;
        if (status === "SUBSCRIBED") { await this.track(); }
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") { toast("Live table connection lost"); this.leave(); }
      });
      this.hostTimer = setInterval(() => this.hostTick(), 400);
      this.uiTimer = setInterval(() => renderTimer(), 250);
    },
    leave(quiet) {
      if (!this.on && !this.ch) return;
      if (R() && R().spinning() && !quiet) return toast("Wait for this spin to finish");
      try { if (this.ch) { this.ch.untrack(); sb().removeChannel(this.ch); } } catch (_) { }
      this.ch = null; this.on = false; this.seat = -1; this.players = []; this.round = null;
      clearInterval(this.hostTimer); clearInterval(this.uiTimer);
      document.body.classList.remove("rlLiveOn"); setLook(false);
      if (!quiet && R()) R().clear();
      renderLive();
    },
    payload() {
      const m = me(), bets = R() ? R().bets() : {};
      const list = Object.entries(bets).slice(0, 60).map(([k, b]) => [k, b.amount, b.type, b.numbers]);
      return { key: this.key, uid: m ? m.id : null, name: m ? String(m.name).slice(0, 20) : "Guest", avatar: m && /^https:\/\//.test(m.avatar) ? m.avatar : "", seat: this.seat,
        joined: this.joined, total: Math.round(sumBets(bets) * 100) / 100, bets: list, win: this.lastWin };
    },
    async track() { try { if (this.ch) await this.ch.track(this.payload()); } catch (_) { } },
    trackSoon() { clearTimeout(this.trackT); this.trackT = setTimeout(() => this.track(), 250); },
    onSync() {
      const st = this.ch.presenceState() || {};
      this.players = Object.values(st).map((arr) => arr[arr.length - 1]).filter(Boolean);
      // take a free seat (signed in only); if two people grabbed the same seat, the later one moves
      if (me()) {
        const mine = this.players.find((p) => p.key === this.key);
        const clash = this.seat >= 0 && this.players.some((p) => p.key !== this.key && p.seat === this.seat && (p.joined < this.joined || (p.joined === this.joined && p.key < this.key)));
        if (this.seat < 0 || clash) {
          const taken = new Set(this.players.filter((p) => p.key !== this.key).map((p) => p.seat));
          let free = -1; for (let i = 0; i < SEATS; i++) if (!taken.has(i)) { free = i; break; }
          if (free !== this.seat) { this.seat = free; if (mine || this.ch) this.trackSoon(); }
          if (free < 0 && clash && R()) R().clear();
        }
      }
      renderLive();
    },
    onRound(p) {
      if (!p || typeof p.id !== "string") return;
      this.lastBeat = Date.now();
      if (p.phase === "bet") {
        if (!this.round || this.round.id !== p.id || this.round.phase === "bet") this.round = { id: p.id, phase: "bet", endsAt: Date.now() + Math.max(0, Math.min(BET_MS, Number(p.left) || 0)) };
      }
      renderTimer();
    },
    onSpin(p) {
      if (!p || typeof p.id !== "string" || p.id === this.spunId) return;
      const target = Number(p.target), seed = Number(p.seed), angle0 = Number(p.angle0);
      if (!Number.isInteger(target) || target < 0 || target > 36 || !Number.isInteger(seed) || !Number.isFinite(angle0)) return;
      this.spunId = p.id; this.lastBeat = Date.now();
      this.round = { id: p.id, phase: "spin", at: Date.now() };
      if (R()) R().liveSpin({ seed, angle0, target });
      renderTimer();
    },
    hostTick() {
      if (!this.on || !this.ch) return;
      const now = Date.now(), r = this.round;
      if (!this.isHost()) {
        return;   // a new host takes over by itself: whoever is lowest seated runs this tick
      }
      if (!r || (r.phase === "done" && now >= r.nextAt) || (r.phase === "spin" && now - r.at > 24000)) return this.startRound();
      if (r.phase === "bet") {
        if (now >= r.endsAt) return this.doSpin();
        if (now - (r.beat || 0) > 1000) { r.beat = now; this.send("round", { id: r.id, phase: "bet", left: r.endsAt - now }); }
      }
    },
    startRound() {
      const id = Date.now().toString(36) + "-" + this.seat;
      this.round = { id, phase: "bet", endsAt: Date.now() + BET_MS, beat: Date.now() };
      this.send("round", { id, phase: "bet", left: BET_MS });
      renderTimer();
    },
    doSpin() {
      const r = this.round; if (!r || r.phase !== "bet") return;
      const u = new Uint32Array(3); crypto.getRandomValues(u);
      const p = { id: r.id, seed: u[0], target: u[1] % 37, angle0: (u[2] / 4294967296) * Math.PI * 2 };
      this.send("spin", p); this.onSpin(p);
    },
    send(event, payload) { try { this.ch.send({ type: "broadcast", event, payload }); } catch (_) { } },
  };
  window.__rouLive = { on: () => Live.on, canBet: () => Live.canBet() };
  if (TEST) window.__rlTest = { Live, openSaved };
  window.addEventListener("rou:bets", () => { if (Live.on) { Live.trackSoon(); drawOthers(); } });
  window.addEventListener("rou:result", (e) => {
    if (!Live.on) return;
    const d = e.detail || {};
    if (d.bet > 0) { Live.lastWin = { id: Live.spunId, net: Math.round(((d.payout || 0) - d.bet) * 100) / 100 }; Live.trackSoon(); }
    if (Live.round && Live.round.phase === "spin") Live.round = { id: Live.round.id, phase: "done", nextAt: Date.now() + 4500 };
    setTimeout(() => { if (Live.on) Live.trackSoon(); }, 2700);
  });
  // leaving the roulette page leaves the live table
  function syncRoute() {
    const m = /^#\/roulette\/live(?:\/([1-4]))?/.exec(location.hash || "");
    if (m) { const t = +(m[1] || 1); if (!Live.on || Live.table !== t) Live.join(t); }
    else if (Live.on) Live.leave(true);
  }
  window.addEventListener("hashchange", () => setTimeout(syncRoute, 60));
  function setLook(on) {
    if (!on) unpadRow();
    if (window.__rt3 && window.__rt3.setSkin) window.__rt3.setSkin(on ? "live-" : "");
    const h = $("#view-roulette .sectionHd h3"), sub = $("#view-roulette .sectionHd .sub");
    if (h) { if (!h.dataset.solo) h.dataset.solo = h.textContent; h.innerHTML = on ? `Live Roulette <span class="rlHdLive"><i class="rlDot"></i>LIVE</span>` : esc(h.dataset.solo); }
    if (sub) { if (!sub.dataset.solo) sub.dataset.solo = sub.textContent; sub.textContent = on ? "Up to 6 players, one ball for everyone. Bets close when the timer ends." : sub.dataset.solo; }
  }

  function buildLiveUi() {
    const box = $("#rt3"); if (!box || $("#rlLive")) return;
    const bar = document.createElement("div"); bar.id = "rlLive"; bar.className = "rlLive";
    bar.innerHTML = `<div class="rlLiveTop"><span class="rlLiveTag"><i class="rlDot"></i>LIVE</span><div class="rlTabs" role="tablist"></div><span class="rlWatchN"></span><button type="button" class="rlLeave">Leave</button></div>`;
    box.insertBefore(bar, box.firstChild);
    // the six seats sit around the table, over the numbered spots on the rail
    const row = $(".rt3Row", box), ring = document.createElement("div"); ring.className = "rlRing"; row.appendChild(ring);
    ring.addEventListener("click", (e) => {
      const s = e.target.closest(".rlSeat"); if (!s) return;
      const n = +s.dataset.seat;
      if (!s.classList.contains("empty")) { if (n === Live.seat) toast("This is your seat"); return; }
      if (!me()) return toast("Sign in to take a seat");
      if (R() && (R().spinning() || R().total() > 0)) return toast("Change seats between rounds, with no chips on the table");
      Live.seat = n; Live.track(); renderLive();
    });
    new ResizeObserver(() => placeSeats()).observe(row);
    bar.addEventListener("click", (e) => {
      const t = e.target.closest("[data-t]"); if (t) { const n = +t.dataset.t; if (n !== Live.table) { if (R() && R().spinning()) return toast("Wait for this spin to finish"); location.hash = "#/roulette/live/" + n; } return; }
      if (e.target.closest(".rlLeave")) { if (R() && R().spinning()) return toast("Wait for this spin to finish"); location.hash = "#/home"; }
    });
    const panel = $("#view-roulette .rouTablePanel");
    if (panel && !$("#rlTimer")) { const tm = document.createElement("div"); tm.id = "rlTimer"; tm.className = "rlTimer"; panel.appendChild(tm); }
    const stage = $(".rt3Stage", box);
    if (stage && !$(".rt3Others", stage)) { const o = document.createElement("div"); o.className = "rt3Others"; stage.insertBefore(o, $(".rt3Chips", stage)); }
  }
  function renderLive() {
    const bar = $("#rlLive"), btn = $(".rlLiveBtn");
    if (btn) btn.classList.toggle("on", Live.on);
    if (!bar) return;
    bar.hidden = !Live.on;
    if (!Live.on) { const o = $(".rt3Others"); if (o) o.innerHTML = ""; return; }
    const ring = $(".rlRing");
    $(".rlTabs", bar).innerHTML = Array.from({ length: TABLES }, (_, i) => `<button type="button" role="tab" data-t="${i + 1}" class="${i + 1 === Live.table ? "on" : ""}" aria-selected="${i + 1 === Live.table}">Table ${i + 1}</button>`).join("");
    const bySeat = {}; Live.players.forEach((p) => { if (p.seat >= 0 && p.seat < SEATS) bySeat[p.seat] = p; });
    const watchers = Live.players.filter((p) => !(p.seat >= 0)).length, seated = Live.players.filter((p) => p.seat >= 0).length;
    $(".rlWatchN", bar).textContent = `${seated}/6${watchers ? ` · ${watchers} watching` : ""}`;
    if (ring) ring.innerHTML = Array.from({ length: SEATS }, (_, i) => {
      const p = bySeat[i], c = COLORS[i];
      if (!p) return `<button type="button" class="rlSeat empty" data-seat="${i}" style="--c:${c}" aria-label="Seat ${i + 1}, free"><span class="rlChair"></span><span class="rlAv">${i + 1}</span><em>${me() ? "Sit here" : "Free"}</em></button>`;
      const mine = p.key === Live.key, win = p.win && Live.round && p.win.id === Live.spunId && Live.round.phase !== "bet" ? p.win.net : null;
      const av = p.avatar ? `<img src="${esc(p.avatar)}" alt="" loading="lazy">` : esc((p.name || "?").trim().charAt(0).toUpperCase());
      return `<button type="button" class="rlSeat${mine ? " me" : ""}" data-seat="${i}" style="--c:${c}" aria-label="Seat ${i + 1}: ${esc(p.name)}"><span class="rlChair"></span><span class="rlAv">${av}</span><em>${mine ? "You" : esc(p.name)}</em>
        <b>${p.total > 0 ? short(p.total) : "No bet"}</b>${win !== null ? `<i class="rlWin ${win > 0 ? "up" : "down"}">${win > 0 ? "+" + short(win) : short(win)}</i>` : ""}</button>`;
    }).join("");
    placeSeats(); drawOthers(); renderTimer();
  }
  // seat spots on the rendered rail (share of the table picture): portrait 1-3 left / 4-6 right, landscape 1-3 top / 4-6 bottom
  const SPOTS = { port: [0.458, 0.645, 0.831], land: [0.4625, 0.625, 0.7875] };
  function placeSeats() {
    const ring = $(".rlRing"), rt = window.__rt3; if (!ring || !rt || !Live.on) return;
    const row = ring.parentElement, st = rt.stage.getBoundingClientRect(), rr = row.getBoundingClientRect(), mode = rt.mode() || "port";
    const seats = ring.children; if (!seats.length || !st.width) return;
    // landscape: seats sit above and below the table, so leave room for them there
    const pad = mode === "port" ? "" : "96px";
    if (row.style.paddingTop !== pad) { row.style.paddingTop = pad; row.style.paddingBottom = pad; return requestAnimationFrame(placeSeats); }
    const sideRoom = (rr.width - st.width) / 2;
    ring.classList.toggle("tight", sideRoom < 96);
    [...seats].forEach((el, i) => {
      const k = i % 3, left = i < 3;
      let x, y;
      if (mode === "port") {
        y = st.top - rr.top + SPOTS.port[k] * st.height;
        x = left ? st.left - rr.left - 6 : st.right - rr.left + 6;
        el.style.left = x + "px"; el.style.top = y + "px"; el.dataset.side = left ? "l" : "r";
      } else {
        x = st.left - rr.left + SPOTS.land[k] * st.width;
        y = left ? st.top - rr.top + 4 : st.bottom - rr.top - 4;
        el.style.left = x + "px"; el.style.top = y + "px"; el.dataset.side = left ? "t" : "b";
      }
    });
  }
  window.addEventListener("resize", () => placeSeats());
  function unpadRow() { const r = $(".rlRing")?.parentElement; if (r) { r.style.paddingTop = ""; r.style.paddingBottom = ""; } }

  function drawOthers() {
    const layer = $(".rt3Others"), rt = window.__rt3; if (!layer || !rt) return;
    if (!Live.on) { layer.innerHTML = ""; return; }
    const size = Math.max(12, rt.chipPx() * 0.66), out = [];
    Live.players.forEach((p) => {
      if (p.key === Live.key || !(p.seat >= 0) || !Array.isArray(p.bets)) return;
      p.bets.slice(0, 60).forEach(([k, amt, type, nums], j) => {
        if (!Array.isArray(nums)) return;
        const pos = rt.posFor(String(k), { type: String(type), numbers: nums.map(Number) }); if (!pos) return;
        const dx = ((p.seat % 3) - 1) * size * 0.32, dy = (p.seat < 3 ? -1 : 1) * size * 0.28;
        out.push(`<span class="rt3Other" style="left:calc(${pos[0]}% + ${dx}px);top:calc(${pos[1]}% + ${dy}px);--c:${COLORS[p.seat]};--s:${size}px" title="${esc(p.name)}: ${short(amt)}">${esc((p.name || "?").charAt(0).toUpperCase())}</span>`);
      });
    });
    layer.innerHTML = out.join("");
  }
  function renderTimer() {
    const el = $("#rlTimer"); if (!el) return;
    if (!Live.on) { el.innerHTML = ""; return; }
    const r = Live.round, now = Date.now();
    let txt = "", sub = "", pct = 0;
    if (!r) { txt = "Waiting"; sub = Live.players.some((p) => p.seat >= 0) ? "for the round" : "for players"; }
    else if (r.phase === "bet") { const left = Math.max(0, r.endsAt - now); txt = Math.ceil(left / 1000) + "s"; sub = Live.seat >= 0 ? "Place bets" : (me() ? "Table full" : "Watching"); pct = left / BET_MS; }
    else if (r.phase === "spin") { txt = "Spinning"; sub = "No more bets"; }
    else { txt = "Next round"; sub = "Starting soon"; }
    el.innerHTML = `<b>${txt}</b><span>${sub}</span><i style="transform:scaleX(${pct.toFixed(3)})"></i>`;
    el.classList.toggle("urgent", !!(r && r.phase === "bet" && r.endsAt - now < 5000));
    // seat bubbles come and go with the round
    const was = Live._lastPhase; Live._lastPhase = r && r.phase;
    if (r && r.phase === "bet" && was !== "bet") renderLive();
  }

  function liveRow() {
    const grid = $("#gamesGridLiveHome"); if (!grid || grid.children.length) return;
    const t = document.createElement("div"); t.className = "gTile hzLiveTile"; t.setAttribute("role", "button"); t.tabIndex = 0; t.setAttribute("aria-label", "Live Roulette");
    t.innerHTML = `<img src="assets/live-roulette-tile.jpg?v=61" alt="Live Roulette" loading="lazy"/><span class="gBadge live">LIVE</span><div class="gPlay"><span><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></div>`;
    const go = () => { location.hash = "#/roulette/live"; };
    t.addEventListener("click", go); t.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    grid.appendChild(t);
  }
  function init() {
    liveRow();
    if (!buildTools() || !$("#rt3") || !window.__rt3) return setTimeout(init, 500);
    syncRoute();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
