// Analytics Copilot: buscador de eventos en Tag Assistant (tagassistant.google.com)
// Pone una caja encima de la lista de mensajes de la izquierda y deja a la vista
// solo los eventos cuyo nombre contiene lo escrito. Varios nombres separados por
// comas valen como "o" (page_view, purchase).
//
// Se engancha a las clases BEM de la lista (message-list__row, __title, __group),
// que Google usa para su propio estilo. Si un día cambian, no encuentra la lista y
// no toca nada: Tag Assistant sigue funcionando igual, solo sin la caja.

(function () {
  if (window.__AC_TA_FILTRO) return;
  window.__AC_TA_FILTRO = true;

  var CLAVE = "ac-ta-filtro";
  var OCULTO = "ac-ta-oculto";
  var filtro = "";
  try { filtro = sessionStorage.getItem(CLAVE) || ""; } catch (e) {}

  var es = /^es\b/i.test(document.documentElement.lang || navigator.language || "");
  var TXT = es
    ? { ph: "Buscar eventos", ayuda: "Varios nombres separados por comas, por ejemplo page_view, purchase. Esc borra la búsqueda.", de: " de " }
    : { ph: "Search events", ayuda: "Several names separated by commas, for example page_view, purchase. Esc clears the search.", de: " of " };

  var estilo = document.createElement("style");
  estilo.textContent =
    "." + OCULTO + "{display:none!important}" +
    ".ac-ta-caja{position:sticky;top:0;z-index:2;padding:8px 12px 8px 16px;background:#fff}" +
    ".ac-ta-caja input{box-sizing:border-box;width:100%;height:32px;padding:0 54px 0 10px;border:1px solid #dadce0;border-radius:6px;" +
    "font:13px/1 Roboto,Arial,sans-serif;color:#202124;background:#fff;outline:none}" +
    ".ac-ta-caja input:focus{border-color:#1a73e8;box-shadow:0 0 0 1px #1a73e8}" +
    ".ac-ta-caja input::-webkit-search-cancel-button{display:none}" +
    ".ac-ta-cuenta{position:absolute;right:22px;top:8px;height:32px;font:12px/32px Roboto,Arial,sans-serif;color:#5f6368;pointer-events:none}";
  (document.head || document.documentElement).appendChild(estilo);

  // Varios términos separados por comas; vacío deja pasar todo
  function terminos(txt) {
    return String(txt || "").toLowerCase().split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function coincide(nombre, ts) {
    if (!ts.length) return true;
    var n = String(nombre || "").toLowerCase();
    for (var i = 0; i < ts.length; i++) if (n.indexOf(ts[i]) !== -1) return true;
    return false;
  }

  function nombreDe(fila) {
    var t = fila.querySelector(".message-list__title [title]") || fila.querySelector(".message-list__title");
    return t ? (t.getAttribute("title") || t.textContent || "").trim() : "";
  }

  var caja = null, input = null, cuenta = null;
  function crearCaja() {
    caja = document.createElement("div");
    caja.className = "ac-ta-caja";
    input = document.createElement("input");
    input.type = "search";
    input.spellcheck = false;
    input.placeholder = TXT.ph;
    input.setAttribute("aria-label", TXT.ph);
    input.title = TXT.ayuda;
    input.value = filtro;
    cuenta = document.createElement("span");
    cuenta.className = "ac-ta-cuenta";
    input.addEventListener("input", function () {
      filtro = input.value;
      try { sessionStorage.setItem(CLAVE, filtro); } catch (e) {}
      aplicar();
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && input.value) { e.stopPropagation(); input.value = ""; input.dispatchEvent(new Event("input")); }
    });
    caja.appendChild(input);
    caja.appendChild(cuenta);
  }

  // La franja de la caja toma el fondo de la columna para no dejar una banda blanca
  function fondoDe(el) {
    for (var x = el; x && x !== document.documentElement; x = x.parentElement) {
      var bg = getComputedStyle(x).backgroundColor;
      if (bg && bg !== "transparent" && !/rgba\(.*,\s*0\)$/.test(bg)) return bg;
    }
    return "#fff";
  }

  function aplicar() {
    var lista = document.querySelector(".message-list");
    var panel = lista && lista.querySelector(".message-list__scrollpane");
    if (!panel) return;
    if (!caja) crearCaja();
    // Dentro del panel que hace scroll y pegada arriba: fuera de él la tapa la lista,
    // que va posicionada
    if (caja.parentNode !== panel || panel.firstElementChild !== caja) {
      panel.insertBefore(caja, panel.firstChild);
      caja.style.background = fondoDe(panel);
    }

    var ts = terminos(filtro);
    var total = 0, visibles = 0;
    var grupos = panel.querySelectorAll(".message-list__group");
    for (var g = 0; g < grupos.length; g++) {
      var filas = grupos[g].querySelectorAll(".message-list__row--indented");
      var enGrupo = 0;
      for (var f = 0; f < filas.length; f++) {
        var si = coincide(nombreDe(filas[f]), ts);
        filas[f].classList.toggle(OCULTO, !si);
        total++;
        if (si) { visibles++; enGrupo++; }
      }
      // Con búsqueda, las páginas sin ningún evento que coincida se esconden enteras
      grupos[g].classList.toggle(OCULTO, ts.length > 0 && filas.length > 0 && enGrupo === 0);
    }
    cuenta.textContent = ts.length ? visibles + TXT.de + total : "";
  }

  // Angular repinta la lista con cada mensaje nuevo: se vuelve a aplicar tras cada cambio
  var pendiente = false;
  function programar() {
    if (pendiente) return;
    pendiente = true;
    // setTimeout y no requestAnimationFrame: en una pestaña de fondo rAF no corre
    setTimeout(function () { pendiente = false; try { aplicar(); } catch (e) {} }, 60);
  }
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (caja && caja.contains(t)) continue;
      programar();
      return;
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  programar();
})();
