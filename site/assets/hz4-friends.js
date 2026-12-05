/* HANDZES.BET — friends: find players, send / accept requests, see who is online.
   Reads public.friendships (a player only sees rows they are part of) and changes it only through the
   friend_request / friend_accept / friend_remove functions (friends.sql). Player names come from
   public.profiles. Opens from the people button in the top bar or "Friends" in the profile menu. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sb = () => window.__hzSb;
  const me = () => (typeof window.__hzMe === "function" ? window.__hzMe() : null);
  const toast = (m) => { if (typeof window.__hzToast === "function") window.__hzToast(m); };
  const HUES = [265, 290, 320, 200, 170, 30, 345];
  const hue = (n) => HUES[[...String(n || "?")].reduce((s, c) => s + c.charCodeAt(0), 0) % HUES.length];
  const ONLINE_MS = 3 * 60 * 1000;
  function seen(ts) {
    if (!ts) return { on: false, txt: "Offline" };
    const d = Date.now() - new Date(ts).getTime();
    if (d < ONLINE_MS) return { on: true, txt: "Online" };
    const m = Math.round(d / 60000);
    return { on: false, txt: m < 60 ? `Seen ${m} min ago` : m < 1440 ? `Seen ${Math.round(m / 60)} h ago` : `Seen ${Math.round(m / 1440)} d ago` };
  }
  const av = (p) => {
    const name = p.display_name || "Player";
    const img = p.avatar_url && /^https:\/\//.test(p.avatar_url) ? `<img src="${esc(p.avatar_url)}" alt="" loading="lazy">` : esc(name.trim().charAt(0).toUpperCase() || "?");
    return `<span class="frAv" style="--h:${hue(name)}">${img}</span>`;
  };

  const S = { tab: "friends", rows: [], people: {}, missing: false, loading: false, found: [], q: "", timer: 0, all: [], allMore: true, allBusy: false };
  const PAGE = 20;
  let box = null, badgeBtn = null;

  async function load() {
    const c = sb(), m = me(); if (!c || !m) return;
    S.loading = true; render();
    const { data, error } = await c.from("friendships").select("id,requester,addressee,status,created_at").limit(500);
    S.loading = false;
    if (error) { S.missing = /friendships|does not exist|schema cache|42P01|PGRST2/i.test(String(error.message || error.code || "")); S.rows = []; render(); return; }
    S.missing = false; S.rows = data || [];
    const ids = [...new Set(S.rows.map((r) => (r.requester === m.id ? r.addressee : r.requester)))].filter((id) => !S.people[id]);
    if (ids.length) {
      const { data: ps } = await c.from("profiles").select("id,display_name,avatar_url,last_seen").in("id", ids);
      (ps || []).forEach((p) => (S.people[p.id] = p));
    }
    render(); badge();
  }
  function lists() {
    const m = me(); if (!m) return { friends: [], incoming: [], outgoing: [] };
    const other = (r) => (r.requester === m.id ? r.addressee : r.requester);
    const pick = (f) => S.rows.filter(f).map((r) => ({ r, id: other(r), p: S.people[other(r)] || { id: other(r), display_name: "Player" } }));
    const friends = pick((r) => r.status === "accepted").sort((a, b) => (seen(b.p.last_seen).on - seen(a.p.last_seen).on) || String(a.p.display_name).localeCompare(String(b.p.display_name)));
    return { friends, incoming: pick((r) => r.status === "pending" && r.addressee === m.id), outgoing: pick((r) => r.status === "pending" && r.requester === m.id) };
  }
  function relation(id) {
    const m = me(); const r = S.rows.find((x) => (x.requester === id && x.addressee === m.id) || (x.addressee === id && x.requester === m.id));
    if (!r) return "none"; if (r.status === "accepted") return "friend"; return r.requester === m.id ? "sent" : "incoming";
  }

  async function act(fn, id, okMsg) {
    const c = sb(); if (!c) return;
    const { data, error } = await c.rpc(fn, fn === "friend_accept" ? { p_from: id } : fn === "friend_request" ? { p_to: id } : { p_other: id });
    if (error) { toast(/not exist|schema cache|PGRST2/i.test(error.message) ? "Friends are not switched on yet" : String(error.message || "Something went wrong").slice(0, 80)); return; }
    if (okMsg) toast(data === "accepted" ? "You are now friends" : data === "friends" ? "You are already friends" : data === "pending" ? "Request already sent" : okMsg);
    await load();
  }

  async function search(q) {
    const c = sb(), m = me(); S.q = q;
    if (!c || !m || q.trim().length < 2) { S.found = []; render(); return; }
    const safe = q.trim().replace(/[%_,()]/g, "").slice(0, 24);
    const { data } = await c.from("profiles").select("id,display_name,avatar_url,last_seen").ilike("display_name", `%${safe}%`).neq("id", m.id).limit(20);
    if (S.q !== q) return;
    S.found = data || []; (data || []).forEach((p) => (S.people[p.id] = { ...(S.people[p.id] || {}), ...p })); render();
  }

  // browse: players listed straight away (most recently active first), 20 at a time with "Show more"
  async function browse(reset) {
    const c = sb(), m = me(); if (!c || !m || S.allBusy) return;
    if (reset) { S.all = []; S.allMore = true; }
    if (!S.allMore) return;
    S.allBusy = true; render();
    const from = S.all.length;
    const { data, error } = await c.from("profiles").select("id,display_name,avatar_url,last_seen").neq("id", m.id)
      .order("last_seen", { ascending: false, nullsFirst: false }).range(from, from + PAGE - 1);
    S.allBusy = false;
    if (error) { S.allMore = false; render(); return; }
    const got = (data || []).filter((p) => !S.all.some((x) => x.id === p.id));
    S.all = S.all.concat(got); S.allMore = (data || []).length === PAGE;
    got.forEach((p) => (S.people[p.id] = { ...(S.people[p.id] || {}), ...p })); render();
  }

  function build() {
    if (box) return;
    box = document.createElement("div"); box.id = "hzFriends"; box.className = "frSheet"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Friends");
    box.innerHTML = `<div class="frBg" data-x></div><div class="frBox"><div class="frHd"><b>Friends</b><button type="button" class="frX" data-x aria-label="Close">✕</button></div>
      <div class="frTabs" role="tablist"><button type="button" data-tab="friends">Friends</button><button type="button" data-tab="requests">Requests</button><button type="button" data-tab="find">Find players</button></div>
      <div class="frFind"><input type="search" placeholder="Search a player name" aria-label="Search a player name" maxlength="24" autocomplete="off"/></div>
      <div class="frBody"></div></div>`;
    document.body.appendChild(box);
    box.addEventListener("click", (e) => {
      if (e.target.closest("[data-x]")) return close();
      if (e.target.closest("[data-more]")) { browse(false); return; }
      const t = e.target.closest("[data-tab]"); if (t) { S.tab = t.dataset.tab; render(); if (S.tab === "find" && !S.all.length) browse(true); return; }
      const b = e.target.closest("button[data-do]"); if (b) {
        const id = b.closest("[data-id]").dataset.id, d = b.dataset.do;
        b.disabled = true;
        if (d === "add") act("friend_request", id, "Friend request sent");
        else if (d === "accept") act("friend_accept", id, "You are now friends");
        else if (d === "decline" || d === "cancel") act("friend_remove", id);
        else if (d === "remove") { if (confirm("Remove this friend?")) act("friend_remove", id, "Friend removed"); else b.disabled = false; }
        return;
      }
      const row = e.target.closest(".frRow[data-id]");
      if (row && window.__hzOpenPlayer) { window.__hzOpenPlayer(row.dataset.id); }
    });
    $(".frFind input", box).addEventListener("input", (e) => { clearTimeout(S.timer); const v = e.target.value; S.timer = setTimeout(() => search(v), 280); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && box.classList.contains("show")) close(); });
  }
  function row(x, buttons, sub) {
    const s = seen(x.p.last_seen);
    return `<div class="frRow" data-id="${esc(x.id)}">${av(x.p)}<i class="frDot${s.on ? " on" : ""}"></i><div class="frTx"><b>${esc(x.p.display_name || "Player")}</b><span>${esc(sub || s.txt)}</span></div><div class="frBtns">${buttons}</div></div>`;
  }
  function render() {
    if (!box) return;
    const L = lists();
    box.querySelectorAll("[data-tab]").forEach((t) => {
      t.classList.toggle("on", t.dataset.tab === S.tab); t.setAttribute("aria-selected", t.dataset.tab === S.tab);
      if (t.dataset.tab === "requests") t.innerHTML = `Requests${L.incoming.length ? `<em>${L.incoming.length}</em>` : ""}`;
      if (t.dataset.tab === "friends") t.innerHTML = `Friends${L.friends.length ? ` <small>${L.friends.length}</small>` : ""}`;
    });
    $(".frFind", box).hidden = S.tab !== "find";
    const body = $(".frBody", box);
    if (!me()) { body.innerHTML = `<div class="frEmpty">Sign in to add friends.</div>`; return; }
    if (S.missing) { body.innerHTML = `<div class="frEmpty"><b>Friends are almost here</b>This part switches on with the next site update.</div>`; return; }
    if (S.loading && !S.rows.length) { body.innerHTML = `<div class="frEmpty">Loading…</div>`; return; }
    if (S.tab === "friends") {
      const on = L.friends.filter((x) => seen(x.p.last_seen).on).length;
      body.innerHTML = L.friends.length ? `<div class="frCount">${on} online · ${L.friends.length} friend${L.friends.length === 1 ? "" : "s"}</div>` + L.friends.map((x) => row(x, `<button type="button" class="frGhost" data-do="remove" aria-label="Remove friend">✕</button>`)).join("")
        : `<div class="frEmpty"><b>No friends yet</b>Browse players or search by name, then send a request.<button type="button" class="frMain" data-tab="find">Find players</button></div>`;
    } else if (S.tab === "requests") {
      body.innerHTML = (L.incoming.length ? `<div class="frCount">Asked you</div>` + L.incoming.map((x) => row(x, `<button type="button" class="frMain" data-do="accept">Accept</button><button type="button" class="frGhost" data-do="decline" aria-label="Decline">✕</button>`, "Wants to be friends")).join("") : "")
        + (L.outgoing.length ? `<div class="frCount">You asked</div>` + L.outgoing.map((x) => row(x, `<button type="button" class="frGhost wide" data-do="cancel">Cancel</button>`, "Waiting for an answer")).join("") : "")
        || `<div class="frEmpty"><b>No requests</b>When someone adds you, it shows here.</div>`;
    } else {
      const person = (p) => {
        const rel = relation(p.id), x = { id: p.id, p };
        const btn = rel === "friend" ? `<span class="frTag">Friends</span>` : rel === "sent" ? `<span class="frTag">Requested</span>` : rel === "incoming" ? `<button type="button" class="frMain" data-do="accept">Accept</button>` : `<button type="button" class="frMain" data-do="add">Add</button>`;
        return row(x, btn);
      };
      if (S.q.trim().length < 2) {
        // no search typed: list players right away, with Show more at the bottom
        if (!S.all.length && S.allBusy) { body.innerHTML = `<div class="frEmpty">Loading players…</div>`; return; }
        if (!S.all.length) { body.innerHTML = `<div class="frEmpty">No other players yet.</div>`; return; }
        body.innerHTML = `<div class="frCount">Players</div>` + S.all.map(person).join("")
          + (S.allMore ? `<button type="button" class="frMore" data-more ${S.allBusy ? "disabled" : ""}>${S.allBusy ? "Loading…" : "Show more"}</button>` : "");
        return;
      }
      body.innerHTML = S.found.length ? S.found.map(person).join("") : `<div class="frEmpty">No player called “${esc(S.q.trim())}”.</div>`;
    }
  }
  function open(tab) { if (!me()) return toast("Sign in to add friends"); build(); if (tab) S.tab = tab; render(); box.classList.add("show"); load(); if (S.tab === "find" && !S.all.length) browse(true); }
  function close() { if (box) box.classList.remove("show"); }
  window.hzOpenFriends = open;

  /* people button in the top bar, with a dot for new requests */
  function badge() {
    if (!badgeBtn) return;
    const n = lists().incoming.length;
    badgeBtn.querySelector("em").textContent = n > 9 ? "9+" : n ? String(n) : "";
    badgeBtn.classList.toggle("has", n > 0);
  }
  function addButton() {
    const prof = $("#profileBtn"); if (!prof) return false;
    if ($("#hzFriendsBtn")) return true;
    badgeBtn = document.createElement("button"); badgeBtn.type = "button"; badgeBtn.id = "hzFriendsBtn"; badgeBtn.className = "frBtn"; badgeBtn.title = "Friends"; badgeBtn.setAttribute("aria-label", "Friends");
    badgeBtn.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2A6.5 6.5 0 0 1 21.5 20"/></svg><em></em>`;
    prof.parentElement.insertBefore(badgeBtn, prof);
    badgeBtn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); open(lists().incoming.length ? "requests" : null); });
    return true;
  }
  /* the people button and every stats button wear the Blender 3D icons, tinted gold like the bottom bar */
  function goldIcons() {
    document.querySelectorAll("#hzFriendsBtn, #sessionStatsBtn, .statsFab").forEach((btn) => {
      if (btn.querySelector(".hzGold")) return;
      const k = btn.id === "hzFriendsBtn" ? "friends" : "stats";
      btn.insertAdjacentHTML("afterbegin", `<img class="hzIc hzGold" src="./assets/3d/ic-${k}.webp?v=93" alt="" aria-hidden="true" draggable="false">`);
      btn.classList.add("hasGold");
    });
  }
  let polled = 0;
  function tick() {
    addButton(); goldIcons();
    // look for new requests now and then (every 60 s while the tab is open)
    if (me() && sb() && !S.missing && !document.hidden && Date.now() - polled > 60000) { polled = Date.now(); load(); }
  }
  setInterval(tick, 3000); setTimeout(tick, 1500);
})();
