// Analytics Copilot: relay del estado del consentimiento (world aislado, document_start)
// Recoge lo que lee consent-estado.js en la página y se lo pasa al service worker,
// que pinta el sello en el icono de esa pestaña.

(function () {
  if (window !== window.top || window.__AC_CONSENT_RELAY) return;
  window.__AC_CONSENT_RELAY = true;
  var activo = true;

  document.addEventListener("ac-consent", function (e) {
    if (!activo || typeof e.detail !== "string") return;
    var p = e.detail.split("|");
    try { chrome.runtime.sendMessage({ type: "consent-icono", estado: p[0], ad: p[1], an: p[2], faltan: p[3], sinUpdate: p[4] === "1" }).catch(function () {}); } catch (err) {}
  });
  function pedir() { document.dispatchEvent(new CustomEvent("ac-consent-pide")); }

  // Chrome quita el icono de la pestaña al navegar. Al volver atrás la página sale de
  // la memoria sin volver a cargarse, y al activarse una precargada pasa lo mismo.
  window.addEventListener("pageshow", function (e) { if (e.persisted) pedir(); });
  document.addEventListener("prerenderingchange", pedir);

  // El service worker avisa si cambia el color del icono o se desactiva en Ajustes
  chrome.runtime.onMessage.addListener(function (m) {
    if (!m || m.type !== "consent-icono-ajuste") return;
    activo = m.activo !== false;
    if (activo) pedir();
  });
  pedir();
})();
