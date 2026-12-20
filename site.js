// Sente website: formulieren (Supabase) en routefilter.
{
const $ = s => document.querySelector(s);
const SB = "https://usewnqqhvswypxiotiih.supabase.co/rest/v1/", KEY = "sb_publishable_VXFwS2eN7lz0z1UIt9jLUA_U45CE3_t";
async function save(table, row) {
  const r = await fetch(SB + table, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(row) });
  if (r.status === 409) return "dubbel";
  if (!r.ok) throw new Error(r.status);
}

const wf = $("#waitForm");
if (wf) wf.addEventListener("submit", async e => {
  e.preventDefault();
  const m = $("#w-mail"), msg = $("#waitMsg"), b = wf.querySelector("button");
  msg.hidden = false;
  if (!m.value || !m.checkValidity()) { msg.textContent = "Vul een geldig e-mailadres in."; return; }
  if (!$("#w-ok").checked) { msg.textContent = "Vink het vakje aan om e-mails te ontvangen."; return; }
  b.disabled = true; msg.textContent = "Even geduld...";
  try {
    const res = await save("wachtlijst", { email: m.value.trim().toLowerCase(), telefoon: $("#w-os").value, afstand: $("#w-lvl").value });
    msg.textContent = res === "dubbel" ? "Je stond al op de wachtlijst. Je hoort van ons bij de lancering." : "Je staat op de wachtlijst. We laten het je weten zodra de app er is.";
    wf.reset();
  } catch { msg.textContent = "Inschrijven lukt nu even niet. Probeer het later opnieuw."; }
  b.disabled = false;
});

const cf = $("#contactForm");
if (cf) cf.addEventListener("submit", async e => {
  e.preventDefault();
  const msg = $("#contactMsg"), b = cf.querySelector("button");
  msg.hidden = false;
  if (!$("#c-mail").value || !$("#c-mail").checkValidity() || !$("#c-msg").value.trim()) { msg.textContent = "Vul je e-mailadres en een bericht in."; return; }
  b.disabled = true; msg.textContent = "Even geduld...";
  try {
    await save("contactberichten", { naam: $("#c-name").value.trim(), email: $("#c-mail").value.trim(), onderwerp: $("#c-sub").value, bericht: $("#c-msg").value.trim() });
    msg.textContent = "Bedankt, je bericht is verstuurd. Je krijgt dezelfde dag antwoord.";
    cf.reset();
  } catch { msg.textContent = "Versturen lukt nu even niet. Probeer het later opnieuw."; }
  b.disabled = false;
});

// Chat met de Sente-assistent (zelfde AI-klantenservice als in de app, Edge Function "support").
const log = $("#supLog");
if (log) {
  const FN = "https://usewnqqhvswypxiotiih.supabase.co/functions/v1/support";
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem("sente.sup." + k); localStorage.setItem("sente.sup." + k, v); } catch {} };
  let anon = ls("anon"); if (!anon) { anon = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join(""); ls("anon", anon); }
  let conv = ls("conv") || null, busy = false;
  const LINK = { open_planner: "../#plannen", start_recording: "../#opnemen", open_saved: "../#bewaard", open_profile: "../#lopers", login: "../#lopers", open_settings: "../#lopers", emergency_contacts: "../#lopers", connect_strava: "../#lopers", open_privacy: "privacy.html", install_app: "../installeer/", export_data: "../#lopers", delete_account: "../#lopers" };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const add = (role, text, buttons) => {
    const d = document.createElement("div"); d.className = "m " + role;
    d.innerHTML = esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>") + ((buttons || []).length ? "<div>" + buttons.map(b => `<a class="btn ghost" href="${LINK[b.action] || "../"}">${esc(b.label || "Open")}</a>`).join("") + "</div>" : "");
    log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  };
  const call = body => fetch(FN, { method: "POST", headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + KEY }, body: JSON.stringify({ ...body, anon }) }).then(r => r.json());
  const send = async text => {
    text = (text || "").trim(); if (!text || busy) return; busy = true;
    $("#supQ").hidden = true; add("user", text); $("#supT").value = "";
    const w = add("assistant typing", "…");
    try {
      const j = await call({ action: "chat", conv_id: conv, message: text, channel: "site", ctx: { appv: "site", ua: navigator.userAgent, screen: innerWidth + "x" + innerHeight, lang: navigator.language } });
      if (j.conv_id) { conv = j.conv_id; ls("conv", conv); }
      w.remove(); add("assistant", j.reply || "Er ging iets mis. Probeer opnieuw.", j.buttons);
    } catch { w.remove(); add("assistant", "De assistent is nu niet bereikbaar. Laat hieronder een bericht achter, dan antwoorden we per mail."); }
    busy = false;
  };
  $("#supS").addEventListener("click", () => send($("#supT").value));
  $("#supT").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send($("#supT").value); } });
  document.querySelectorAll("#supQ button").forEach(b => b.addEventListener("click", () => send(b.textContent)));
  if (conv) call({ action: "history", conv_id: conv }).then(j => { (j.messages || []).forEach(m => add(m.role === "user" ? "user" : "assistant", m.text, m.buttons)); if ((j.messages || []).length) $("#supQ").hidden = true; }).catch(() => {});
}

const grid = $("#allRoutes");
if (grid) {
  const st = { c: "", l: "" };
  const apply = () => {
    let n = 0;
    grid.querySelectorAll(".rc").forEach(c => { const ok = (!st.c || c.dataset.c === st.c) && (st.l === "" || c.dataset.l === st.l); c.hidden = !ok; if (ok) n++; });
    $("#cnt").textContent = n === 1 ? "1 route" : n + " routes";
  };
  const wire = (id, key) => document.querySelectorAll(`#${id} button`).forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(`#${id} button`).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    st[key] = b.dataset.v;
    if (key === "c") history.replaceState(null, "", b.dataset.k ? "#" + b.dataset.k : location.pathname);
    apply();
  }));
  wire("fc", "c"); wire("fl", "l");
  const fromHash = () => { const k = location.hash.slice(1); const b = k && document.querySelector(`#fc button[data-k="${k}"]`); if (b) b.click(); };
  addEventListener("hashchange", fromHash); fromHash();
}
}
