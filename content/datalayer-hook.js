// Analytics Copilot: Debug, dataLayer en vivo (world MAIN, document_start)
// Mientras se graba, apunta cada dataLayer.push de la página y lo pasa por
// postMessage al relay (world aislado), que lo manda al service worker. Así los
// pushes sobreviven a la navegación, también entre dominios.
//
// No se fía solo de envolver push: GTM lo sustituye por el suyo y algunas webs
// reasignan window.dataLayer. Por eso lleva la cuenta de cuántos elementos ha
// leído y revisa el array tras cada push y cada medio segundo.

(function () {
  if (window.__AC_DL_HOOK) return;
  window.__AC_DL_HOOK = true;

  var MARCA = "__acDataLayer";
  var PAGINA = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  var MAX_TXT = 20000;
  var leidos = 0;
  var actual = null;

  // Copia apta para JSON: sin funciones, nodos del DOM ni referencias circulares
  function limpiar(v, prof, vistos) {
    if (v === null || v === undefined) return v === null ? null : "[undefined]";
    var tipo = typeof v;
    if (tipo === "string" || tipo === "number" || tipo === "boolean") return v;
    if (tipo === "function") return "[función]";
    if (tipo !== "object") return String(v);
    try {
      if (typeof Node !== "undefined" && v instanceof Node) {
        if (v.nodeType !== 1) return "[" + v.nodeName + "]";
        return "<" + v.tagName.toLowerCase() + (v.id ? "#" + v.id : "") +
          (typeof v.className === "string" && v.className.trim() ? "." + v.className.trim().split(/\s+/).slice(0, 2).join(".") : "") + ">";
      }
      if (v === window) return "[window]";
      if (v instanceof Date) return v.toISOString();
    } catch (e) {}
    if (prof > 8) return "[…]";
    if (vistos.indexOf(v) !== -1) return "[circular]";
    vistos.push(v);
    var out;
    if (Array.isArray(v) || Object.prototype.toString.call(v) === "[object Arguments]") {
      out = [];
      for (var i = 0; i < v.length && i < 200; i++) out.push(limpiar(v[i], prof + 1, vistos));
    } else {
      out = {};
      var ks = Object.keys(v);
      for (var j = 0; j < ks.length && j < 200; j++) {
        try { out[ks[j]] = limpiar(v[ks[j]], prof + 1, vistos); } catch (e) { out[ks[j]] = "[ilegible]"; }
      }
    }
    vistos.pop();
    return out;
  }

  function enviar(item) {
    var datos = limpiar(item, 0, []);
    var txt;
    try { txt = JSON.stringify(datos); } catch (e) { return; }
    if (txt && txt.length > MAX_TXT) datos = { "[recortado]": txt.slice(0, MAX_TXT) };
    try {
      window.postMessage({ [MARCA]: true, pagina: PAGINA, url: location.href, ts: Date.now(), datos: datos }, "*");
    } catch (e) {}
  }

  function revisar(nuevo) {
    var dl = arguments.length ? nuevo : window.dataLayer;
    if (dl !== actual) {
      // Antes de cambiar de array, lo que quedaba por leer del anterior
      if (Array.isArray(actual)) while (leidos < actual.length) enviar(actual[leidos++]);
      actual = Array.isArray(dl) ? dl : null;
      leidos = 0;
      if (actual) envolver(actual);
    }
    if (actual) while (leidos < actual.length) enviar(actual[leidos++]);
  }

  // window.dataLayer pasa a ser una propiedad con setter: así se ve el array en
  // cuanto la web lo crea o lo sustituye, sin esperar a la siguiente revisión
  function vigilarAsignacion() {
    try {
      var desc = Object.getOwnPropertyDescriptor(window, "dataLayer");
      if (desc && (!desc.configurable || desc.get || desc.set)) return;
      var valor = desc ? desc.value : undefined;
      Object.defineProperty(window, "dataLayer", {
        configurable: true,
        enumerable: true,
        get: function () { return valor; },
        set: function (v) { valor = v; try { revisar(v); } catch (e) {} },
      });
    } catch (e) {}
  }

  function envolver(dl) {
    try {
      var orig = dl.push;
      if (orig && orig.__acDL) return;
      var nuevo = function () {
        var r = orig.apply(this, arguments);
        try { revisar(); } catch (e) {}
        return r;
      };
      nuevo.__acDL = true;
      dl.push = nuevo;
    } catch (e) {}
  }

  vigilarAsignacion();
  revisar();
  setInterval(function () { revisar(); }, 500);
})();
