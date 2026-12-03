// ==UserScript==
// @name         FreeIPTV -> GitHub
// @namespace    k7x2q-lista4g
// @version      1.1
// @description  Quando compare il link M3U, lo scrive in link.txt su GitHub
// @match        *://*.ottc.xyz/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      api.github.com
// @noframes
// ==/UserScript==
(function () {
  "use strict";
  var RE = /https?:\/\/[^\s"'<>]+\/get\.php\?username=[^\s"'<>]+/i;
  var state = { msg: "", kind: "info", tap: null };
  var busy = false, autoDone = false;

  // Striscia in cima alla pagina: mostra sempre cosa sta facendo lo script.
  function show(msg, kind, tap) {
    state = { msg: msg, kind: kind, tap: tap || null };
    var d = document.getElementById("gh-banner");
    if (!d) {
      d = document.createElement("div");
      d.id = "gh-banner";
      d.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2147483647;padding:12px 14px;font:16px sans-serif;text-align:center;color:#fff;cursor:pointer";
      (document.documentElement || document.body).appendChild(d);
    }
    d.style.background = kind === "ok" ? "#0f6b57" : kind === "err" ? "#a4411a" : "#37474f";
    d.textContent = msg;
    d.onclick = state.tap;
  }

  function cfg(force) {
    var c = { owner: GM_getValue("owner", ""), repo: GM_getValue("repo", "k7x2q-lista4g"), token: GM_getValue("token", "") };
    if (force || !c.owner || !c.token) {
      var o = prompt("Nome utente GitHub:", c.owner);
      var r = prompt("Nome del repository:", c.repo);
      var t = prompt("Token GitHub (permesso Contents: lettura e scrittura su questo repository):", "");
      if (o) c.owner = o.trim();
      if (r) c.repo = r.trim();
      if (t) c.token = t.trim();
      GM_setValue("owner", c.owner);
      GM_setValue("repo", c.repo);
      GM_setValue("token", c.token);
    }
    return c;
  }

  function gh(method, path, token, body, cb) {
    GM_xmlhttpRequest({
      method: method,
      url: "https://api.github.com" + path,
      timeout: 25000,
      headers: { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "Content-Type": "application/json" },
      data: body ? JSON.stringify(body) : undefined,
      onload: function (r) { cb(null, r); },
      onerror: function () { cb(new Error("connessione bloccata o assente")); },
      ontimeout: function () { cb(new Error("tempo scaduto")); }
    });
  }

  function why(e, r) {
    if (e) return e.message;
    var m = "";
    try { m = JSON.parse(r.responseText).message; } catch (x) {}
    return r.status + (m ? " - " + m : "");
  }

  function fail(where, e, r, link) {
    busy = false;
    var cfgProblem = !e && (r.status === 401 || r.status === 403 || r.status === 404);
    show("GitHub (" + where + "): " + why(e, r) + ". Tocca qui per " + (cfgProblem ? "rimettere i dati GitHub." : "riprovare."), "err", function () {
      if (cfgProblem) cfg(true);
      push(link);
    });
  }

  function push(link) {
    if (busy) return;
    var c = cfg(false);
    if (!c.owner || !c.token) {
      show("Mancano i dati GitHub. Tocca qui per inserirli.", "err", function () { cfg(true); push(link); });
      return;
    }
    busy = true;
    show("Invio del link a GitHub...", "info");
    var path = "/repos/" + encodeURIComponent(c.owner) + "/" + encodeURIComponent(c.repo) + "/contents/link.txt";
    gh("GET", path, c.token, null, function (e, r) {
      var sha = null;
      if (!e && r.status === 200) {
        try { sha = JSON.parse(r.responseText).sha; } catch (x) {}
      } else if (e || r.status !== 404) {
        fail("lettura", e, r, link);
        return;
      }
      var body = { message: "Aggiorna link m3u", content: btoa(link + "\n") };
      if (sha) body.sha = sha;
      gh("PUT", path, c.token, body, function (e2, r2) {
        if (!e2 && (r2.status === 200 || r2.status === 201)) {
          busy = false;
          GM_setValue("last", link);
          show("Fatto: link inviato a GitHub. La playlist IT si aggiorna tra qualche minuto.", "ok");
        } else {
          fail("salvataggio", e2, r2, link);
        }
      });
    });
  }

  function find() {
    var m = (document.body ? document.body.innerText : "").match(RE);
    if (m) return m[0];
    var ins = document.querySelectorAll("input,textarea");
    for (var i = 0; i < ins.length; i++) {
      var mm = (ins[i].value || "").match(RE);
      if (mm) return mm[0];
    }
    return null;
  }

  function manual() {
    var l = find();
    if (!l) {
      show("Non vedo ancora il link m3u in questa pagina. Premi prima il bottone antibot, poi tocca qui.", "err", manual);
      return;
    }
    push(l);
  }

  if (typeof GM_registerMenuCommand === "function") {
    GM_registerMenuCommand("Reimposta GitHub", function () { cfg(true); });
  }

  show("Script attivo: premi il bottone antibot e invio il link a GitHub. Puoi anche toccare qui per inviare adesso.", "info", manual);

  var tries = 0;
  var timer = setInterval(function () {
    if (++tries > 900) { clearInterval(timer); return; }
    if (!document.getElementById("gh-banner")) show(state.msg, state.kind, state.tap);
    if (autoDone) return;
    var l = find();
    if (!l) return;
    autoDone = true;
    if (l === GM_getValue("last", "")) {
      show("Questo link \u00e8 gi\u00e0 stato inviato a GitHub. Tocca qui per rinviarlo.", "ok", function () { push(l); });
      return;
    }
    push(l);
  }, 1000);
})();
