// Analytics Copilot: relay del Debug, dataLayer en vivo (world aislado, document_start)
// El script de la página (datalayer-hook.js) no puede hablar con la extensión.
// Este lo escucha y reenvía cada push al service worker, que solo lo guarda si
// la pestaña está grabando.

(function () {
  if (window.__AC_DL_RELAY) return;
  window.__AC_DL_RELAY = true;

  window.addEventListener("message", function (e) {
    if (e.source !== window) return;
    var m = e.data;
    if (!m || m.__acDataLayer !== true || typeof m.pagina !== "string") return;
    try {
      chrome.runtime.sendMessage({
        type: "dl-push",
        pagina: m.pagina.slice(0, 40),
        url: String(m.url || "").slice(0, 2000),
        ts: Number(m.ts) || Date.now(),
        datos: m.datos,
      }).catch(function () {});
    } catch (err) {}
  });
})();
