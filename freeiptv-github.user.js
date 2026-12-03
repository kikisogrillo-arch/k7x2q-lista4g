// ==UserScript==
// @name         FreeIPTV -> GitHub
// @namespace    k7x2q-lista4g
// @version      1.0
// @description  Quando compare il link M3U, lo scrive in link.txt su GitHub
// @match        *://*.ottc.xyz/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      api.github.com
// ==/UserScript==
(function () {
  "use strict";
  var RE = /https?:\/\/[^\s"'<>]+\/get\.php\?username=[^\s"'<>]+/i;

  function banner(msg, ok) {
    var d = document.getElementById("gh-banner");
    if (!d) {
      d = document.createElement("div");
      d.id = "gh-banner";
      d.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2147483647;padding:12px 14px;font:16px sans-serif;text-align:center;color:#fff";
      document.body.appendChild(d);
    }
    d.style.background = ok ? "#0f6b57" : "#a4411a";
    d.textContent = msg;
  }

  function cfg(force) {
    var c = { owner: GM_getValue("owner", ""), repo: GM_getValue("repo", "k7x2q-lista4g"), token: GM_getValue("token", "") };
    if (force || !c.owner || !c.token) {
      c.owner = prompt("Nome utente GitHub:", c.owner) || c.owner;
      c.repo = prompt("Nome del repository:", c.repo) || c.repo;
      c.token = prompt("Token GitHub (permesso Contents: lettura e scrittura, solo su questo repository):", "") || c.token;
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
      headers: { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "Content-Type": "application/json" },
      data: body ? JSON.stringify(body) : undefined,
      onload: function (r) { cb(null, r); },
      onerror: function () { cb(new Error("connessione")); }
    });
  }

  function push(link) {
    var c = cfg(false);
    if (!c.owner || !c.token) { banner("Configurazione GitHub mancante.", false); return; }
    var path = "/repos/" + encodeURIComponent(c.owner) + "/" + encodeURIComponent(c.repo) + "/contents/link.txt";
    banner("Invio del link a GitHub...", true);
    gh("GET", path, c.token, null, function (e, r) {
      var sha = null;
      if (!e && r.status === 200) {
        try { sha = JSON.parse(r.responseText).sha; } catch (x) {}
      } else if (e || r.status !== 404) {
        banner("GitHub: errore " + (e ? e.message : r.status) + ". Controlla utente, repository e token.", false);
        return;
      }
      var body = { message: "Aggiorna link m3u", content: btoa(link + "\n") };
      if (sha) body.sha = sha;
      gh("PUT", path, c.token, body, function (e2, r2) {
        if (!e2 && (r2.status === 200 || r2.status === 201)) {
          GM_setValue("last", link);
          banner("Fatto: link inviato a GitHub. La playlist IT si aggiorna tra qualche minuto.", true);
        } else {
          banner("GitHub: errore " + (e2 ? e2.message : r2.status) + ".", false);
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

  if (typeof GM_registerMenuCommand === "function") {
    GM_registerMenuCommand("Reimposta GitHub", function () { cfg(true); });
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (tries > 600) { clearInterval(timer); return; }
    var link = find();
    if (!link) return;
    clearInterval(timer);
    if (link === GM_getValue("last", "")) { banner("Questo link \u00e8 gi\u00e0 stato inviato a GitHub.", true); return; }
    push(link);
  }, 1000);
})();
