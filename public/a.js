/* The Believing Room: privacy-first analytics. No cookies, no storage of personal data, no third parties.
   Honours Do Not Track, Global Privacy Control and the opt-out at /privacy#analytics. */
(function () {
  var d = document, w = window, n = navigator, l = location, E = "/api/a";
  try { if (n.globalPrivacyControl || n.doNotTrack === "1" || w.doNotTrack === "1" || localStorage.getItem("tbr_no_track") === "1") return; } catch (e) {}
  if (/^\/(admin|portal|invoice|unsubscribe)(\/|$)/.test(l.pathname)) return;
  var cur = "", vis = 0, since = d.visibilityState === "visible" ? Date.now() : 0;
  function utm() {
    var q = new URLSearchParams(l.search), o = {};
    ["source", "medium", "campaign", "content"].forEach(function (k) { var v = q.get("utm_" + k); if (v) o[k] = v.slice(0, 100); });
    if (!o.source && q.get("ref")) o.source = q.get("ref").slice(0, 60);
    return o;
  }
  function send(kind, name, props, beacon) {
    var b = JSON.stringify({ k: kind, n: name || null, p: cur || l.pathname, t: (d.title || "").slice(0, 120), r: d.referrer || null, u: utm(), l: (n.language || "").slice(0, 12), x: props || null, e: kind === "engage" ? vis : null });
    if (beacon && n.sendBeacon) { n.sendBeacon(E, b); return; }
    try { fetch(E, { method: "POST", body: b, headers: { "Content-Type": "application/json" }, keepalive: true, credentials: "same-origin" }).catch(function () {}); } catch (e) {}
  }
  function tick() { if (since) { vis += Date.now() - since; since = d.visibilityState === "visible" ? Date.now() : 0; } }
  function flush(beacon) { tick(); if (cur && vis >= 1000) send("engage", null, null, beacon); vis = 0; }
  function view() {
    if (l.pathname === cur) return;
    if (cur) flush(false);
    cur = l.pathname; since = d.visibilityState === "visible" ? Date.now() : 0;
    setTimeout(function () { send("pageview"); if (d.querySelector('meta[name="tbr-404"]')) send("event", "not_found"); }, 50);
  }
  ["pushState", "replaceState"].forEach(function (m) { var o = history[m]; history[m] = function () { var r = o.apply(this, arguments); setTimeout(view, 0); return r; }; });
  w.addEventListener("popstate", view);
  d.addEventListener("visibilitychange", function () { if (d.visibilityState === "hidden") flush(true); else since = Date.now(); });
  w.addEventListener("pagehide", function () { flush(true); });
  d.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest ? ev.target : null; if (!t) return;
    var tr = t.closest("[data-track]"); if (tr) send("event", tr.getAttribute("data-track"), { label: (tr.textContent || "").trim().slice(0, 60) });
    var a = t.closest("a[href]"); if (!a) return;
    var h = a.getAttribute("href") || "";
    if (/^mailto:/i.test(h)) return send("event", "email_click");
    if (/^tel:/i.test(h)) return send("event", "phone_click");
    if (/wa\.me|whatsapp\.com/i.test(h)) return send("event", "whatsapp_click");
    try { var u = new URL(a.href); if (u.host !== l.host) send("event", "outbound", { to: u.host + u.pathname.slice(0, 60) }); else if (/\.(pdf|zip|docx?|pptx?|xlsx?)$/i.test(u.pathname)) send("event", "download", { file: u.pathname.slice(-60) }); } catch (e) {}
  }, true);
  w.addEventListener("tbr:track", function (e) { var x = e.detail || {}; if (x.name) send("event", x.name, x.props); });
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", view); else view();
})();
