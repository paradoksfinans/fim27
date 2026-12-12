/* Football Imperium Manager – Anbindung an die Social-Reward-Plattform.
 *
 * Läuft das Spiel in der Social-Reward-App (iframe), meldet es Siege, abgeschlossene Saisons und Titel
 * als Belohnungs-Anfragen. Wie viele SRC es dafür gibt, entscheidet allein der Server
 * (Admin → Spiele → Belohnungsregeln). Die Erweiterungen „Volle Ligen“ und „30 Ligen“ werden dort mit SRC
 * freigeschaltet statt über den Testschalter.
 * Wird das Spiel direkt geöffnet (Browser, PWA), ist sr.connected false und hier passiert nichts.
 *
 * Diese Datei wird nach dem Spielcode geladen und hängt sich an bestehende Funktionen
 * (endMatch, endSeason, xOwned, xCard, ACT.xTog), ohne sie zu verändern.
 */
(function () {
  'use strict';
  // Only accept the Social Reward host app (web, iOS, Android); the local dev host only when the game itself runs locally.
  const HOST_ORIGINS = ['https://play.socialrewardcoin.com', 'capacitor://localhost', 'https://localhost'].concat(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? ['http://localhost:5173'] : []);
  if (!window.SocialReward) return;

  var sr = null;
  var owned = {}; // SKU -> true
  var SKU = { full: 'fim_full_leagues', more: 'fim_30_leagues' };
  var price = {}; // SKU -> Preis in SRC (vom Server)

  function on() { return !!(sr && sr.connected); }

  function toast(text) {
    var d = document.createElement('div');
    d.textContent = text;
    d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);transform:translateX(-50%);' +
      'z-index:9999;background:#14110b;color:#f5d36b;border:1px solid #f5d36b55;border-radius:12px;padding:8px 14px;' +
      'font:700 14px system-ui,sans-serif;pointer-events:none';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 2600);
  }

  // Jede Karriere bekommt eine eigene ID, damit dieselbe Saison in einer neuen Karriere wieder zählt,
  // ein Neuladen derselben Partie aber nichts doppelt gutschreibt.
  function career() {
    if (typeof S === 'undefined' || !S) return 'x';
    if (!S.srId) S.srId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return S.srId;
  }

  function reward(rule, key, score) {
    if (!on()) return;
    sr.claimReward(rule, { key: ('fim-' + key).replace(/[^A-Za-z0-9_.:-]/g, '_').slice(0, 80), score: score })
      .then(function (r) { if (r.granted > 0 && !r.replayed) toast('+' + r.granted + ' SRC'); })
      .catch(function () {}); // Tageslimit, Abklingzeit usw. sind normal
  }

  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

  var trophSeen = -1;
  function checkTrophies() {
    if (!on() || typeof S === 'undefined' || !S || !S.troph) return;
    var n = S.troph.length;
    if (trophSeen < 0 || n < trophSeen) trophSeen = n; // neue Karriere oder erster Aufruf
    for (var i = trophSeen; i < n; i++) reward('trophy', 't-' + career() + '-' + i + '-' + hash(String(S.troph[i])), i + 1);
    if (n > trophSeen) sr.submitScore(n).catch(function () {});
    trophSeen = n;
  }

  // Texte für die Übersetzung des Spiels (Reihenfolge wie im Spiel: en, tr, es, it, fr, pt)
  var NOTE = 'Einmal mit SRC freischalten, danach bei jedem neuen Spiel an- und ausschaltbar.';
  try {
    I18N_D[NOTE] = [
      'Unlock once with SRC, then switch it on or off for every new game.',
      'SRC ile bir kez aç, sonra her yeni oyunda açıp kapatabilirsin.',
      'Desbloquéalo una vez con SRC y luego actívalo o desactívalo en cada partida nueva.',
      'Sbloccalo una volta con SRC, poi attivalo o disattivalo a ogni nuova partita.',
      'Débloque-le une fois avec des SRC, puis active-le ou désactive-le à chaque nouvelle partie.',
      'Desbloqueie uma vez com SRC e depois ative ou desative em cada novo jogo.',
    ];
    I18N.ex = null; // Wörterbuch beim nächsten Zeichnen neu aufbauen
  } catch (e) {}

  // ───────────── Spielereignisse ─────────────
  function hook() {
    if (typeof endMatch === 'function') {
      var origEnd = endMatch;
      endMatch = function () {
        var before = typeof MS !== 'undefined' && MS && MS.over;
        var r = origEnd.apply(this, arguments);
        try {
          if (on() && !before && MS && MS.over) {
            var ug = MS.uh ? MS.hg : MS.ag, og = MS.uh ? MS.ag : MS.hg, won = ug > og;
            if (ug === og && MS.pen) won = (MS.uh ? MS.pen[0] : MS.pen[1]) > (MS.uh ? MS.pen[1] : MS.pen[0]);
            if (won) reward('match_win', 'm-' + career() + '-' + S.season + '-' + S.evi + '-' + MS.H.id + '-' + MS.A.id, ug);
            checkTrophies();
          }
        } catch (e) {}
        return r;
      };
    }
    if (typeof endSeason === 'function') {
      var origSeason = endSeason;
      endSeason = function () {
        var season = S && S.season;
        var r = origSeason.apply(this, arguments);
        try {
          if (on() && S && S.user != null && !S.fired) reward('season_complete', 's-' + career() + '-' + season);
          checkTrophies();
        } catch (e) {}
        return r;
      };
    }

    // Erweiterungen: in der Plattform nur nach Kauf mit SRC
    if (typeof xOwned === 'function') {
      var origOwned = xOwned;
      xOwned = function () {
        var X = origOwned();
        if (!on()) return X;
        return { full: X.full && owned[SKU.full] ? 1 : 0, more: X.more && owned[SKU.more] ? 1 : 0 };
      };
    }
    if (typeof xCard === 'function') {
      var origCard = xCard;
      xCard = function () {
        if (!on()) return origCard();
        if (!S || S.user != null) return '';
        var X = xOwned();
        var row = function (k, title, text) {
          var sku = SKU[k], btn;
          if (owned[sku]) btn = '<button class="chip ' + (X[k] ? 'on' : '') + '" data-act="xTog" data-k="' + k + '">' + (X[k] ? 'An ✓' : 'Aus') + '</button>';
          else btn = '<button class="chip" data-act="srBuy" data-k="' + k + '">' + (price[sku] ? price[sku] + ' SRC' : 'SRC') + '</button>';
          return '<div class="fac"><div><h4>' + title + '</h4><div class="fx">' + text + '</div></div>' + btn + '</div>';
        };
        return sec('Erweiterung', 'Social Reward',
          row('full', 'Volle Ligen', '18 statt 10 Vereine pro Liga, 34 Spieltage') +
          row('more', '30 Ligen', '18 weitere Länder von der Schweiz bis Finnland, Europapokal mit 36 Vereinen wie im echten Leben') +
          '<p class="note">' + NOTE + '</p>');
      };
    }
    if (typeof ACT === 'object' && ACT) {
      var origTog = ACT.xTog;
      ACT.xTog = function (d) {
        if (on() && !owned[SKU[d.k]]) return;
        return origTog(d);
      };
      ACT.srBuy = function (d) {
        var sku = SKU[d.k];
        if (!on() || !sku || owned[sku]) return;
        sr.spend(sku).then(function (r) {
          if (!r || !r.ok) return;
          owned[sku] = true;
          var X = {};
          try { X = JSON.parse(localStorage.getItem(XKEY)) || {}; } catch (e) {}
          X[d.k] = 1;
          xSet(X);
          if (S && S.user == null) { S = newWorld(); UI.setupNat = Math.min(UI.setupNat | 0, NN() - 1); }
          render();
        }).catch(function () {});
      };
    }
  }

  hook();

  window.SocialReward.init({ timeout: 3000, hostOrigins: HOST_ORIGINS }).then(function (client) {
    sr = client;
    if (!on()) return;
    document.documentElement.classList.add('in-platform');
    sr.ready();
    Promise.all([sr.getInventory().catch(function () { return []; }), sr.getStore().catch(function () { return []; })]).then(function (res) {
      res[0].forEach(function (s) { owned[s] = true; });
      res[1].forEach(function (i) { price[i.sku] = i.price; });
      // Startbildschirm neu zeichnen, damit die Erweiterungen den richtigen Stand zeigen
      try { if (S && S.user == null) { S = newWorld(); render(); } } catch (e) {}
    });
    checkTrophies();
  });
})();
