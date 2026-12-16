// Analytics Copilot: editar variables desde donde se usan (tagmanager.google.com)
//
// Debajo de cada campo de GTM que lleva {{Una variable}} pone un enlace con lápiz
// que abre esa variable en una pestaña nueva, lista para editar. Sirve en etiquetas,
// activadores y variables, tanto en vista como en edición. En una pestaña nueva y no
// en la misma para no perder lo que se esté editando.
//
// GTM solo enseña el nombre de la variable. Su ID sale de la misma API que usa la web
// de GTM para listar las variables del espacio de trabajo (/api/accounts/.../variables),
// con la sesión del usuario y sin enviar nada fuera de tagmanager.google.com.
// Las variables integradas (Page URL, Click ID...) no se editan y no llevan lápiz.

(function () {
  if (window.__AC_GTM_VARS) return;
  window.__AC_GTM_VARS = true;
  var raiz = document.documentElement;
  if (raiz.hasAttribute("data-ac-gtm-vars")) return;
  raiz.setAttribute("data-ac-gtm-vars", "");

  var es = /^es\b/i.test(document.documentElement.lang || navigator.language || "");
  var TXT = es
    ? { editar: "Editar", titulo: "Abrir la variable en una pestaña nueva", falta: "no existe en este espacio de trabajo" }
    : { editar: "Edit", titulo: "Open the variable in a new tab", falta: "does not exist in this workspace" };
  // Las integradas tienen IDs altos y fijos (2147481607...): no se pueden editar
  var ID_INTEGRADA = 2147000000;
  var CAPA = "ac-gtm-vars";

  var estilo = document.createElement("style");
  estilo.textContent =
    "." + CAPA + "{display:flex;flex-wrap:wrap;flex:1 0 100%;gap:4px 14px;margin:6px 0 2px;font:13px Roboto,Arial,sans-serif}" +
    "." + CAPA + " button{all:unset;cursor:pointer;color:#1a73e8;display:inline-flex;align-items:center;gap:5px}" +
    "." + CAPA + " button:hover{text-decoration:underline}" +
    "." + CAPA + " button:focus-visible{outline:2px solid #1a73e8;outline-offset:2px;border-radius:2px}" +
    "." + CAPA + " svg{width:14px;height:14px;flex:none}" +
    "." + CAPA + " .ac-gtm-falta{color:#c5221f}";
  (document.head || document.documentElement).appendChild(estilo);

  var LAPIZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';

  function espacio() {
    var m = /accounts\/(\d+)\/containers\/(\d+)\/workspaces\/(\d+)/.exec(location.hash || "");
    return m ? { a: m[1], c: m[2], w: m[3], clave: m[1] + "/" + m[2] + "/" + m[3] } : null;
  }

  // Nombre -> ID de las variables del espacio de trabajo, con caché corta
  var cache = {};
  function variables(esp, forzar) {
    var c = cache[esp.clave];
    if (c && !forzar && Date.now() - c.ts < 30000) return c.prom;
    var prom = fetch("/api/accounts/" + esp.a + "/containers/" + esp.c + "/workspaces/" + esp.w + "/variables", { credentials: "include" })
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (t) {
        var mapa = {};
        try {
          // La respuesta empieza con )]}', (protección de Google contra JSON hijacking)
          var j = JSON.parse(t.replace(/^\)\]\}',?\s*/, ""));
          var lista = (j && j["default"] && j["default"].variable) || [];
          lista.forEach(function (v) {
            var id = v && v.key && Number(v.key.macroId);
            var nombre = v && v.data && v.data.name;
            if (nombre && id) mapa[nombre] = id;
          });
        } catch (e) {}
        return mapa;
      })
      .catch(function () { return {}; });
    cache[esp.clave] = { ts: Date.now(), prom: prom };
    return prom;
  }

  function nombresEn(txt) {
    var out = [], re = /\{\{\s*([^{}]+?)\s*\}\}/g, m;
    while ((m = re.exec(String(txt || "")))) if (out.indexOf(m[1]) === -1) out.push(m[1]);
    return out;
  }

  function abrir(esp, id) {
    window.open("https://tagmanager.google.com/#/container/accounts/" + esp.a + "/containers/" + esp.c +
      "/workspaces/" + esp.w + "/variables/" + id, "_blank", "noopener");
  }

  // Cada campo de texto de GTM: en edición manda el input, en vista el texto
  function valorDe(envoltorio) {
    var inp = envoltorio.querySelector("input.ctui-text-input, textarea");
    if (inp && inp.offsetWidth > 0) return inp.value;
    var ro = envoltorio.querySelector(".show-read-only");
    return ro ? ro.textContent : (inp ? inp.value : "");
  }

  function pintar(envoltorio, esp, mapa) {
    var nombres = nombresEn(valorDe(envoltorio));
    var capa = envoltorio.querySelector(":scope > ." + CAPA);
    var firma = nombres.join("\u0001");
    if (!nombres.length) { if (capa) capa.remove(); return; }
    if (capa && capa.dataset.firma === firma && capa.dataset.esp === esp.clave) return;
    if (!capa) {
      capa = document.createElement("div");
      capa.className = CAPA;
      // El envoltorio de GTM es una fila flex: se deja partir para que el enlace
      // quede debajo del campo y no pegado a su derecha
      envoltorio.style.flexWrap = "wrap";
      envoltorio.appendChild(capa);
    }
    capa.dataset.firma = firma;
    capa.dataset.esp = esp.clave;
    capa.textContent = "";
    nombres.forEach(function (n) {
      var id = mapa[n];
      if (id && id >= ID_INTEGRADA) return;
      if (!id) {
        var f = document.createElement("span");
        f.className = "ac-gtm-falta";
        f.textContent = "{{" + n + "}} " + TXT.falta;
        capa.appendChild(f);
        return;
      }
      var b = document.createElement("button");
      b.type = "button";
      b.title = TXT.titulo;
      b.innerHTML = LAPIZ;
      b.appendChild(document.createTextNode(TXT.editar + " " + n));
      b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); abrir(esp, id); });
      capa.appendChild(b);
    });
    if (!capa.childNodes.length) capa.remove();
  }

  function aplicar() {
    var esp = espacio();
    if (!esp) return;
    var envs = document.querySelectorAll(".vt-text-input-wrapper");
    var conVars = [];
    for (var i = 0; i < envs.length; i++) if (/\{\{/.test(valorDe(envs[i]))) conVars.push(envs[i]);
    // Quitar capas que se han quedado sin variables (se borró el {{ }} del campo)
    var capas = document.querySelectorAll("." + CAPA);
    for (var k = 0; k < capas.length; k++) if (conVars.indexOf(capas[k].parentElement) === -1) capas[k].remove();
    if (!conVars.length) return;
    variables(esp).then(function (mapa) {
      // Si falta alguna, puede ser una variable recién creada: se pide la lista otra vez
      var falta = conVars.some(function (env) { return nombresEn(valorDe(env)).some(function (n) { return !mapa[n]; }); });
      var listo = falta && Date.now() - cache[esp.clave].ts > 3000 ? variables(esp, true) : Promise.resolve(mapa);
      return listo.then(function (m) { conVars.forEach(function (env) { pintar(env, esp, m); }); });
    });
  }

  var pendiente = false;
  function programar() {
    if (pendiente) return;
    pendiente = true;
    setTimeout(function () { pendiente = false; try { aplicar(); } catch (e) {} }, 150);
  }
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (t.closest && t.closest("." + CAPA)) continue;
      if (t.classList && t.classList.contains(CAPA)) continue;
      programar();
      return;
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  // Escribir en un campo no siempre cambia el DOM: también al teclear
  document.addEventListener("input", programar, true);
  window.addEventListener("hashchange", programar);
  programar();
})();
