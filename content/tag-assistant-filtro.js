// Analytics Copilot: buscadores en Tag Assistant (tagassistant.google.com)
//
// 1. Eventos. Una caja encima de la lista de mensajes de la izquierda deja a la
//    vista solo los eventos cuyo nombre contiene lo escrito.
// 2. Etiquetas. Una caja encima de la pestaña Etiquetas de cada evento deja solo las
//    etiquetas que coinciden, cada una en su apartado (activadas, bloqueadas por
//    consentimiento, no activadas). Así se ve de un vistazo si una etiqueta se
//    disparó, y la búsqueda se mantiene al ir cambiando de evento.
//
// En los dos, varios nombres separados por comas valen como "o" (page_view, purchase).
//
// Se engancha a las clases que Google usa para su propio estilo (message-list__row,
// tags-tab__tag, gtm-debug-card__title...). Si un día cambian, no encuentra la lista
// y no toca nada: Tag Assistant sigue funcionando igual, solo sin las cajas.

(function () {
  if (window.__AC_TA_FILTRO) return;
  window.__AC_TA_FILTRO = true;
  // La marca va también en el DOM: cada copia de la extensión (la de la Store y una
  // descomprimida, por ejemplo) corre en su propio mundo aislado y no ve la variable
  // de la otra, así que sin esto salían dos cajas
  var raiz = document.documentElement;
  if (raiz.hasAttribute("data-ac-ta-filtro")) return;
  raiz.setAttribute("data-ac-ta-filtro", "");

  var OCULTO = "ac-ta-oculto";
  var es = /^es\b/i.test(document.documentElement.lang || navigator.language || "");
  var DE = es ? " de " : " of ";

  var estilo = document.createElement("style");
  estilo.textContent =
    "." + OCULTO + "{display:none!important}" +
    ".ac-ta-caja{position:sticky;top:0;z-index:2;padding:8px 12px 8px 16px;background:#fff}" +
    ".ac-ta-caja--etiquetas{position:relative;padding:0 0 14px;background:transparent;max-width:420px}" +
    ".ac-ta-caja input{box-sizing:border-box;width:100%;height:32px;padding:0 64px 0 10px;border:1px solid #dadce0;border-radius:6px;" +
    "font:13px/1 Roboto,Arial,sans-serif;color:#202124;background:#fff;outline:none}" +
    ".ac-ta-caja input:focus{border-color:#1a73e8;box-shadow:0 0 0 1px #1a73e8}" +
    ".ac-ta-caja input::-webkit-search-cancel-button{display:none}" +
    ".ac-ta-cuenta{position:absolute;right:22px;top:8px;height:32px;font:12px/32px Roboto,Arial,sans-serif;color:#5f6368;pointer-events:none}" +
    ".ac-ta-caja--etiquetas .ac-ta-cuenta{right:10px;top:0}" +
    ".ac-ta-nada{font:13px Roboto,Arial,sans-serif;color:#5f6368;padding:4px 0 8px}";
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
  function texto(el) { return el ? (el.getAttribute("title") || el.textContent || "").replace(/\s+/g, " ").trim() : ""; }

  // Una caja de búsqueda que recuerda lo escrito en esta pestaña
  function buscador(clave, ph, ayuda, clase) {
    var b = { valor: "", caja: document.createElement("div"), input: document.createElement("input"), cuenta: document.createElement("span") };
    try { b.valor = sessionStorage.getItem(clave) || ""; } catch (e) {}
    b.caja.className = "ac-ta-caja" + (clase ? " " + clase : "");
    b.input.type = "search";
    b.input.spellcheck = false;
    b.input.placeholder = ph;
    b.input.setAttribute("aria-label", ph);
    b.input.title = ayuda;
    b.input.value = b.valor;
    b.cuenta.className = "ac-ta-cuenta";
    b.input.addEventListener("input", function () {
      b.valor = b.input.value;
      try { sessionStorage.setItem(clave, b.valor); } catch (e) {}
      aplicar();
    });
    b.input.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && b.input.value) { e.stopPropagation(); b.input.value = ""; b.input.dispatchEvent(new Event("input")); }
    });
    b.caja.appendChild(b.input);
    b.caja.appendChild(b.cuenta);
    return b;
  }

  var eventos = buscador("ac-ta-filtro",
    es ? "Buscar eventos" : "Search events",
    es ? "Varios nombres separados por comas, por ejemplo page_view, purchase. Esc borra la búsqueda." : "Several names separated by commas, for example page_view, purchase. Esc clears the search.");
  var etiquetas = buscador("ac-ta-etiquetas",
    es ? "Buscar etiquetas" : "Search tags",
    es ? "Nombre o tipo de etiqueta. Varios separados por comas. La búsqueda se mantiene al cambiar de evento. Esc la borra." : "Tag name or type. Several separated by commas. The search stays when you switch events. Esc clears it.",
    "ac-ta-caja--etiquetas");

  // La franja de la caja toma el fondo de la columna para no dejar una banda blanca
  function fondoDe(el) {
    for (var x = el; x && x !== document.documentElement; x = x.parentElement) {
      var bg = getComputedStyle(x).backgroundColor;
      if (bg && bg !== "transparent" && !/rgba\(.*,\s*0\)$/.test(bg)) return bg;
    }
    return "#fff";
  }

  function aplicarEventos() {
    var lista = document.querySelector(".message-list");
    var panel = lista && lista.querySelector(".message-list__scrollpane");
    if (!panel) return;
    // Dentro del panel que hace scroll y pegada arriba: fuera de él la tapa la lista,
    // que va posicionada
    if (eventos.caja.parentNode !== panel || panel.firstElementChild !== eventos.caja) {
      panel.insertBefore(eventos.caja, panel.firstChild);
      eventos.caja.style.background = fondoDe(panel);
    }
    var ts = terminos(eventos.valor);
    var total = 0, visibles = 0;
    var grupos = panel.querySelectorAll(".message-list__group");
    for (var g = 0; g < grupos.length; g++) {
      var filas = grupos[g].querySelectorAll(".message-list__row--indented");
      var enGrupo = 0;
      for (var f = 0; f < filas.length; f++) {
        var si = coincide(texto(filas[f].querySelector(".message-list__title [title]") || filas[f].querySelector(".message-list__title")), ts);
        filas[f].classList.toggle(OCULTO, !si);
        total++;
        if (si) { visibles++; enGrupo++; }
      }
      // Con búsqueda, las páginas sin ningún evento que coincida se esconden enteras
      grupos[g].classList.toggle(OCULTO, ts.length > 0 && filas.length > 0 && enGrupo === 0);
    }
    eventos.cuenta.textContent = ts.length ? visibles + DE + total : "";
  }

  function aplicarEtiquetas() {
    var tab = document.querySelector("tags-tab");
    if (!tab) return;
    if (etiquetas.caja.parentNode !== tab || tab.firstElementChild !== etiquetas.caja) tab.insertBefore(etiquetas.caja, tab.firstChild);
    var ts = terminos(etiquetas.valor);
    var tarjetas = tab.querySelectorAll(".tags-tab__tag");
    var visibles = 0;
    for (var i = 0; i < tarjetas.length; i++) {
      // Nombre y tipo: así "google ads" encuentra todas las etiquetas de ese tipo
      var nombre = texto(tarjetas[i].querySelector(".gtm-debug-card__title")) + " " + texto(tarjetas[i].querySelector(".gtm-debug-card__subtitle"));
      var si = coincide(nombre, ts);
      tarjetas[i].classList.toggle(OCULTO, !si);
      if (si) visibles++;
    }
    // Las no activadas pueden estar plegadas: con búsqueda se despliegan una vez para
    // que la respuesta "no se activó" también se vea
    if (ts.length) {
      var btns = tab.querySelectorAll(".tags-not-fired-toggle-btn");
      for (var k = 0; k < btns.length; k++) {
        var sec = btns[k].closest(".tags-tab__blocked-tags");
        if (sec && !sec.querySelector(".tags-tab__tag") && !btns[k].dataset.acAbierto) {
          btns[k].dataset.acAbierto = "1";
          btns[k].click();
        }
      }
    }
    // Un apartado con etiquetas pero ninguna que coincida lo dice, para que no parezca
    // que se ha quedado sin cargar
    var secs = tab.querySelectorAll(".tags-tab__fired-tags, .tags-tab__blocked-tags, .tags-tab__settings-tags");
    for (var s = 0; s < secs.length; s++) {
      var nota = secs[s].querySelector(":scope > .ac-ta-nada");
      var hay = secs[s].querySelector(".tags-tab__tag");
      var ningunaVisible = hay && !secs[s].querySelector(".tags-tab__tag:not(." + OCULTO + ")");
      if (ts.length && ningunaVisible) {
        if (!nota) {
          nota = document.createElement("div");
          nota.className = "ac-ta-nada";
          nota.textContent = es ? "Ninguna coincide con la búsqueda" : "None match the search";
          var cab = secs[s].querySelector(".gtm-debug-pane-header");
          secs[s].insertBefore(nota, cab ? cab.nextSibling : secs[s].firstChild);
        }
      } else if (nota) {
        nota.remove();
      }
    }
    etiquetas.cuenta.textContent = ts.length ? visibles + DE + tarjetas.length : "";
  }

  function aplicar() {
    try { aplicarEventos(); } catch (e) {}
    try { aplicarEtiquetas(); } catch (e) {}
  }

  // Angular repinta con cada mensaje nuevo y al elegir otro evento: se vuelve a
  // aplicar tras cada cambio
  var pendiente = false;
  function programar() {
    if (pendiente) return;
    pendiente = true;
    // setTimeout y no requestAnimationFrame: en una pestaña de fondo rAF no corre
    setTimeout(function () { pendiente = false; aplicar(); }, 60);
  }
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (eventos.caja.contains(t) || etiquetas.caja.contains(t)) continue;
      // Las notas "Ninguna coincide" son nuestras: añadirlas o quitarlas no repinta
      var n = muts[i].addedNodes[0] || muts[i].removedNodes[0];
      if (n && n.className === "ac-ta-nada" && muts[i].addedNodes.length + muts[i].removedNodes.length === 1) continue;
      programar();
      return;
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  programar();
})();
