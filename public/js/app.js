(function () {
  "use strict";

  /* ---------- helpers ---------- */
  const API = (window.API_BASE || "").replace(/\/$/, "") + "/api";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
  const ICON = { homestay: "🏡", guide: "🧭", experience: "🎭" };
  const LABEL = { homestay: "Homestay", guide: "Guide", experience: "Experience" };
  const safeGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const safeSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

  let token = safeGet("nt_token");
  let user = null;
  try { user = JSON.parse(safeGet("nt_user")); } catch (e) {}
  let listings = [], places = [], current = null, afterAuth = null;
  const state = { type: "", q: "", region: "", sort: "rating" };

  async function api(path, opts) {
    opts = opts || {};
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    let res;
    try {
      res = await fetch(API + path, { method: opts.method || "GET", headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
    } catch (e) {
      throw new Error("Can't reach the server. Check your connection and try again.");
    }
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (res.status === 401 && token && !opts.noLogout) setUser(null, null);
    if (!res.ok) throw new Error((data && data.error) || "Something went wrong (" + res.status + ")");
    return data;
  }

  let toastTimer;
  function toast(msg) {
    const old = $(".toast"); if (old) old.remove();
    const t = document.createElement("div");
    t.className = "toast"; t.textContent = msg; t.setAttribute("role", "status");
    document.body.appendChild(t);
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 3000);
  }

  const gradient = (region) => {
    const p = places.find((x) => x.region === region);
    let h = p ? p.hue : 0;
    if (!p) for (const c of region) h = (h * 31 + c.charCodeAt(0)) % 360;
    return `linear-gradient(135deg, hsl(${h} 55% 42%), hsl(${(h + 35) % 360} 60% 28%))`;
  };
  const todayStr = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const fmt = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  /* ---------- auth ---------- */
  function setUser(t, u) {
    token = t; user = u;
    safeSet("nt_token", t); safeSet("nt_user", u ? JSON.stringify(u) : null);
    renderAuth(); renderGrid(); loadBookings(); gateList();
  }

  function renderAuth() {
    $("#authArea").innerHTML = user
      ? `<span class="hello">Hi, ${esc(user.name.split(" ")[0])}</span><button class="linkbtn" id="logoutBtn" type="button">Log out</button>`
      : `<button class="btn small" id="loginBtn" type="button">Log in</button>`;
  }

  const authDlg = $("#authDialog"), authForm = $("#authForm");
  let mode = "login";
  function setMode(m, note) {
    mode = m;
    const reg = m === "register";
    $("#authTitle").textContent = reg ? "Create your account" : "Log in";
    $("#authSubmit").textContent = reg ? "Create account" : "Log in";
    $("#nameWrap").hidden = !reg;
    authForm.name.required = reg;
    authForm.password.autocomplete = reg ? "new-password" : "current-password";
    $("#authSwitchText").textContent = reg ? "Already have an account?" : "New here?";
    $("#authSwitch").textContent = reg ? "Log in" : "Create an account";
    $("#authNote").textContent = note || "";
    $("#authError").textContent = "";
  }
  function openAuth(m, note, cb) { afterAuth = cb || null; authForm.reset(); setMode(m, note); authDlg.showModal(); }

  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!authForm.checkValidity()) { authForm.reportValidity(); return; }
    const btn = $("#authSubmit"); btn.disabled = true;
    try {
      const body = { email: authForm.email.value, password: authForm.password.value };
      if (mode === "register") body.name = authForm.name.value;
      const r = await api("/auth/" + mode, { method: "POST", body, noLogout: true });
      authDlg.close();
      setUser(r.token, r.user);
      toast(mode === "register" ? "Account created. Welcome, " + r.user.name.split(" ")[0] + "!" : "Logged in.");
      const cb = afterAuth; afterAuth = null; if (cb) cb();
    } catch (err) { $("#authError").textContent = err.message; }
    btn.disabled = false;
  });
  $("#authSwitch").addEventListener("click", () => setMode(mode === "login" ? "register" : "login", $("#authNote").textContent));
  $("#closeAuth").addEventListener("click", () => authDlg.close());

  /* ---------- listings ---------- */
  async function fillRegions() {
    const regions = await api("/regions");
    ["#region", "#heroRegion"].forEach((id) => {
      const sel = $(id);
      sel.querySelectorAll("option:not(:first-child)").forEach((o) => o.remove());
      regions.forEach((r) => sel.add(new Option(r, r)));
      sel.value = state.region;
    });
  }

  async function renderGrid() {
    const qs = new URLSearchParams({ type: state.type, region: state.region, q: state.q.trim(), sort: state.sort });
    try {
      listings = await api("/listings?" + qs);
    } catch (e) {
      $("#grid").innerHTML = `<div class="empty">${esc(e.message)}</div>`; $("#resultCount").textContent = ""; return;
    }
    $("#resultCount").textContent = listings.length + (listings.length === 1 ? " result" : " results");
    $("#grid").innerHTML = listings.length ? listings.map(card).join("") :
      '<div class="empty">Nothing matches your filters. Clear the search or pick another region.</div>';
  }

  function card(l) {
    const mine = user && l.ownerId === user.id;
    const rating = typeof l.rating === "number" ? "★ " + l.rating.toFixed(1) : "New";
    return `<article class="card">
      <div class="card-top" style="background:${gradient(l.region)}">
        <span aria-hidden="true">${ICON[l.type]}</span><span class="pill">${esc(l.region)}</span>
      </div>
      <div class="card-body">
        <h3>${esc(l.name)}</h3>
        <div class="meta">${LABEL[l.type]} &middot; by ${esc(l.host)} &middot; ${rating}</div>
        <p>${esc(l.desc)}</p>
        <div class="tags">${l.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        <div class="card-foot">
          <span class="price">${inr(l.price)} <small>/ ${l.unit}</small></span>
          <span>
            ${mine ? `<button class="btn danger" data-remove="${l.id}" aria-label="Remove ${esc(l.name)}">Remove</button>` : ""}
            <button class="btn" data-book="${l.id}">Book now</button>
          </span>
        </div>
      </div>
    </article>`;
  }

  async function renderPlaces() {
    try { places = await api("/places"); }
    catch (e) { $("#placeGrid").innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    $("#placeGrid").innerHTML = places.map((p) => `<button class="card place-card" data-region="${esc(p.region)}">
      <div class="card-top" style="background:${gradient(p.region)}"><span aria-hidden="true">${p.emoji}</span><span class="pill">Best: ${esc(p.best)}</span></div>
      <div class="card-body"><h3>${esc(p.region)}</h3><div class="meta">${esc(p.tagline)}</div><p>${esc(p.desc)}</p>
      <div class="price"><small>${p.listingCount} listings. See them</small></div></div></button>`).join("");
  }

  /* ---------- booking dialog ---------- */
  const dlg = $("#bookDialog"), form = $("#bookForm");

  function openBooking(id) {
    current = listings.find((l) => String(l.id) === String(id));
    if (!current) return;
    if (!user) return openAuth("login", "Log in to book. It takes a few seconds.", () => openBooking(id));
    $("#bookTitle").textContent = current.name;
    $("#bookMeta").textContent = `${LABEL[current.type]} in ${current.region} · ${inr(current.price)} per ${current.unit}`;
    $("#bookDesc").textContent = current.desc;
    form.reset();
    form.name.value = user.name;
    form.guests.max = current.maxGuests;
    form.guests.value = Math.min(2, current.maxGuests);
    form.start.min = todayStr(); form.end.min = todayStr();
    const stay = current.type === "homestay";
    $("#outWrap").hidden = !stay; form.end.required = stay;
    $("#inLabel").textContent = stay ? "Check-in" : "Date";
    $("#formError").textContent = "";
    updatePrice();
    dlg.showModal();
  }

  const nights = () => (form.start.value && form.end.value)
    ? Math.round((new Date(form.end.value) - new Date(form.start.value)) / 864e5) : 0;
  function totalPrice() {
    const g = Math.max(1, parseInt(form.guests.value, 10) || 1);
    if (current.type === "homestay") return current.price * Math.max(0, nights());
    return current.type === "guide" ? current.price : current.price * g;
  }
  function updatePrice() {
    const t = totalPrice(); let note = "";
    if (current.type === "homestay") note = nights() > 0 ? ` for ${nights()} night${nights() > 1 ? "s" : ""}` : " (pick your dates)";
    if (current.type === "guide") note = " for the group, per day";
    if (current.type === "experience") note = ` for ${form.guests.value || 1} guest(s)`;
    $("#priceLine").textContent = "Total: " + (t ? inr(t) : "—") + note;
  }
  form.addEventListener("input", updatePrice);
  form.start.addEventListener("change", () => { form.end.min = form.start.value || todayStr(); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#formError"); err.textContent = "";
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const stay = current.type === "homestay";
    if (stay && form.end.value <= form.start.value) { err.textContent = "Check-out must be after check-in."; return; }
    const btn = $("#bookSubmit"); btn.disabled = true;
    try {
      const b = await api("/bookings", { method: "POST", body: {
        listingId: current.id, name: form.name.value, phone: form.phone.value,
        start: form.start.value, end: stay ? form.end.value : form.start.value, guests: form.guests.value } });
      dlg.close(); loadBookings();
      $("#doneText").textContent = `${b.listingName}, ${b.region}. Reference ${b.id}. Total ${inr(b.total)}, payable to the host on arrival.`;
      $("#doneDialog").showModal();
    } catch (ex) { err.textContent = ex.message; }
    btn.disabled = false;
  });
  $("#closeBook").addEventListener("click", () => dlg.close());
  $("#doneClose").addEventListener("click", () => $("#doneDialog").close());

  /* ---------- bookings ---------- */
  const when = (b) => b.type === "homestay" ? fmt(b.start) + " to " + fmt(b.end) : fmt(b.start);

  async function loadBookings() {
    const badge = $("#bookCount"), box = $("#bookingList"), hostWrap = $("#hostingWrap");
    if (!user) {
      badge.hidden = true; hostWrap.hidden = true;
      box.innerHTML = '<div class="note">Log in to see your bookings. <button class="linkbtn" type="button" data-login>Log in</button></div>';
      return;
    }
    try {
      const mine = await api("/bookings/mine");
      const active = mine.filter((b) => b.status === "confirmed").length;
      badge.hidden = !active; badge.textContent = active;
      box.innerHTML = mine.length ? mine.map((b) => `<div class="booking ${b.status}">
        <div><strong>${esc(b.listingName)}</strong> <span class="meta">(${esc(b.region)})</span> <span class="status ${b.status}">${b.status}</span><br>
        <span class="meta">${when(b)} &middot; ${b.guests} guest(s) &middot; ${inr(b.total)} &middot; Ref ${esc(b.id)}</span></div>
        ${b.status === "confirmed" ? `<button class="btn danger" data-cancel="${esc(b.id)}">Cancel booking</button>` : ""}</div>`).join("")
        : '<div class="empty">No bookings yet. Pick a stay, guide or experience above and book it.</div>';

      const hosting = await api("/bookings/hosting");
      hostWrap.hidden = !hosting.length;
      $("#hostingList").innerHTML = hosting.map((b) => `<div class="booking ${b.status}">
        <div><strong>${esc(b.listingName)}</strong> <span class="status ${b.status}">${b.status}</span><br>
        <span class="meta">${esc(b.name)}, ${esc(b.phone)} &middot; ${when(b)} &middot; ${b.guests} guest(s) &middot; ${inr(b.total)}</span></div></div>`).join("");
    } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }

  /* ---------- add listing ---------- */
  const addForm = $("#addForm");
  function gateList() {
    $("#listGate").hidden = !!user;
    Array.from(addForm.elements).forEach((el) => { el.disabled = !user; });
  }
  $("#listLogin").addEventListener("click", () => openAuth("login", "Log in to add your business."));

  addForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = addForm, err = $("#addError"); err.textContent = "";
    try {
      await api("/listings", { method: "POST", body: {
        name: f.name.value, type: f.type.value, region: f.region.value, host: f.host.value,
        price: f.price.value, maxGuests: f.maxGuests.value, tags: f.tags.value, desc: f.desc.value } });
      f.reset(); toast("Listing added. It's live now.");
      Object.assign(state, { type: "", region: "", q: "" }); syncControls();
      await Promise.all([fillRegions(), renderGrid(), renderPlaces()]);
      document.getElementById("explore").scrollIntoView();
    } catch (ex) { err.textContent = ex.message; }
  });

  /* ---------- events ---------- */
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.id === "loginBtn" || t.hasAttribute("data-login")) openAuth("login");
    else if (t.id === "logoutBtn") { setUser(null, null); toast("Logged out."); }
    else if (t.dataset.book) openBooking(t.dataset.book);
    else if (t.dataset.cancel) {
      if (!confirm("Cancel this booking?")) return;
      try { await api("/bookings/" + encodeURIComponent(t.dataset.cancel), { method: "DELETE" }); toast("Booking cancelled."); loadBookings(); }
      catch (ex) { toast(ex.message); }
    } else if (t.dataset.remove) {
      if (!confirm("Remove this listing?")) return;
      try { await api("/listings/" + t.dataset.remove, { method: "DELETE" }); toast("Listing removed."); renderGrid(); renderPlaces(); fillRegions(); }
      catch (ex) { toast(ex.message); }
    } else if (t.dataset.region) {
      Object.assign(state, { region: t.dataset.region, type: "", q: "" }); syncControls(); renderGrid();
      document.getElementById("explore").scrollIntoView();
    } else if (t.classList.contains("chip")) { state.type = t.dataset.type; syncControls(); renderGrid(); }
  });

  let debounce;
  $("#q").addEventListener("input", (e) => { state.q = e.target.value; clearTimeout(debounce); debounce = setTimeout(renderGrid, 250); });
  $("#region").addEventListener("change", (e) => { state.region = e.target.value; renderGrid(); });
  $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(); });
  $("#heroSearch").addEventListener("submit", (e) => {
    e.preventDefault();
    state.region = $("#heroRegion").value; state.type = $("#heroType").value;
    syncControls(); renderGrid(); document.getElementById("explore").scrollIntoView();
  });

  function syncControls() {
    $$(".chip").forEach((c) => c.classList.toggle("active", c.dataset.type === state.type));
    $("#region").value = state.region; $("#heroRegion").value = state.region; $("#q").value = state.q;
  }

  /* ---------- start ---------- */
  renderAuth(); gateList();
  $("#grid").innerHTML = '<div class="loading">Loading listings…</div>';
  (async function start() {
    if (token) {
      try { const r = await api("/auth/me"); user = r.user; safeSet("nt_user", JSON.stringify(user)); renderAuth(); gateList(); }
      catch (e) {}
    }
    await renderPlaces();
    await Promise.all([fillRegions().catch(() => {}), renderGrid()]);
    loadBookings();
  })();
})();
