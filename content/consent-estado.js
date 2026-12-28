// Analytics Copilot: estado del consentimiento para el icono (world MAIN, document_start)
//
// Lee en qué punto está Consent Mode en la página y avisa cuando cambia, para que el
// icono de la barra lo enseñe sin abrir la extensión. Solo lee: no toca la web, no
// hace peticiones y lo único que sale de aquí es una palabra (si, no, parcial,
// espera) y las dos señales principales, que recoge consent-relay.js.
//
// Un update no siempre significa que el usuario haya elegido: OneTrust y otras CMPs
// mandan uno al cargar con todo denegado. Por eso se pregunta también a la CMP si hay
// una decisión guardada. Si la CMP no se conoce, manda el update.

(function () {
  if (window !== window.top || window.__acConsent) return;

  var SENALES = ["ad_storage", "analytics_storage", "ad_user_data", "ad_personalization"];

  function valor(v) {
    if (v === true || v === "granted") return "granted";
    if (v === false || v === "denied") return "denied";
    return null;
  }

  // Lo que ha recibido Google: { senal: { def, upd } }. Del estado interno del tag y,
  // mientras no ha cargado, del dataLayer.
  function senales() {
    var out = {}, ics = window.google_tag_data && window.google_tag_data.ics, ent = ics && ics.entries;
    var hay = false;
    SENALES.forEach(function (k) {
      var e = ent && (typeof ent.get === "function" ? ent.get(k) : ent[k]);
      out[k] = { def: e ? valor(e.default) : null, upd: e ? valor(e.update) : null };
      if (out[k].def || out[k].upd) hay = true;
    });
    if (hay) return out;
    var dl = Array.isArray(window.dataLayer) ? window.dataLayer : [];
    for (var i = 0; i < dl.length; i++) {
      var d = dl[i];
      if (!d || d[0] !== "consent" || !d[2] || (d[1] !== "default" && d[1] !== "update")) continue;
      SENALES.forEach(function (k) {
        var v = valor(d[2][k]);
        if (v) out[k][d[1] === "default" ? "def" : "upd"] = v;
      });
    }
    return out;
  }

  // ¿Hay una decisión del usuario según la CMP? true, false o null si no se sabe
  function cookie(n) {
    var m = ("; " + document.cookie).split("; " + n + "=");
    return m.length > 1 ? decodeURIComponent(m.pop().split(";")[0]) : null;
  }
  var tcf = null;
  function escucharTcf() {
    if (escucharTcf.hecho || typeof window.__tcfapi !== "function") return;
    escucharTcf.hecho = true;
    window.__tcfapi("addEventListener", 2, function (d, ok) {
      if (!ok || !d) return;
      if (d.gdprApplies === false) tcf = null;
      else if (d.eventStatus === "useractioncomplete" || d.eventStatus === "tcloaded") tcf = true;
      // Volver a abrir el panel no borra lo que ya se eligió
      else if (d.eventStatus === "cmpuishown" && tcf !== true) tcf = false;
      comprobar();
    });
  }
  var CMPS = [
    function () { return window.OneTrust && typeof OneTrust.IsAlertBoxClosed === "function" ? !!OneTrust.IsAlertBoxClosed() : null; },
    function () { return window.Cookiebot && typeof Cookiebot.hasResponse === "boolean" ? Cookiebot.hasResponse : null; },
    function () { return window.CookieScript && CookieScript.instance ? /"action"\s*:\s*"(accept|reject)/.test(cookie("CookieScriptConsent") || "") : null; },
    function () { return typeof window.getCkyConsent === "function" ? !!getCkyConsent().isUserActionCompleted : null; },
    function () { return window.Didomi && typeof Didomi.shouldConsentBeCollected === "function" ? (Didomi.shouldConsentBeCollected() ? false : Didomi.isConsentRequired() || null) : null; },
    function () { return window.UC_UI && UC_UI.isInitialized && UC_UI.isInitialized() ? !UC_UI.isConsentRequired() : null; },
    function () { return window.complianz ? cookie("cmplz_banner-status") === "dismissed" : null; },
    function () {
      var c = window.Shopify && Shopify.customerPrivacy && Shopify.customerPrivacy.currentVisitorConsent;
      if (typeof c !== "function") return null;
      var v = Shopify.customerPrivacy.currentVisitorConsent();
      return ["marketing", "analytics", "preferences"].some(function (k) { return v[k] === "yes" || v[k] === "no"; });
    },
  ];
  function decidido() {
    for (var i = 0; i < CMPS.length; i++) {
      try { var r = CMPS[i](); if (r === true || r === false) return r; } catch (e) {}
    }
    try { escucharTcf(); } catch (e) {}
    return tcf;
  }

  function leer() {
    var s = senales(), dec = decidido();
    var hayUpd = SENALES.some(function (k) { return s[k].upd; });
    var hayDef = SENALES.some(function (k) { return s[k].def; });
    var ahora = function (k) { return s[k].upd || s[k].def; };
    var r = { estado: "nada", ad: ahora("ad_storage"), an: ahora("analytics_storage"), decidido: dec, faltan: [], sinUpdate: false };
    if (!hayUpd && !hayDef) return r;
    if (dec === false || (dec === null && !hayUpd)) { r.estado = "espera"; return r; }
    var v = SENALES.map(ahora).filter(Boolean);
    // Ya eligió, pero la web no se lo ha dicho a Google: sigue contando el default
    r.sinUpdate = !hayUpd;
    r.faltan = SENALES.filter(function (k) { return ahora(k) === "denied"; });
    r.estado = v.every(function (x) { return x === "granted"; }) ? "si"
      : v.every(function (x) { return x === "denied"; }) ? "no" : "parcial";
    return r;
  }

  var ultimo = "";
  function comprobar(forzar) {
    var r; try { r = leer(); } catch (e) { return; }
    var firma = [r.estado, r.ad || "", r.an || "", r.faltan.join(", "), r.sinUpdate ? 1 : ""].join("|");
    if (firma === ultimo && !forzar) return;
    if (!ultimo && r.estado === "nada" && !forzar) return;
    ultimo = firma;
    document.dispatchEvent(new CustomEvent("ac-consent", { detail: firma }));
  }

  // La usa también la herramienta Consent, para decir lo mismo que el icono
  Object.defineProperty(window, "__acConsent", { value: leer });

  document.addEventListener("ac-consent-pide", function () { comprobar(true); });
  // Al pulsar el banner se mira enseguida; el resto del tiempo, cada segundo y solo
  // con la pestaña a la vista
  document.addEventListener("click", function () { [80, 300, 800].forEach(function (ms) { setTimeout(comprobar, ms); }); }, true);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) comprobar(); });
  setInterval(function () { if (!document.hidden) comprobar(); }, 1000);
  document.addEventListener("DOMContentLoaded", function () { comprobar(); });
  comprobar();
})();
