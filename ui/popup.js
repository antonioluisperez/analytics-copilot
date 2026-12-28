// Panel lateral de Chrome: es este mismo popup, abierto con ?lateral (lo fija background.js).
// Se queda abierto a la derecha mientras se usa la web.
const IS_LATERAL = /[?&]lateral\b/.test(location.search);
if (IS_LATERAL) document.body.classList.add("lateral-mode");

// Idioma: se traduce el HTML estático antes de que el resto del código lo toque.
// El idioma se copia a chrome.storage para el widget flotante y el visor de capturas.
tDom(document.body);
try { chrome.storage.local.set({ lang: AC_LANG }); } catch (e) { /* nada */ }

// Ajustes (botón de engranaje de la cabecera)
(function initAjustes() {
  const btn = document.getElementById("ajustesBtn");
  const pop = document.getElementById("ajustesPop");
  if (!btn || !pop) return;
  const ops = Array.from(pop.querySelectorAll("[data-lang]"));
  ops.forEach((o) => o.setAttribute("aria-checked", String(o.dataset.lang === AC_LANG)));
  const cerrar = () => { pop.classList.add("hidden"); btn.setAttribute("aria-expanded", "false"); };
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const abrir = pop.classList.contains("hidden");
    pop.classList.toggle("hidden", !abrir);
    btn.setAttribute("aria-expanded", String(abrir));
  });
  ops.forEach((o) => o.addEventListener("click", () => {
    if (o.dataset.lang === AC_LANG) { cerrar(); return; }
    setLang(o.dataset.lang);
    location.reload();
  }));
  document.addEventListener("click", (e) => {
    if (!pop.classList.contains("hidden") && !pop.contains(e.target) && !btn.contains(e.target)) cerrar();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });

  // Color del icono: la muestra elegida cambia el icono de la barra y el de la cabecera
  const caja = document.getElementById("ajustesColores");
  const logos = document.querySelectorAll(".header-logo");
  const marcar = (id) => {
    caja.querySelectorAll("[data-color-icono]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.colorIcono === id)));
    logos.forEach((l) => { l.src = id === ICONO_OFICIAL ? "../icons/icon48.png" : iconoDataUrl(id); });
  };
  if (caja) {
    for (const c of ICONO_COLORES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ajustes-color";
      b.dataset.colorIcono = c.id;
      b.setAttribute("role", "radio");
      b.title = t(c.nombre);
      b.setAttribute("aria-label", t(c.nombre));
      b.innerHTML = iconoSvg(c.id);
      b.addEventListener("click", () => {
        marcar(c.id);
        chrome.storage.local.set({ iconColor: c.id });
        aplicarIcono(c.id).catch((e) => console.warn("[Copilot] Icono:", e && e.message));
      });
      caja.appendChild(b);
    }
    chrome.storage.local.get("iconColor").then((r) => marcar(iconoColor(r.iconColor).id)).catch(() => marcar(ICONO_OFICIAL));
  }

  // Qué abre el icono de la barra: esta ventana o el panel lateral (lo aplica background.js)
  const abrir = Array.from(pop.querySelectorAll("[data-abrir]"));
  const marcarAbrir = (v) => abrir.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.abrir === v)));
  chrome.storage.local.get("abrirEn").then((r) => marcarAbrir(r.abrirEn === "lateral" ? "lateral" : "popup")).catch(() => marcarAbrir("popup"));
  abrir.forEach((b) => b.addEventListener("click", () => {
    marcarAbrir(b.dataset.abrir);
    chrome.storage.local.set({ abrirEn: b.dataset.abrir }).catch(() => {});
    // Desde la ventana, elegir "a la derecha" la abre ya ahí
    if (b.dataset.abrir === "lateral" && !IS_LATERAL && !document.body.classList.contains("panel-mode")) abrirLateral();
  }));

  // Atajos en Tag Assistant (buscadores) y GTM (lápiz de variables), que registra
  // background.js. Activarlo pide permiso solo sobre esas dos webs, dentro del clic.
  const TA_ORIGENES = ["https://tagassistant.google.com/*", "https://tagmanager.google.com/*"];
  const taOps = Array.from(pop.querySelectorAll("[data-ta]"));
  const marcarTa = (v) => taOps.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.ta === v)));
  Promise.all([chrome.storage.local.get("taFiltro"), chrome.permissions.contains({ origins: TA_ORIGENES })])
    .then(([r, permiso]) => marcarTa(r.taFiltro !== false && permiso ? "si" : "no"))
    .catch(() => marcarTa("no"));
  taOps.forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.ta === "no") {
      marcarTa("no");
      chrome.storage.local.set({ taFiltro: false }).catch(() => {});
      return;
    }
    // La preferencia se guarda antes de pedir permiso: si el diálogo cierra la ventana,
    // background.js registra el buscador al concederse (permissions.onAdded)
    chrome.storage.local.set({ taFiltro: true }).catch(() => {});
    chrome.permissions.request({ origins: TA_ORIGENES }).then((ok) => {
      if (!ok) { marcarTa("no"); return; }
      marcarTa("si");
      showStatus(t("Listo. Recarga Tag Assistant y GTM para ver los atajos."), "success");
    }).catch(() => marcarTa("no"));
  }));

  // Sello del consentimiento en el icono de la barra (lo pinta background.js). Tiene
  // que ver todas las webs, así que activarlo pide el permiso general dentro del clic.
  const CI_ORIGENES = ["http://*/*", "https://*/*"];
  const ciOps = Array.from(pop.querySelectorAll("[data-ci]"));
  const marcarCi = (v) => ciOps.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.ci === v)));
  Promise.all([chrome.storage.local.get("consentIcono"), chrome.permissions.contains({ origins: CI_ORIGENES })])
    .then(([r, permiso]) => marcarCi(r.consentIcono !== false && permiso ? "si" : "no"))
    .catch(() => marcarCi("no"));
  ciOps.forEach((b) => b.addEventListener("click", () => {
    const si = b.dataset.ci === "si";
    marcarCi(b.dataset.ci);
    chrome.storage.local.set({ consentIcono: si }).catch(() => {});
    if (si) chrome.permissions.request({ origins: CI_ORIGENES }).then((ok) => marcarCi(ok ? "si" : "no")).catch(() => marcarCi("no"));
  }));
})();

// Abre el panel lateral en esta ventana y cierra el popup. Tiene que ir dentro del
// clic: Chrome solo deja abrirlo como respuesta a un gesto del usuario.
let ventanaActual = null;
try { chrome.windows.getCurrent().then((w) => { ventanaActual = w.id; }).catch(() => {}); } catch (e) {}
function abrirLateral() {
  if (!chrome.sidePanel || !chrome.sidePanel.open) {
    showStatus(t("Tu versión de Chrome no tiene panel lateral"), "error");
    return;
  }
  chrome.sidePanel.open({ windowId: ventanaActual != null ? ventanaActual : chrome.windows.WINDOW_ID_CURRENT })
    .then(() => window.close())
    .catch((e) => showStatus(t("No se pudo abrir el panel lateral: {msg}", { msg: e && e.message }), "error"));
}
const lateralBtn = document.getElementById("lateralBtn");
if (lateralBtn) lateralBtn.addEventListener("click", abrirLateral);

const status = document.getElementById("status");

// =============================================
// HOST PERMISSIONS — Solicitar permisos bajo demanda
// =============================================

const HOST_ORIGINS = ["http://*/*", "https://*/*"];

// Solo comprueba. Seguro de llamar en cualquier momento (incluido al abrir el popup).
async function hasHostPermissions() {
  try {
    return await chrome.permissions.contains({ origins: HOST_ORIGINS });
  } catch (e) { return false; }
}

// Comprueba y, si falta, PIDE el permiso.
// IMPORTANTE: chrome.permissions.request() solo puede llamarse desde un gesto del
// usuario (click). Si se llama al cargar el popup, Chrome cierra el popup al instante
// — por eso esta función nunca debe usarse en los hooks automáticos de navigateTo().
async function ensureHostPermissions() {
  try {
    const has = await chrome.permissions.contains({ origins: HOST_ORIGINS });
    if (has) return true;
    return await chrome.permissions.request({ origins: HOST_ORIGINS });
  } catch (e) { return false; }
}

// Pinta un aviso con botón para conceder permisos dentro de un contenedor.
// El click del botón sí es un gesto válido, así que ahí la petición funciona.
function renderPermissionPrompt(container, onGranted) {
  if (!container) return;
  container.innerHTML =
    '<div class="perm-prompt">' +
    '<p class="perm-prompt-text">' + t("Esta herramienta necesita acceso a la página para funcionar.") + '</p>' +
    '<button class="btn btn-primary perm-prompt-btn">' + t("Conceder permisos") + '</button>' +
    '</div>';
  const btn = container.querySelector(".perm-prompt-btn");
  if (btn) {
    btn.addEventListener("click", async () => {
      const granted = await ensureHostPermissions();
      if (granted) {
        onGranted();
      } else {
        container.innerHTML = '<div class="dl-empty">' + t("Permisos no concedidos") + '</div>';
      }
    });
  }
}


function showStatus(message, type) {
  status.textContent = message;
  status.className = `status ${type}`;
  status.classList.remove("hidden");
  setTimeout(() => status.classList.add("hidden"), 4000);
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

function ICON_SVG(name) {
  return '<svg class="icon icon-sm"><use href="#i-' + name + '"/></svg>';
}

// =============================================
// TABS
// =============================================

const IS_PANEL = document.body.classList.contains("panel-mode");

// ---- Home grid navigation ----
const TAB_MAP = { tags: "tabTags", timetravel: "tabTimeTravel", cache: "tabCache", consent: "tabConsent", crossdomain: "tabCrossDomain", lab: "tabLab", html: "tabHtml", console: "tabConsole", datalayer: "tabDataLayer" };
const homeGrid = document.getElementById("homeGrid");

function navigateTo(tabKey, opts) {
  // Eventos GA4 ahora es la pestaña "Lanzar un evento" de Debug
  if (tabKey === "events") { dbgSub = "lanzar"; tabKey = "datalayer"; }
  const target = TAB_MAP[tabKey];
  if (!target) return;
  const el = document.getElementById(target);
  if (!el) return;

  // Hide home, show tool
  homeGrid.classList.add("hidden");
  document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
  el.classList.remove("hidden");

  // Hook: load state for specific tabs.
  // Envuelto en try/catch: si un hook falla no debe dejar el popup a medias.
  const runHook = () => {
    try {
      if (tabKey === "timetravel") loadTimeTravelState();
      if (tabKey === "cache") updateCacheSiteBadge();
      if (tabKey === "consent") runConsentScan();
      if (tabKey === "crossdomain") caLoadState();
      if (tabKey === "lab") labLoadConfig();
      if (tabKey === "tags") runTagScan();
      if (tabKey === "console") consoleOnOpen();
      if (tabKey === "datalayer") dbgMostrar(dbgSub);
    } catch (e) {
      console.error("[Copilot] Error al abrir la herramienta:", tabKey, e);
    }
  };

  // Al restaurar la última herramienta nada más abrir el popup, dejamos que
  // pinte primero y lanzamos el scan después: la apertura nunca depende de él.
  if (opts && opts.defer) {
    requestAnimationFrame(() => setTimeout(runHook, 0));
  } else {
    runHook();
  }

  // Persist last open tab so it restores on popup reopen
  chrome.storage.local.set({ lastOpenTab: tabKey });
}

function navigateHome() {
  document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
  homeGrid.classList.remove("hidden");
  chrome.storage.local.set({ lastOpenTab: null });
}

// Home cards
document.querySelectorAll(".home-card").forEach((card) => {
  card.addEventListener("click", () => navigateTo(card.dataset.tab));
});

// Back buttons (injected at top of each tab-content)
document.querySelectorAll(".tab-content").forEach((tab) => {
  const backBar = document.createElement("div");
  backBar.className = "tool-back-bar";
  const backBtn = document.createElement("button");
  backBtn.className = "tool-back-btn";
  backBtn.innerHTML = "← " + t("Inicio");
  backBtn.addEventListener("click", navigateHome);
  backBar.appendChild(backBtn);
  // Nombre de la herramienta, el mismo de su tarjeta en Inicio
  const key = Object.keys(TAB_MAP).find((k) => TAB_MAP[k] === tab.id);
  const label = key && document.querySelector('.home-card[data-tab="' + key + '"] .home-label');
  if (label) {
    const title = document.createElement("span");
    title.className = "tool-back-title";
    title.textContent = label.textContent;
    backBar.appendChild(title);
  }
  tab.insertBefore(backBar, tab.firstChild);
});

// =============================================
// RESTORE LAST TAB + TIME TRAVEL HOME WARNING
// =============================================

// En el panel lateral la vista se queda abierta mientras cambias de pestaña o de
// página: la herramienta abierta se vuelve a cargar con la pestaña nueva.
function seguirPestanaActiva() {
  let miVentana = ventanaActual;
  chrome.windows.getCurrent().then((w) => { miVentana = w.id; }).catch(() => {});
  const recargar = (soloEscaneos) => {
    const visible = document.querySelector(".tab-content:not(.hidden)");
    const key = visible && Object.keys(TAB_MAP).find((k) => TAB_MAP[k] === visible.id);
    if (!key) return;
    // Al cargar otra página en la misma pestaña solo se repiten los escaneos de la página
    if (soloEscaneos && ["tags", "consent", "cache"].indexOf(key) === -1) return;
    navigateTo(key);
  };
  chrome.tabs.onActivated.addListener((info) => {
    if (miVentana == null || info.windowId === miVentana) recargar(false);
  });
  chrome.tabs.onUpdated.addListener((tabId, cambio, tab) => {
    if (cambio.status === "complete" && tab.active && (miVentana == null || tab.windowId === miVentana)) recargar(true);
  });
}

(async function initHomeState() {
  try {
    const data = await chrome.storage.local.get(["lastOpenTab", "timeTravelEnabled", "timeTravelTarget"]);

    // Restore last open tab. `defer: true` → se pinta la herramienta al momento
    // y su scan se lanza tras el primer render, para que abrir el popup nunca
    // dependa de él.
    if (data.lastOpenTab === "events") data.lastOpenTab = "datalayer";
    if (data.lastOpenTab && TAB_MAP[data.lastOpenTab]) {
      navigateTo(data.lastOpenTab, { defer: true });
    }
    if (IS_LATERAL) seguirPestanaActiva();

    // Show Time Travel warning on home screen if active
    if (data.timeTravelEnabled && data.timeTravelTarget) {
      insertTtWarning(new Date(data.timeTravelTarget));
    }

    // Show Lab warning on home screen if anything is active
    updateLabHomeBanner();
  } catch (e) {}
})();

// Listen for Time Travel state changes to update the home warning
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.timeTravelEnabled) {
    const existing = document.getElementById("homeTtWarning");
    if (changes.timeTravelEnabled.newValue === false && existing) {
      existing.remove();
    }
    if (changes.timeTravelEnabled.newValue === true && !existing) {
      // Read the target timestamp (might be in same batch or already stored)
      const targetTs = changes.timeTravelTarget?.newValue;
      if (targetTs) {
        insertTtWarning(new Date(targetTs));
      } else {
        // Target was set in a previous call, read from storage
        chrome.storage.local.get(["timeTravelTarget"], (data) => {
          if (data.timeTravelTarget && !document.getElementById("homeTtWarning")) {
            insertTtWarning(new Date(data.timeTravelTarget));
          }
        });
      }
    }
  }
  // Lab config changes
  if (changes.labConfig) {
    updateLabHomeBanner();
  }
});

// ---- Lab home banner ----
async function updateLabHomeBanner() {
  // Remove existing banner if any
  const existing = document.getElementById("homeLabWarning");
  if (existing) existing.remove();

  try {
    const { labConfig } = await chrome.storage.local.get("labConfig");
    if (!labConfig) return;

    // Collect active items
    const activeItems = [];

    // Check blocks
    const activeBlocks = (labConfig.blocks || []).filter(b => b.enabled);
    if (activeBlocks.length > 0) {
      activeItems.push(activeBlocks.length > 1 ? t("Bloqueando {n} requests", { n: activeBlocks.length }) : t("Bloqueando 1 request"));
    }

    // Check GTM injection
    if (labConfig.gtm?.enabled && labConfig.gtm?.containerId) {
      activeItems.push(`GTM: ${labConfig.gtm.containerId}`);
    }

    // Check dataLayer push
    if (labConfig.dataLayer?.enabled && labConfig.dataLayer?.code) {
      activeItems.push(t("Push al dataLayer"));
    }

    // Check script injection
    if (labConfig.script?.enabled && labConfig.script?.code) {
      activeItems.push(t("Script inyectado"));
    }

    if (activeItems.length === 0) return;
    activeItems.push(labConfig.domain ? t("en {dominio}", { dominio: labConfig.domain }) : t("en todas las webs"));

    // Create banner
    const banner = document.createElement("div");
    banner.className = "home-lab-warning";
    banner.id = "homeLabWarning";
    banner.innerHTML = `
      <span class="home-lab-warning-icon"><svg><use href="#i-flask"/></svg></span>
      <div class="home-lab-warning-body">
        <span class="home-lab-warning-title">${t("Lab activo")}</span>
        <span class="home-lab-warning-items">${activeItems.join(" · ")}</span>
      </div>
    `;
    banner.addEventListener("click", () => navigateTo("lab"));
    homeGrid.appendChild(banner);
  } catch (e) {}
}

function insertTtWarning(target) {
  const ttWarning = document.createElement("div");
  ttWarning.className = "home-tt-warning";
  ttWarning.id = "homeTtWarning";
  ttWarning.innerHTML = `
    <span class="home-tt-warning-icon"><svg><use href="#i-clock"/></svg></span>
    <span class="home-tt-warning-text">${t("Time Travel activo")}: <strong>${target.toLocaleDateString(AC_LOCALE, { day: "numeric", month: "short", year: "numeric" })} ${target.toLocaleTimeString(AC_LOCALE, { hour: "2-digit", minute: "2-digit", hour12: false })}</strong></span>
  `;
  ttWarning.addEventListener("click", () => navigateTo("timetravel"));
  homeGrid.appendChild(ttWarning);
}

// =============================================
// TAG SCANNER
// =============================================

const tagsScanBtn = document.getElementById("tagsScanBtn");
const tagsResults = document.getElementById("tagsResults");
const tagsUrl = document.getElementById("tagsUrl");
let tagBlockHandlerOn = false;

// Tag definitions: how to detect each tool
const TAG_DEFINITIONS = [
  // --- Google ---
  {
    name: "Google Tag Manager",
    category: "google",
    icon: `<img class="tags-brand-icon" src="../icons/tool-gtm.png" alt="GTM">`,
    detect: (ctx) => {
      const ids = new Set();
      // Script tags
      ctx.scripts.forEach((s) => {
        const m = s.match(/googletagmanager\.com\/gtm\.js\?.*id=(GTM-[A-Z0-9]+)/);
        if (m) ids.add(m[1]);
      });
      // Noscript iframes
      ctx.iframes.forEach((s) => {
        const m = s.match(/googletagmanager\.com\/ns\.html\?.*id=(GTM-[A-Z0-9]+)/);
        if (m) ids.add(m[1]);
      });
      // Inline scripts
      ctx.inline.forEach((s) => {
        // El lookbehind evita falsos positivos tipo "XGTM-1234" o "IMG-12345"
        const ms = s.match(/(?<![A-Za-z0-9_-])GTM-[A-Z0-9]{4,}/g);
        if (ms) ms.forEach((id) => ids.add(id));
      });
      // google_tag_manager global
      ctx.gtmKeys.forEach((k) => { if (k.startsWith("GTM-")) ids.add(k); });
      return [...ids];
    },
  },
  {
    name: "Google Analytics 4",
    category: "google",
    icon: `<img class="tags-brand-icon" src="../icons/tool-ga4.png" alt="GA4">`,
    detect: (ctx) => {
      const ids = new Set();
      // Script tags
      ctx.scripts.forEach((s) => {
        const m = s.match(/gtag\/js\?id=(G-[A-Z0-9]+)/);
        if (m) ids.add(m[1]);
      });
      // Inline scripts
      ctx.inline.forEach((s) => {
        const ms = s.match(/(?<![A-Za-z0-9_-])(G-[A-Z0-9]{5,})/g);
        if (ms) ms.forEach((id) => ids.add(id));
      });
      // dataLayer config calls
      ctx.dataLayerConfigs.forEach((id) => {
        if (id.startsWith("G-") || id.startsWith("GT-")) ids.add(id);
      });
      // google_tag_manager keys (GTM loads GA4 here)
      ctx.gtmKeys.forEach((k) => {
        if (k.startsWith("G-") || k.startsWith("GT-")) ids.add(k);
      });
      // google_tag_data internal registry
      ctx.gtagDataIds.forEach((k) => {
        if (k.startsWith("G-") || k.startsWith("GT-")) ids.add(k);
      });
      return [...ids];
    },
  },
  {
    name: "Google Ads",
    category: "google",
    icon: `<img class="tags-brand-icon" src="../icons/tool-google-ads.png" alt="Google Ads">`,
    detect: (ctx) => {
      const ids = new Set();
      // Script tags
      ctx.scripts.forEach((s) => {
        const m = s.match(/gtag\/js\?id=(AW-[0-9]+)/);
        if (m) ids.add(m[1]);
      });
      // Inline scripts
      ctx.inline.forEach((s) => {
        const ms = s.match(/(?<![A-Za-z0-9_-])AW-[0-9]{5,}/g);
        if (ms) ms.forEach((id) => ids.add(id));
      });
      // dataLayer config
      ctx.dataLayerConfigs.forEach((id) => {
        if (id.startsWith("AW-")) ids.add(id);
      });
      // google_tag_manager keys (GTM loads Ads here)
      ctx.gtmKeys.forEach((k) => {
        if (k.startsWith("AW-")) ids.add(k);
      });
      // google_tag_data internal registry
      ctx.gtagDataIds.forEach((k) => {
        if (k.startsWith("AW-")) ids.add(k);
      });
      return [...ids];
    },
  },
  {
    name: "Universal Analytics (Legacy)",
    category: "google",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#F9AB00"/><rect x="5" y="13" width="3.5" height="6" rx="1" fill="#fff"/><rect x="10.25" y="9" width="3.5" height="10" rx="1" fill="#fff"/><rect x="15.5" y="5" width="3.5" height="14" rx="1" fill="#fff"/></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      // Only count real UA-XXXXX-X IDs from inline scripts
      ctx.inline.forEach((s) => {
        const ms = s.match(/(?<![A-Za-z0-9_-])UA-[0-9]+-[0-9]+/g);
        if (ms) ms.forEach((id) => ids.add(id));
      });
      // ga() global with actual tracker IDs
      if (ctx.globals.includes("ga") && ctx.gaIds) {
        ctx.gaIds.forEach((id) => ids.add(id));
      }
      // google_tag_data
      ctx.gtagDataIds.forEach((k) => {
        if (k.startsWith("UA-")) ids.add(k);
      });
      return [...ids];
    },
  },
  // --- Meta ---
  {
    name: "Meta Pixel",
    category: "meta",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><circle cx="12" cy="12" r="11" fill="#1877F2"/><path d="M15.5 12.5h-2v6h-3v-6H9v-2.5h1.5V8.5c0-1.5 1-2.5 2.5-2.5h2v2.5h-1.5c-.3 0-.5.2-.5.5v1h2l-.5 2.5z" fill="#fff"/></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      // Only collect numeric pixel IDs
      ctx.inline.forEach((s) => {
        const ms = s.match(/fbq\s*\(\s*['"]init['"]\s*,\s*['"](\d{10,})['"]/g);
        if (ms) {
          ms.forEach((m) => {
            const id = m.match(/['"](\d{10,})['"]/);
            if (id) ids.add(id[1]);
          });
        }
      });
      // Also check fbq._pixelById or fbq.instance.pixelsByID
      if (ctx.fbqPixelIds) {
        ctx.fbqPixelIds.forEach((id) => ids.add(id));
      }
      return [...ids];
    },
  },
  // --- Other common tools ---
  {
    name: "Hotjar",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FF3C00"/><path d="M14 6c0 2-4 3-4 6h4c0-3 4-4 4-6s-2-3-4-3-4 1-4 3" fill="#fff" opacity="0.9"/><circle cx="12" cy="17" r="2" fill="#fff"/></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/hotjar\.com.*?(\d{6,})/);
        if (m) ids.add(m[1]);
      });
      if (ctx.globals.includes("hj")) ids.add("hj()");
      return [...ids];
    },
  },
  {
    name: "Microsoft Clarity",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#0078D4"/><text x="12" y="16" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">C</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        if (s.includes("clarity.ms/tag/")) {
          const m = s.match(/clarity\.ms\/tag\/([a-z0-9]+)/i);
          if (m) ids.add(m[1]);
        }
      });
      return [...ids];
    },
  },
  {
    name: "TikTok Pixel",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#010101"/><text x="12" y="16" text-anchor="middle" fill="#fff" font-size="11" font-weight="bold">Tk</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      // Extract pixel ID from ttq.load('PIXEL_ID') in inline scripts
      ctx.inline.forEach((s) => {
        const m = s.match(/ttq\.load\s*\(\s*['"]([A-Z0-9]+)['"]/);
        if (m) ids.add(m[1]);
      });
      // Extract from ttq runtime object
      if (ctx.ttqPixelIds) {
        ctx.ttqPixelIds.forEach((id) => ids.add(id));
      }
      // If we detect TikTok script/global but couldn't extract ID, show as detected
      if (ids.size === 0) {
        const hasTikTokScript = ctx.scripts.some((s) => s.includes("analytics.tiktok.com"));
        const hasTtqGlobal = ctx.globals.includes("ttq");
        if (hasTikTokScript || hasTtqGlobal) ids.add(t("ID no detectado"));
      }
      return [...ids];
    },
  },
  {
    name: "Pinterest Tag",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#E60023"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="14" font-weight="bold">P</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        if (s.includes("pintrk") || s.includes("s.pinimg.com/ct/core.js")) ids.add("pintrk");
      });
      if (ctx.globals.includes("pintrk")) ids.add("pintrk");
      return [...ids];
    },
  },
  {
    name: "LinkedIn Insight",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#0A66C2"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">in</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        if (s.includes("snap.licdn.com/li.lms-analytics")) ids.add("lms-analytics");
      });
      if (ctx.globals.includes("_linkedin_data_partner_ids")) ids.add("linkedin");
      ctx.inline.forEach((s) => {
        const m = s.match(/_linkedin_partner_id\s*=\s*['"]?(\d+)/);
        if (m) ids.add(m[1]);
      });
      return [...ids];
    },
  },
  // --- Additional Ad pixels ---
  {
    name: "Microsoft Ads (Bing UET)",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#00A4EF"/><text x="12" y="16" text-anchor="middle" fill="#fff" font-size="10" font-weight="bold">MS</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/bat\.bing\.com\/bat\.js.*?ti=(\d+)/);
        if (m) ids.add(m[1]);
      });
      ctx.inline.forEach((s) => {
        const m = s.match(/uetq.*?['"]setAccount['"]\s*,\s*['"](\d+)['"]/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("uetq") || ctx.scripts.some(s => s.includes("bat.bing.com")))) {
        ids.add(t("UET activo"));
      }
      return [...ids];
    },
  },
  {
    name: "X / Twitter Pixel",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#000"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="14" font-weight="bold">𝕏</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/twq\s*\(\s*['"](?:init|config)['"]\s*,\s*['"]([a-z0-9]+)['"]/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("twq") || ctx.scripts.some(s => s.includes("static.ads-twitter.com")))) {
        ids.add(t("twq activo"));
      }
      return [...ids];
    },
  },
  {
    name: "Snap Pixel",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FFFC00"/><text x="12" y="17" text-anchor="middle" fill="#000" font-size="13" font-weight="bold">👻</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/snaptr\s*\(\s*['"]init['"]\s*,\s*['"]([a-f0-9-]+)['"]/i);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("snaptr") || ctx.scripts.some(s => s.includes("sc-static.net/scevent")))) {
        ids.add(t("snaptr activo"));
      }
      return [...ids];
    },
  },
  {
    name: "Reddit Pixel",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FF4500"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">R</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/rdt\s*\(\s*['"]init['"]\s*,\s*['"](t2_[a-z0-9]+)['"]/i);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("rdt") || ctx.scripts.some(s => s.includes("redditstatic.com/ads/pixel")))) {
        ids.add(t("rdt activo"));
      }
      return [...ids];
    },
  },
  {
    name: "Criteo",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FF8300"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">C</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.globals.includes("criteo_q") || ctx.scripts.some(s => s.includes("static.criteo.net"))) {
        ids.add("criteo_q");
      }
      return [...ids];
    },
  },
  {
    name: "Outbrain",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#EE6723"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Ob</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.scripts.some(s => s.includes("outbrain.com") || s.includes("obtp.js"))) {
        ids.add("Outbrain");
      }
      return [...ids];
    },
  },
  {
    name: "Taboola",
    category: "ads",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#043249"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">Tb</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.globals.includes("_taboola") || ctx.scripts.some(s => s.includes("cdn.taboola.com"))) {
        ids.add("_taboola");
      }
      return [...ids];
    },
  },

  // --- Additional Analytics ---
  {
    name: "Adobe Analytics",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FA0F00"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">A</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/s\.account\s*=\s*['"]([a-z0-9,]+)['"]/i);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("s_account") || ctx.scripts.some(s => /(AppMeasurement|s_code)\.js|omtrdc\.net/.test(s)))) {
        ids.add("AppMeasurement");
      }
      return [...ids];
    },
  },
  {
    name: "Adobe Launch / Tags",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#ED2224"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">AL</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/assets\.adobedtm\.com\/([a-f0-9]+)\/[^/]+\/launch-/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && ctx.globals.includes("_satellite")) {
        ids.add("_satellite");
      }
      return [...ids];
    },
  },
  {
    name: "Segment",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#52BD95"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">S</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/cdn\.segment\.com\/analytics\.js\/v1\/([A-Za-z0-9]+)\//);
        if (m) ids.add(m[1]);
      });
      return [...ids];
    },
  },
  {
    name: "Amplitude",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#1E61F0"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">A</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/amplitude\.(?:getInstance\(\)\.)?init\s*\(\s*['"]([a-z0-9]+)['"]/i);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("amplitude") || ctx.scripts.some(s => s.includes("cdn.amplitude.com")))) {
        ids.add("amplitude");
      }
      return [...ids];
    },
  },
  {
    name: "Mixpanel",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#7856FF"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Mx</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/mixpanel\.init\s*\(\s*['"]([a-f0-9]+)['"]/i);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("mixpanel") || ctx.scripts.some(s => s.includes("cdn.mxpnl.com")))) {
        ids.add("mixpanel");
      }
      return [...ids];
    },
  },
  {
    name: "Heap Analytics",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#3B5CDE"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">H</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/heap\.load\s*\(\s*['"](\d+)['"]/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("heap") || ctx.scripts.some(s => s.includes("heapanalytics.com")))) {
        ids.add("heap");
      }
      return [...ids];
    },
  },
  {
    name: "FullStory",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FF9100"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">FS</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/_fs_org\s*=\s*['"]([A-Z0-9]+)['"]/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("FS") || ctx.scripts.some(s => s.includes("edge.fullstory.com")))) {
        ids.add("FS");
      }
      return [...ids];
    },
  },
  {
    name: "Contentsquare",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#2B2D3A"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Cs</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.globals.includes("_uxa") || ctx.scripts.some(s => /contentsquare\.net|content-square/.test(s))) {
        ids.add("_uxa");
      }
      return [...ids];
    },
  },
  {
    name: "Mouseflow",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#1E90FF"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Mf</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/cdn\.mouseflow\.com\/projects\/([a-f0-9-]+)/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && ctx.globals.includes("_mfq")) {
        ids.add("_mfq");
      }
      return [...ids];
    },
  },
  {
    name: "Yandex Metrica",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FF0000"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">Y</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/ym\s*\(\s*(\d+)\s*,\s*['"]init['"]/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("ym") || ctx.scripts.some(s => s.includes("mc.yandex.ru")))) {
        ids.add("ym");
      }
      return [...ids];
    },
  },
  {
    name: "Matomo",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#3152A0"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">M</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.globals.includes("_paq") || ctx.scripts.some(s => /\/(matomo|piwik)\.js/.test(s))) {
        ids.add("_paq");
      }
      return [...ids];
    },
  },

  // --- A/B Testing ---
  {
    name: "Optimizely",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#0037FF"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Op</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/cdn\.optimizely\.com\/(?:js|public)\/(\d+)\.js/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("optimizely") || ctx.scripts.some(s => s.includes("cdn.optimizely.com")))) {
        ids.add("optimizely");
      }
      return [...ids];
    },
  },
  {
    name: "VWO",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#EE4C2B"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="11" font-weight="bold">VWO</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/dev\.visualwebsiteoptimizer\.com\/lib\/(\d+)\.js/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("VWO") || ctx.globals.includes("_vwo_code"))) {
        ids.add("VWO");
      }
      return [...ids];
    },
  },
  {
    name: "AB Tasty",
    category: "analytics",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#5A2EFF"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="11" font-weight="bold">AB</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.globals.includes("ABTasty") || ctx.scripts.some(s => s.includes("try.abtasty.com"))) {
        ids.add("ABTasty");
      }
      return [...ids];
    },
  },

  // --- Chatbots & customer engagement ---
  {
    name: "Intercom",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#1F8DED"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">ic</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/app_id\s*:\s*['"]([a-z0-9]+)['"]/);
        if (m && s.toLowerCase().includes("intercom")) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("Intercom") || ctx.scripts.some(s => s.includes("widget.intercom.io")))) {
        ids.add("Intercom");
      }
      return [...ids];
    },
  },
  {
    name: "Zendesk Chat / Widget",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#03363D"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Zd</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/static\.zdassets\.com\/ekr\/snippet\.js\?key=([a-f0-9-]+)/i);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("zE") || ctx.globals.includes("$zopim") || ctx.scripts.some(s => /static\.zdassets\.com|v2\.zopim\.com/.test(s)))) {
        ids.add("zE");
      }
      return [...ids];
    },
  },
  {
    name: "Drift",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FE3F85"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">D</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/js\.driftt?\.com\/include\/[^/]+\/([a-z0-9]+)\.js/i);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("drift") || ctx.scripts.some(s => s.includes("driftt.com") || s.includes("js.drift.com")))) {
        ids.add("drift");
      }
      return [...ids];
    },
  },
  {
    name: "Crisp",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#1972F5"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">C</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.inline.forEach((s) => {
        const m = s.match(/CRISP_WEBSITE_ID\s*=\s*['"]([a-f0-9-]+)['"]/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("$crisp") || ctx.scripts.some(s => s.includes("client.crisp.chat")))) {
        ids.add("$crisp");
      }
      return [...ids];
    },
  },
  {
    name: "Tawk.to",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#01A78F"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Tw</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/embed\.tawk\.to\/([a-f0-9]+)\/([a-z0-9]+)/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("Tawk_API") || ctx.scripts.some(s => s.includes("embed.tawk.to")))) {
        ids.add("Tawk_API");
      }
      return [...ids];
    },
  },
  {
    name: "Tidio",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#0566FF"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">Ti</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/code\.tidio\.co\/([a-z0-9]+)\.js/i);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("tidioChatApi") || ctx.scripts.some(s => s.includes("tidio.co")))) {
        ids.add("tidio");
      }
      return [...ids];
    },
  },
  {
    name: "LiveChat",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FFD000"/><text x="12" y="17" text-anchor="middle" fill="#000" font-size="12" font-weight="bold">Lc</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.globals.includes("LiveChatWidget") || ctx.scripts.some(s => /cdn\.livechatinc\.com|cdn\.livechat/.test(s))) {
        ids.add("LiveChat");
      }
      return [...ids];
    },
  },

  // --- Marketing automation / CDP / TMS ---
  {
    name: "HubSpot",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#FF7A59"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Hs</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/js\.hs-scripts\.com\/(\d+)\.js/);
        if (m) ids.add(m[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("_hsq") || ctx.globals.includes("HubSpotConversations") || ctx.scripts.some(s => /js\.(hsforms|hs-scripts|hs-analytics)\./.test(s)))) {
        ids.add("HubSpot");
      }
      return [...ids];
    },
  },
  {
    name: "Klaviyo",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#000"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="13" font-weight="bold">K</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/static\.klaviyo\.com\/onsite\/js\/([a-zA-Z0-9]+)\/klaviyo\.js/);
        if (m) ids.add(m[1]);
        const m2 = s.match(/klaviyo\.js\?company_id=([a-zA-Z0-9]+)/);
        if (m2) ids.add(m2[1]);
      });
      if (ids.size === 0 && (ctx.globals.includes("_learnq") || ctx.scripts.some(s => s.includes("klaviyo.com")))) {
        ids.add("Klaviyo");
      }
      return [...ids];
    },
  },
  {
    name: "Tealium iQ",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#0071CE"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="11" font-weight="bold">Te</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      ctx.scripts.forEach((s) => {
        const m = s.match(/tags\.tiqcdn\.com\/utag\/([^/]+)\/([^/]+)\//);
        if (m) ids.add(m[1] + "/" + m[2]);
      });
      if (ids.size === 0 && (ctx.globals.includes("utag") || ctx.scripts.some(s => s.includes("tiqcdn.com")))) {
        ids.add("utag");
      }
      return [...ids];
    },
  },

  // --- Performance / error tracking ---
  {
    name: "Datadog RUM",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#632CA6"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Dd</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.globals.includes("DD_RUM") || ctx.scripts.some(s => s.includes("datadoghq-browser-agent.com"))) {
        ids.add("DD_RUM");
      }
      return [...ids];
    },
  },
  {
    name: "Sentry",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#362D59"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Se</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.globals.includes("Sentry") || ctx.scripts.some(s => s.includes("browser.sentry-cdn.com"))) {
        ids.add("Sentry");
      }
      return [...ids];
    },
  },
  {
    name: "New Relic Browser",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#008C99"/><text x="12" y="17" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">Nr</text></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      if (ctx.globals.includes("NREUM") || ctx.scripts.some(s => s.includes("js-agent.newrelic.com"))) {
        ids.add("NREUM");
      }
      return [...ids];
    },
  },

  {
    name: "Cookie Consent (CMP)",
    category: "tools",
    icon: `<svg class="dl-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="1" y="1" width="22" height="22" rx="5" fill="#6B7280"/><g transform="translate(4,4) scale(0.67)" stroke="#fff" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a10 10 0 1 0 10 10c0-.5-.04-1-.11-1.5a3 3 0 0 1-4.39-3.39A3 3 0 0 1 13.5 2.11c-.5-.07-1-.11-1.5-.11z"/><circle cx="8.5" cy="10.5" r=".8" fill="#fff"/><circle cx="15" cy="15" r=".8" fill="#fff"/><circle cx="10" cy="16" r=".8" fill="#fff"/></g></svg>`,
    detect: (ctx) => {
      const ids = new Set();
      const cmps = [
        { pattern: "cookiebot", name: "Cookiebot" },
        { pattern: "onetrust", name: "OneTrust" },
        { pattern: "cookieconsent", name: "CookieConsent" },
        { pattern: "iubenda", name: "iubenda" },
        { pattern: "didomi", name: "Didomi" },
        { pattern: "quantcast", name: "Quantcast" },
        { pattern: "trustarc", name: "TrustArc" },
        { pattern: "usercentrics", name: "Usercentrics" },
      ];
      const allSrc = [...ctx.scripts, ...ctx.inline].join(" ").toLowerCase();
      cmps.forEach((c) => {
        if (allSrc.includes(c.pattern)) ids.add(c.name);
      });
      return [...ids];
    },
  },
];

// Function executed in MAIN world to gather detection context
function scanPageTags() {
  var scriptSrcs = [];
  var inlineScripts = [];
  document.querySelectorAll("script[src]").forEach(function (s) { scriptSrcs.push(s.src); });
  document.querySelectorAll("script:not([src])").forEach(function (s) {
    if (s.textContent.length < 50000) inlineScripts.push(s.textContent);
  });

  var globals = [];
  var checkGlobals = [
    // Google & Meta
    "dataLayer", "gtag", "ga", "google_tag_manager", "google_tag_data", "fbq",
    // Other ad pixels
    "hj", "clarity", "ttq", "pintrk", "_linkedin_data_partner_ids",
    "uetq", "snaptr", "twq", "rdt", "criteo_q", "_taboola",
    // Analytics / UX
    "_satellite", "s_account", "amplitude", "mixpanel", "heap",
    "FS", "_uxa", "_mfq", "ym", "_paq",
    // A/B testing
    "optimizely", "VWO", "_vwo_code", "ABTasty", "dynamicYield", "kameleoon",
    // Chatbots & customer engagement
    "Intercom", "zE", "drift", "Tawk_API", "tidioChatApi", "LiveChatWidget",
    // Marketing / CDP / TMS
    "_hsq", "HubSpotConversations", "_learnq", "utag", "analytics",
    // Performance
    "DD_RUM", "Sentry", "NREUM",
  ];
  checkGlobals.forEach(function (g) {
    try { if (window[g] !== undefined) globals.push(g); } catch (e) {}
  });
  // Globals with special chars need bracket access
  try { if (window["$crisp"] !== undefined) globals.push("$crisp"); } catch (e) {}
  try { if (window["$zopim"] !== undefined) globals.push("$zopim"); } catch (e) {}

  // Extract ALL Google IDs from google_tag_manager (most reliable for GTM-loaded tags)
  var gtmKeys = [];
  try {
    if (window.google_tag_manager) {
      gtmKeys = Object.keys(window.google_tag_manager).filter(function (k) {
        return /^(GTM-|G-|GT-|AW-|DC-|UA-)/.test(k);
      });
    }
  } catch (e) {}

  // Extract IDs from google_tag_data (internal registry used by gtag/GTM)
  var gtagDataIds = [];
  try {
    if (window.google_tag_data) {
      // tidr = tag ID registry
      if (window.google_tag_data.tidr) {
        Object.keys(window.google_tag_data.tidr).forEach(function (k) {
          if (/^(G-|GT-|AW-|UA-)/.test(k)) gtagDataIds.push(k);
        });
      }
      // aw_conversions
      if (window.google_tag_data.aw_conversions) {
        Object.keys(window.google_tag_data.aw_conversions).forEach(function (k) {
          if (/^AW-/.test(k)) gtagDataIds.push(k);
        });
      }
    }
  } catch (e) {}

  // Extract dataLayer config IDs
  var dlConfigs = [];
  try {
    if (window.dataLayer && Array.isArray(window.dataLayer)) {
      window.dataLayer.forEach(function (entry) {
        // gtag() empuja `arguments`, no un array
        if (entry && Object.prototype.toString.call(entry) === "[object Arguments]") {
          entry = Array.prototype.slice.call(entry);
        }
        if (Array.isArray(entry) && entry[0] === "config" && entry[1]) {
          dlConfigs.push(String(entry[1]));
        }
      });
    }
  } catch (e) {}

  // Extract UA IDs from ga()
  var gaIds = [];
  try {
    if (window.ga && typeof window.ga.getAll === "function") {
      gaIds = window.ga.getAll().map(function (t) { return t.get("trackingId"); });
    }
  } catch (e) {}

  // Scan iframes for GTM (noscript)
  var iframeSrcs = [];
  document.querySelectorAll("iframe[src]").forEach(function (f) { iframeSrcs.push(f.src); });

  // Deep scan google_tag_data for ALL AW- IDs
  var allGoogleIds = [];
  try {
    if (window.google_tag_data) {
      var gtd = window.google_tag_data;
      // Scan all top-level keys for objects containing AW-/G- IDs
      Object.keys(gtd).forEach(function (topKey) {
        try {
          var val = gtd[topKey];
          if (val && typeof val === "object") {
            Object.keys(val).forEach(function (k) {
              if (/^(G-|GT-|AW-|UA-)/.test(k)) allGoogleIds.push(k);
            });
          }
        } catch (e) {}
      });
    }
  } catch (e) {}

  // Scan all script srcs for any AW- patterns
  scriptSrcs.forEach(function (s) {
    var ms = s.match(/(?<![A-Za-z0-9_-])AW-\d{5,}/g);
    if (ms) ms.forEach(function (id) { allGoogleIds.push(id); });
    var gs = s.match(/(?<![A-Za-z0-9_-])G-[A-Z0-9]{5,}/g);
    if (gs) gs.forEach(function (id) { allGoogleIds.push(id); });
  });

  // Extract TikTok Pixel IDs from ttq runtime
  var ttqPixelIds = [];
  try {
    if (window.ttq) {
      // ttq._i is an array of initialized pixel configs
      if (window.ttq._i && Array.isArray(window.ttq._i)) {
        window.ttq._i.forEach(function (item) {
          if (item && item[0]) ttqPixelIds.push(item[0]);
        });
      }
      // Alternative: ttq._o has pixel instances keyed by ID
      if (ttqPixelIds.length === 0 && window.ttq._o) {
        Object.keys(window.ttq._o).forEach(function (k) {
          if (/^[A-Z0-9]+$/.test(k)) ttqPixelIds.push(k);
        });
      }
    }
  } catch (e) {}

  // Extract Meta Pixel IDs from fbq runtime
  var fbqPixelIds = [];
  try {
    if (window.fbq) {
      // fbq.instance.pixelsByID has all initialized pixels
      if (window.fbq.instance && window.fbq.instance.pixelsByID) {
        fbqPixelIds = Object.keys(window.fbq.instance.pixelsByID);
      }
      // Alternative: fbq._pixelById
      if (fbqPixelIds.length === 0 && window.fbq._pixelById) {
        fbqPixelIds = Object.keys(window.fbq._pixelById);
      }
      // Alternative: fbq.getState and iterate
      if (fbqPixelIds.length === 0 && typeof window.fbq.getState === "function") {
        try {
          var state = window.fbq.getState();
          if (state && state.pixels) {
            state.pixels.forEach(function (p) { if (p.id) fbqPixelIds.push(p.id); });
          }
        } catch (e) {}
      }
    }
  } catch (e) {}

  // page_view de GA4 que ya han salido en esta carga (performance entries: ven
  // también los hits anteriores a abrir el popup). Los eventos agrupados en el
  // cuerpo de un POST no se ven aquí; el page_view inicial va en la URL.
  var ga4PageViews = [];
  try {
    performance.getEntriesByType("resource").forEach(function (e) {
      if (e.name.indexOf("/g/collect") === -1) return;
      try {
        var u = new URL(e.name);
        if (u.pathname.indexOf("/g/collect") === -1 || u.searchParams.get("en") !== "page_view") return;
        ga4PageViews.push({
          url: e.name,
          tid: u.searchParams.get("tid") || "",
          dl: u.searchParams.get("dl") || "",
          ts: Math.round(e.startTime),
        });
      } catch (e1) {}
    });
  } catch (e) {}

  // Todos los hits de GA4 con datos en la URL, para buscar emails (datos personales)
  var ga4Hits = [];
  try {
    performance.getEntriesByType("resource").forEach(function (e) {
      if (ga4Hits.length < 300 && /\/g\/collect(\?|$)/.test(e.name)) ga4Hits.push(e.name);
    });
  } catch (e) {}

  // Cargadores de Google y hits de GA4 que ha pedido la página, para saber desde
  // qué dominio se sirven (Google tag gateway, server-side o directo a Google)
  var googleResources = [];
  try {
    performance.getEntriesByType("resource").forEach(function (e) {
      if (/\/g\/collect|gtm\.js|gtag\/js|[?&]id=(GTM|GT|G|AW|DC)-/.test(e.name)) {
        googleResources.push({ url: e.name, type: e.initiatorType });
      }
    });
  } catch (e) {}

  return {
    ga4PageViews: ga4PageViews,
    ga4Hits: ga4Hits,
    googleResources: googleResources,
    scripts: scriptSrcs,
    iframes: iframeSrcs,
    inline: inlineScripts,
    globals: globals,
    dataLayerConfigs: dlConfigs,
    gaIds: gaIds,
    gtmKeys: gtmKeys,
    gtagDataIds: [].concat(gtagDataIds, allGoogleIds),
    fbqPixelIds: fbqPixelIds,
    ttqPixelIds: ttqPixelIds,
    url: location.href,
  };
}

// Desde dónde se sirven las etiquetas de Google. Con Google tag gateway la web carga
// la etiqueta desde una ruta propia (example.com/metrics/?id=GTM-…) y los hits salen
// a esa ruta (example.com/metrics/g/collect); con server-side GTM, normalmente desde
// un subdominio (sgtm.example.com/g/collect). Es lo que Google manda comprobar en
// Tag Assistant > Hits Sent. Se mira la URL de los cargadores (gtm.js, gtag/js o un
// script con ?id=GTM-/G-/AW-…) y de los hits de GA4 (/g/collect).
const GOOGLE_TAG_DOMAINS = /(^|\.)(googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|google\.com|googleadservices\.com|googlesyndication\.com)$/i;
function googleTagRoutes(pageUrl, scripts, resources) {
  let pageHost = "";
  try { pageHost = new URL(pageUrl).hostname; } catch (e) {}
  const propias = new Map();
  const directo = { carga: false, hits: false };
  const items = (scripts || []).map((url) => ({ url, type: "script" })).concat(resources || []);
  for (const it of items) {
    let u;
    try { u = new URL(it.url); } catch (e) { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    const p = u.pathname;
    const idParam = u.searchParams.get("id") || "";
    const hit = /\/g\/collect$/.test(p);
    const cargador = !hit && (/\/(gtm\.js|gtag\/js)$/.test(p) ||
      (it.type === "script" && /^(GTM|GT|G|AW|DC)-[A-Z0-9]+$/i.test(idParam)));
    if (!hit && !cargador) continue;
    if (GOOGLE_TAG_DOMAINS.test(u.hostname)) { directo[hit ? "hits" : "carga"] = true; continue; }
    const ruta = (hit ? p.slice(0, -"/g/collect".length) : p.replace(/\/(gtm\.js|gtag\/js)$/, "")).replace(/\/$/, "");
    const clave = u.hostname + ruta;
    if (!propias.has(clave)) {
      const mismo = caGetETLDplus1(u.hostname) === caGetETLDplus1(pageHost);
      propias.set(clave, {
        ruta: clave + "/",
        tipo: u.hostname === pageHost ? "misma" : mismo ? "subdominio" : "externo",
        carga: false, hits: false, ids: new Set(),
      });
    }
    const r = propias.get(clave);
    if (hit) { r.hits = true; if (u.searchParams.get("tid")) r.ids.add(u.searchParams.get("tid")); }
    else { r.carga = true; if (idParam) r.ids.add(idParam); }
  }
  return { propias: [...propias.values()].map((r) => ({ ...r, ids: [...r.ids] })), directo };
}

function googleTagRoutesHtml(rutas) {
  const d = rutas.directo;
  if (!rutas.propias.length && !d.carga && !d.hits) return "";
  const TIPOS = {
    misma: t("en la propia web: Google tag gateway o server-side en una ruta"),
    subdominio: t("en un subdominio propio: lo típico de server-side (sGTM)"),
    externo: t("en otro dominio: un servidor intermedio (proxy o server-side de un proveedor)"),
  };
  let h = `<div class="tags-route"><div class="tags-route-title">${t("Desde dónde se sirven las etiquetas de Google")}</div>`;
  for (const r of rutas.propias) {
    const que = r.carga && r.hits ? t("carga la etiqueta y recibe los hits de GA4")
      : r.carga ? t("carga la etiqueta") : r.hits ? t("recibe los hits de GA4") : "";
    h += `<div class="tags-route-item">🛡 <code>${escapeHtml(r.ruta)}</code> ${escapeHtml(que)}${r.ids.length ? " (" + escapeHtml(r.ids.join(", ")) + ")" : ""}, ${escapeHtml(TIPOS[r.tipo])}.</div>`;
  }
  if (rutas.propias.length && d.hits) {
    h += `<div class="tags-route-item">↗ ${t("También salen hits de GA4 directos a Google: alguna etiqueta no pasa por la ruta propia.")}</div>`;
  } else if (rutas.propias.length && d.carga) {
    h += `<div class="tags-route-item">↗ ${t("La etiqueta se descarga de googletagmanager.com; los hits pasan por la ruta propia.")}</div>`;
  } else if (!rutas.propias.length) {
    h += `<div class="tags-route-item">↗ ${t("Directo a Google (googletagmanager.com, google-analytics.com): sin Google tag gateway ni server-side.")}</div>`;
  }
  return h + `</div>`;
}

// Instalaciones que Google dejará de admitir (support.google.com/tagmanager/answer/17231523):
// un ID de Google tag (G-, AW-, DC-) cargado con gtm.js, o una página con gtm.js que
// configura etiquetas con gtag('config') sin cargar gtag.js. Google cambia los snippets
// de GTM para que dejen de esperar esos config (anunciado para enero de 2027).
function googleTagNoSoportado(ctx) {
  // Solo scripts: los pings de medición (/a?id=G-…, /td?id=G-…) también llevan ?id=
  const urls = (ctx.scripts || []).concat((ctx.googleResources || []).filter((r) => r.type === "script").map((r) => r.url));
  const gtmConId = new Set();
  let hayGtm = false, hayGtag = false;
  for (const raw of urls) {
    let u;
    try { u = new URL(raw); } catch (e) { continue; }
    const id = (u.searchParams.get("id") || "").toUpperCase();
    if (/\/gtm\.js$/.test(u.pathname)) {
      if (/^(G|AW|DC)-/.test(id)) gtmConId.add(id);
      else if (/^GTM-/.test(id)) hayGtm = true;
    } else if (u.searchParams.has("cx")) {
      // gtag.js que carga GTM por su cuenta (…&cx=c): no es el snippet de la web
      continue;
    } else if (/\/gtag\/js$/.test(u.pathname) || /^(G|GT|AW|DC)-/.test(id)) {
      // gtag.js, también servido desde una ruta propia (Google tag gateway)
      hayGtag = true;
    }
  }
  const configSueltos = hayGtm && !hayGtag
    ? [...new Set((ctx.dataLayerConfigs || []).map((x) => String(x).toUpperCase()).filter((x) => /^(G|AW|DC)-/.test(x)))]
    : [];
  return { gtmConId: [...gtmConId], configSueltos };
}

// Emails en los hits de GA4: Google prohíbe mandar datos personales a Analytics y
// suelen colarse por la URL (dl, dr), el título (dt), el user_id o un parámetro.
// Solo se mira lo que va en la URL del hit; los eventos agrupados en el cuerpo de
// un POST no se ven desde aquí.
const GA4_EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
function ga4EmailsEnHits(urls) {
  const vistos = new Map();
  for (const raw of urls || []) {
    let u;
    try { u = new URL(raw); } catch (e) { continue; }
    const tid = u.searchParams.get("tid") || "";
    for (const [k, v] of u.searchParams) {
      if (!/^(dl|dr|dt|uid|ep\..+|epn\..+|up\..+|upn\..+)$/.test(k)) continue;
      let val = v;
      try { val = decodeURIComponent(v); } catch (e) {}
      const m = val.match(GA4_EMAIL_RE);
      if (!m) continue;
      const clave = tid + "|" + k;
      if (!vistos.has(clave)) vistos.set(clave, { tid, param: k, ejemplo: ga4EmailOculto(m[0]), n: 0 });
      vistos.get(clave).n++;
    }
  }
  return [...vistos.values()];
}
// a***@dominio.com: se ve qué es sin enseñar el dato entero
function ga4EmailOculto(email) {
  const i = email.indexOf("@");
  return email.slice(0, 1) + "***" + email.slice(i);
}

// page_view de GA4 duplicados: el mismo ID de medición manda page_view para la
// misma URL varias veces en pocos segundos. Suele ser GTM y gtag a la vez, dos
// etiquetas de configuración o un page_view manual sin send_page_view: false.
// Dos IDs distintos (dos propiedades) o la misma URL visitada otra vez más tarde
// en una SPA no cuentan. URLs idénticas son el mismo hit, no un duplicado.
const GA4_DUP_WINDOW_MS = 3000;
function ga4DuplicatePageViews(hits) {
  const grupos = new Map();
  for (const h of hits || []) {
    if (!h || !h.tid) continue;
    const k = h.tid + "|" + h.dl;
    if (!grupos.has(k)) grupos.set(k, new Map());
    const urls = grupos.get(k);
    if (!urls.has(h.url)) urls.set(h.url, h.ts);
  }
  const dups = [];
  for (const [k, urls] of grupos) {
    const ts = [...urls.values()].sort((a, b) => a - b);
    let racha = 1, max = 1;
    for (let i = 1; i < ts.length; i++) {
      racha = ts[i] - ts[i - 1] <= GA4_DUP_WINDOW_MS ? racha + 1 : 1;
      if (racha > max) max = racha;
    }
    if (max > 1) {
      const sep = k.indexOf("|");
      dups.push({ tid: k.slice(0, sep), dl: k.slice(sep + 1), count: max });
    }
  }
  return dups;
}

// Aviso de Tags en una línea (qué pasa y el dato clave) y la explicación detrás de
// "Más info". `detalle` y `explicacion` llegan ya escapados (pueden llevar <code>).
function tagsAviso(titulo, detalle, explicacion, ayuda, tooltip) {
  return `<details class="tags-warn tags-aviso"${tooltip ? ` title="${escapeHtml(tooltip)}"` : ""}>
    <summary>
      <svg class="tags-aviso-ico" aria-hidden="true"><use href="#i-alert"/></svg>
      <span class="tags-aviso-txt"><strong>${escapeHtml(titulo)}</strong><span>${detalle}</span></span>
      <span class="tags-aviso-mas"><span class="tags-aviso-abrir">${t("Más info")}</span><span class="tags-aviso-cerrar">${t("Menos")}</span></span>
    </summary>
    <div class="tags-aviso-cuerpo">${explicacion}${ayuda ? ` <a href="${ayuda}" target="_blank" rel="noopener noreferrer">${t("Ayuda de Google")}</a>` : ""}</div>
  </details>`;
}

async function runTagScan() {
  tagsResults.innerHTML = `<div class="tags-loading">${t("Escaneando página...")}</div>`;

  // Solo comprobar (nunca pedir aquí): esta función corre al abrir el popup y
  // un permissions.request() sin gesto de usuario cerraría el popup.
  if (!await hasHostPermissions()) {
    renderPermissionPrompt(tagsResults, runTagScan);
    return;
  }

  try {
    const tabId = await getActiveTabId();
    if (!tabId) {
      tagsResults.innerHTML = `<div class="dl-empty">${t("No se pudo acceder a la pestaña")}</div>`;
      return;
    }

    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: scanPageTags,
      world: "MAIN",
    });

    const ctx = result?.result;
    if (!ctx) {
      tagsResults.innerHTML = `<div class="dl-empty">${t("No se pudo escanear la página")}</div>`;
      return;
    }

    // Show URL — clean hostname without www. prefix
    try {
      const u = new URL(ctx.url);
      tagsUrl.textContent = u.hostname.replace(/^www\./, "");
    } catch (e) {
      tagsUrl.textContent = ctx.url;
    }

    // Sync: load blocks from storage and reconcile with declarativeNetRequest rules
    let labBlockedPatterns = [];
    try {
      const { labConfig: lc } = await chrome.storage.local.get("labConfig");
      const storedBlocks = (lc && lc.blocks) ? lc.blocks.filter(b => b.enabled) : [];
      const storedPatterns = storedBlocks.map(b => (b.pattern || "").toLowerCase());

      if (chrome.declarativeNetRequest) {
        const activeRules = await chrome.declarativeNetRequest.getDynamicRules();
        const orphanIds = activeRules
          .filter(r => r.id >= 1000 && !storedPatterns.includes((r.condition?.urlFilter || "").toLowerCase()))
          .map(r => r.id);

        // Remove orphan rules (rules in DNR but not in storage)
        if (orphanIds.length > 0) {
          await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: orphanIds });
        }

        // En otra web los bloqueos del Lab no actúan: no se marcan como bloqueados
        let aqui = "";
        try { aqui = caGetETLDplus1(new URL(ctx.url).hostname); } catch (e) {}
        labBlockedPatterns = (!lc || !lc.domain || lc.domain === aqui) ? storedPatterns : [];
      }
    } catch (e) {}

    // Map: which tool names are affected by which block patterns
    const TAG_BLOCK_MAP = {
      // Google
      "Google Tag Manager": ["googletagmanager.com/gtm.js", "googletagmanager.com"],
      "Google Analytics 4": ["google-analytics.com/g/collect", "google-analytics.com", "googletagmanager.com/gtag"],
      "Google Ads": ["googleads.g.doubleclick.net", "googlesyndication.com"],
      // Meta
      "Meta Pixel": ["connect.facebook.net"],
      // Ads
      "TikTok Pixel": ["analytics.tiktok.com"],
      "Pinterest Tag": ["s.pinimg.com/ct/core.js", "ct.pinterest.com"],
      "LinkedIn Insight": ["snap.licdn.com/li.lms-analytics"],
      "Microsoft Ads (Bing UET)": ["bat.bing.com/bat.js"],
      "X / Twitter Pixel": ["static.ads-twitter.com/uwt.js", "t.co/i/adsct"],
      "Snap Pixel": ["sc-static.net/scevent"],
      "Reddit Pixel": ["redditstatic.com/ads/pixel"],
      "Criteo": ["static.criteo.net"],
      "Outbrain": ["outbrain.com", "amplify.outbrain.com"],
      "Taboola": ["cdn.taboola.com"],
      // Analytics
      "Hotjar": ["static.hotjar.com", "script.hotjar.com"],
      "Microsoft Clarity": ["clarity.ms/tag"],
      "Adobe Analytics": ["omtrdc.net", "2o7.net"],
      "Adobe Launch / Tags": ["assets.adobedtm.com"],
      "Segment": ["cdn.segment.com/analytics.js"],
      "Amplitude": ["cdn.amplitude.com", "api.amplitude.com"],
      "Mixpanel": ["cdn.mxpnl.com", "api.mixpanel.com"],
      "Heap Analytics": ["cdn.heapanalytics.com", "heapanalytics.com"],
      "FullStory": ["edge.fullstory.com"],
      "Contentsquare": ["contentsquare.net"],
      "Mouseflow": ["cdn.mouseflow.com"],
      "Yandex Metrica": ["mc.yandex.ru/metrika"],
      "Matomo": ["matomo.js", "piwik.js"],
      "Optimizely": ["cdn.optimizely.com"],
      "VWO": ["dev.visualwebsiteoptimizer.com"],
      "AB Tasty": ["try.abtasty.com"],
      // Chatbots & tools
      "Intercom": ["widget.intercom.io", "api-iam.intercom.io"],
      "Zendesk Chat / Widget": ["static.zdassets.com", "v2.zopim.com"],
      "Drift": ["js.driftt.com", "js.drift.com"],
      "Crisp": ["client.crisp.chat"],
      "Tawk.to": ["embed.tawk.to"],
      "Tidio": ["code.tidio.co"],
      "LiveChat": ["cdn.livechatinc.com", "cdn.livechat-files.com"],
      "HubSpot": ["js.hs-scripts.com", "js.hsforms.net", "js.hs-analytics.net"],
      "Klaviyo": ["static.klaviyo.com"],
      "Tealium iQ": ["tags.tiqcdn.com"],
      "Datadog RUM": ["datadoghq-browser-agent.com"],
      "Sentry": ["browser.sentry-cdn.com"],
      "New Relic Browser": ["js-agent.newrelic.com"],
    };

    function isToolBlocked(toolName, ids) {
      const urlPatterns = TAG_BLOCK_MAP[toolName] || [];
      return labBlockedPatterns.some(bp => {
        // 1. Check if block pattern matches a known URL for this tool
        if (urlPatterns.some(tp => bp.includes(tp) || tp.includes(bp))) return true;
        // 2. Check if block pattern matches any of the detected IDs
        //    e.g. user blocked "GTM-N2VK78K" and this tool has that ID
        if (ids.some(id => bp.includes(id.toLowerCase()) || id.toLowerCase().includes(bp))) return true;
        return false;
      });
    }

    // Run detections
    const detected = [];
    const notDetected = [];
    for (const def of TAG_DEFINITIONS) {
      const ids = def.detect(ctx);
      if (ids.length > 0) {
        detected.push({ ...def, ids, blocked: isToolBlocked(def.name, ids) });
      } else {
        notDetected.push(def);
      }
    }

    if (detected.length === 0) {
      tagsResults.innerHTML = `<div class="dl-empty">${t("No se detectaron herramientas de tracking")}</div>`;
      return;
    }

    const ga4DupWarnings = ga4DuplicatePageViews(ctx.ga4PageViews);
    const ga4Emails = ga4EmailsEnHits(ctx.ga4Hits);
    const noSoportado = googleTagNoSoportado(ctx);

    // ID badge color class
    function idColorClass(id) {
      if (/^G-|^GT-/.test(id)) return "tags-id-ga4";
      if (/^GTM-/.test(id)) return "tags-id-gtm";
      if (/^AW-/.test(id)) return "tags-id-gads";
      if (/^\d{10,}$/.test(id)) return "tags-id-meta";
      return "tags-id-default";
    }

    // Summary bar
    const totalIds = detected.reduce((sum, d) => sum + d.ids.length, 0);
    const catIcons = {
      google: '<span class="tags-dot tags-dot-google"></span>',
      meta: '<span class="tags-dot tags-dot-meta"></span>',
      ads: '<span class="tags-dot tags-dot-ads"></span>',
      analytics: '<span class="tags-dot tags-dot-analytics"></span>',
      tools: '<span class="tags-dot tags-dot-tools"></span>',
      other: '<span class="tags-dot tags-dot-other"></span>',
    };
    const categories = {
      google: "Google",
      meta: "Meta",
      ads: t("Publicidad"),
      analytics: t("Analítica & UX"),
      tools: t("Herramientas"),
      other: t("Otros"),
    };
    let html = "";

    html += `<div class="tags-summary">`;
    const numHerr = `<span class="tags-summary-num">${detected.length}</span>`;
    html += `<span class="tags-summary-badge">${detected.length !== 1 ? t("{n} herramientas", { n: numHerr }) : t("1 herramienta").replace("1", numHerr)}</span>`;
    html += `<span class="tags-summary-badge"><span class="tags-summary-num">${totalIds}</span> ID${totalIds !== 1 ? "s" : ""}</span>`;
    html += `</div>`;

    for (const [catKey, catLabel] of Object.entries(categories)) {
      const items = detected.filter((d) => d.category === catKey);
      if (items.length === 0) continue;

      const catTotalIds = items.reduce((sum, d) => sum + d.ids.length, 0);
      html += `<div class="tags-category">
        <div class="tags-category-header">
          <span class="tags-category-icon">${catIcons[catKey]}</span>
          <span class="tags-category-title">${catLabel}</span>
          <span class="tags-category-count">${items.length > 1 ? t("{n} herramientas", { n: items.length }) : t("1 herramienta")}, ${catTotalIds} ID${catTotalIds > 1 ? "s" : ""}</span>
        </div>`;

      for (const item of items) {
        const blockPattern = (TAG_BLOCK_MAP[item.name] || [])[0] || "";
        html += `<div class="tags-item ${item.blocked ? "tags-item-blocked" : ""}" data-cat="${catKey}">
          <div class="tags-item-header">
            <div class="tags-item-icon">${item.icon}</div>
            <div class="tags-item-info">
              <span class="tags-item-name">${escapeHtml(item.name)}</span>
              <span class="tags-item-subtitle">${item.ids.length > 1 ? t("{n} IDs detectados", { n: item.ids.length }) : t("1 ID detectado")}</span>
            </div>
            ${blockPattern ? `<div class="tags-block-wrap">
              <span class="tags-block-label">${t("Bloquear")}</span>
              <label class="lab-switch tags-block-switch" title="${item.blocked ? t("Desbloquear") : t("Bloquear")}">
                <input type="checkbox" ${item.blocked ? "checked" : ""} data-block-pattern="${escapeHtml(blockPattern)}" data-tool-name="${escapeHtml(item.name)}">
                <span class="lab-switch-slider"></span>
              </label>
            </div>` : ""}
          </div>
          <div class="tags-item-ids">
            ${item.ids.map((id) => `<span class="tags-id ${idColorClass(id)}">${escapeHtml(id)}</span>`).join("")}
          </div>
          ${item.name === "Google Analytics 4" ? ga4Emails.map((m) => tagsAviso(
            t("Email en los hits de GA4"),
            escapeHtml(t("{id} en {param}: {ejemplo}", { id: m.tid || "GA4", param: m.param, ejemplo: m.ejemplo })),
            escapeHtml(t("Google prohíbe mandar datos personales a Analytics. Quita el email de la URL, del título o del parámetro antes de que salga el hit.")),
            "https://support.google.com/analytics/answer/6366371")).join("") : ""}
          ${item.name === "Google Analytics 4" ? ga4DupWarnings.map((d) => {
            let ruta = d.dl;
            try { const u = new URL(d.dl); ruta = u.pathname + u.search; } catch (e) {}
            return tagsAviso(
              t("page_view duplicado"),
              escapeHtml(t("{id} lo envió {n} veces en {ruta}", { id: d.tid, n: d.count, ruta: ruta || t("esta página") })),
              t("Suele ser GTM y gtag a la vez, dos etiquetas de configuración o un page_view manual sin {codigo}.", { codigo: "<code>send_page_view: false</code>" }),
              null, d.dl);
          }).join("") : ""}
        </div>`;
      }

      if (catKey === "google") {
        const AYUDA_NO_SOPORTADO = "https://support.google.com/tagmanager/answer/17231523";
        if (noSoportado.gtmConId.length) {
          html += tagsAviso(
            t("Instalación que Google dejará de admitir"),
            escapeHtml(t("{ids} cargado con gtm.js", { ids: noSoportado.gtmConId.join(", ") })),
            escapeHtml(t("gtm.js es el snippet de un contenedor de GTM. Google cambia pronto cómo funciona (anunciado para enero de 2027) y la etiqueta puede dejar de medir igual. Usa el snippet de gtag.js con ese ID o pon el contenedor GTM-… en gtm.js.")),
            AYUDA_NO_SOPORTADO);
        }
        if (noSoportado.configSueltos.length) {
          html += tagsAviso(
            t("Instalación que Google dejará de admitir"),
            escapeHtml(t("gtag('config') de {ids} sin gtag.js", { ids: noSoportado.configSueltos.join(", ") })),
            escapeHtml(t("La página solo carga gtm.js. Google cambia pronto los snippets de GTM para que ignoren esos config (anunciado para enero de 2027). Carga también gtag.js o configura la etiqueta dentro de GTM.")),
            AYUDA_NO_SOPORTADO);
        }
        html += googleTagRoutesHtml(googleTagRoutes(ctx.url, ctx.scripts, ctx.googleResources));
      }
      html += `</div>`;
    }

    // Not detected
    const googleMissing = notDetected.filter((d) => d.category === "google");
    if (googleMissing.length > 0) {
      html += `<div class="tags-not-detected">
        <div class="tags-category-header">
          <span class="tags-category-icon"><span class="tags-dot tags-dot-other"></span></span>
          <span class="tags-category-title">${t("No detectados")}</span>
        </div>
        ${googleMissing.map((d) => `<span class="tags-missing">${d.icon} ${escapeHtml(d.name)}</span>`).join("")}
      </div>`;
    }

    tagsResults.innerHTML = html;

    // Load lab blocks from storage
    try {
      const { labConfig: lc } = await chrome.storage.local.get("labConfig");
      if (lc) {
        labBlocks = lc.blocks || [];
        labNextRuleId = lc.nextRuleId || 1000;
        labDomain = lc.domain || null;
      }
    } catch (e) {}

    // Delegated handler for block toggles. Se registra una sola vez: tagsResults
    // sobrevive a cada escaneo y, si no, cada re-escaneo sumaba otro handler y
    // todos aplicaban las reglas a la vez ("Rule with id … does not have a unique ID").
    if (tagBlockHandlerOn) return;
    tagBlockHandlerOn = true;
    tagsResults.addEventListener("change", async function tagBlockHandler(e) {
      const cb = e.target;
      if (!cb.closest || !cb.closest(".tags-block-switch")) return;

      const pattern = cb.dataset.blockPattern;
      if (!pattern) return;

      if (cb.checked) {
        // Add block
        if (!labBlocks.some(b => b.pattern === pattern)) {
          const id = labNextRuleId++;
          labBlocks.push({ id, pattern, enabled: true });
        }
      } else {
        // Remove block
        labBlocks = labBlocks.filter(b => b.pattern !== pattern);
      }

      // Save blocks to storage
      try {
        const { labConfig: cur } = await chrome.storage.local.get("labConfig");
        const config = cur || {};
        // El Lab pasa a actuar en esta web (ver labAplicaEn en background.js)
        labDomain = (await labDominioActual()) || labDomain;
        config.domain = labDomain;
        config.blocks = labBlocks;
        config.nextRuleId = labNextRuleId;
        await chrome.storage.local.set({ labConfig: config });
        await labApplyBlockRules();
      } catch (err) {
        console.error("[Tags] Error saving block:", err);
      }

      // Update visual state
      const tagItem = cb.closest(".tags-item");
      if (tagItem) {
        tagItem.classList.toggle("tags-item-blocked", cb.checked);
      }

      // Show reload banner
      showTagsReloadBanner();
    });

  } catch (err) {
    tagsResults.innerHTML = `<div class="dl-empty">Error: ${escapeHtml(err.message)}</div>`;
  }
}

function showTagsReloadBanner() {
  // Remove existing banner if any
  const existing = document.getElementById("tagsReloadBanner");
  if (existing) return; // already showing

  const banner = document.createElement("div");
  banner.id = "tagsReloadBanner";
  banner.className = "tags-reload-banner";
  banner.innerHTML = `
    <span>${t("Recarga la página para aplicar los cambios")}</span>
    <button class="tags-reload-btn" id="tagsReloadBtn"><svg class="icon icon-sm"><use href="#i-refresh"/></svg><span>${t("Recargar página")}</span></button>
  `;

  // Insert before tagsResults
  tagsResults.parentElement.insertBefore(banner, tagsResults);

  document.getElementById("tagsReloadBtn").addEventListener("click", async () => {
    const tabId = await getActiveTabId();
    if (tabId) {
      await chrome.tabs.reload(tabId);
      banner.remove();
      // Re-scan after a short delay for the page to load
      setTimeout(() => runTagScan(), 1500);
    }
  });
}

tagsScanBtn.addEventListener("click", runTagScan);

// =============================================
// HTML GRABBER — copiar / descargar el HTML de la página
// =============================================

const htmlCaptureBtn = document.getElementById("htmlCaptureBtn");
const htmlUrl = document.getElementById("htmlUrl");
const htmlInfo = document.getElementById("htmlInfo");
const htmlSize = document.getElementById("htmlSize");
const htmlCopyBtn = document.getElementById("htmlCopyBtn");
const htmlDownloadBtn = document.getElementById("htmlDownloadBtn");
const htmlPreview = document.getElementById("htmlPreview");
const htmlEmpty = document.getElementById("htmlEmpty");
const htmlStatus = document.getElementById("htmlStatus");

let capturedHtml = "";
let capturedHostname = "";

function showHtmlStatus(text, type) {
  if (!htmlStatus) return;
  htmlStatus.textContent = text;
  htmlStatus.className = "html-status " + (type || "");
  htmlStatus.classList.remove("hidden");
  setTimeout(() => htmlStatus.classList.add("hidden"), 3000);
}

async function captureHtml() {
  if (!await ensureHostPermissions()) {
    showHtmlStatus(t("Se necesitan permisos de acceso a la página"), "error");
    return;
  }

  const tabId = await getActiveTabId();
  if (!tabId) { showHtmlStatus(t("No se pudo acceder a la pestaña"), "error"); return; }

  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url || !tab.url.startsWith("http")) {
      showHtmlStatus(t("Esta pestaña no es una página web"), "error");
      return;
    }
    capturedHostname = new URL(tab.url).hostname;
    htmlUrl.textContent = capturedHostname;

    // Grab the live, rendered DOM (incluye cambios hechos por JS)
    const [res] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const dt = document.doctype;
        const doctype = dt
          ? "<!DOCTYPE " + dt.name +
            (dt.publicId ? ' PUBLIC "' + dt.publicId + '"' : "") +
            (dt.systemId ? ' "' + dt.systemId + '"' : "") + ">\n"
          : "";
        return doctype + document.documentElement.outerHTML;
      },
    });

    capturedHtml = (res && res.result) || "";
    if (!capturedHtml) { showHtmlStatus(t("No se pudo leer el HTML"), "error"); return; }

    const bytes = new Blob([capturedHtml]).size;
    const sizeLabel = bytes > 1024 ? (bytes / 1024).toFixed(1) + " KB" : bytes + " B";
    htmlSize.textContent = sizeLabel + " · " + t("{n} caracteres", { n: capturedHtml.length.toLocaleString(AC_LOCALE) });
    htmlPreview.value = capturedHtml;

    htmlInfo.classList.remove("hidden");
    htmlPreview.classList.remove("hidden");
    htmlEmpty.classList.add("hidden");
    showHtmlStatus(t("HTML capturado"), "success");
  } catch (e) {
    showHtmlStatus("Error: " + e.message, "error");
  }
}

async function copyHtml() {
  if (!capturedHtml) { showHtmlStatus(t("Primero captura el HTML"), "error"); return; }
  try {
    await navigator.clipboard.writeText(capturedHtml);
    showHtmlStatus(t("HTML copiado al portapapeles"), "success");
  } catch (e) {
    showHtmlStatus(t("No se pudo copiar al portapapeles"), "error");
  }
}

function downloadHtml() {
  if (!capturedHtml) { showHtmlStatus(t("Primero captura el HTML"), "error"); return; }
  const blob = new Blob([capturedHtml], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = (capturedHostname || "pagina") + ".html";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  showHtmlStatus(t("Descarga iniciada"), "success");
}

if (htmlCaptureBtn) htmlCaptureBtn.addEventListener("click", captureHtml);
if (htmlCopyBtn) htmlCopyBtn.addEventListener("click", copyHtml);
if (htmlDownloadBtn) htmlDownloadBtn.addEventListener("click", downloadHtml);

// =============================================
// CONSOLE CAPTURE — capturar logs de la consola
// =============================================

const CONSOLE_CS_ID = "console-capture-cs";
const CONSOLE_STORAGE_KEY = "__ac_console_logs";

const conToggleBtn = document.getElementById("conToggleBtn");
const conRefreshBtn = document.getElementById("conRefreshBtn");
const conMeta = document.getElementById("conMeta");
const conCount = document.getElementById("conCount");
const conCopyBtn = document.getElementById("conCopyBtn");
const conDownloadBtn = document.getElementById("conDownloadBtn");
const conClearBtn = document.getElementById("conClearBtn");
const conPreview = document.getElementById("conPreview");
const conEmpty = document.getElementById("conEmpty");
const conStatus = document.getElementById("conStatus");

const conLive = document.getElementById("conLive");
const conLiveHost = document.getElementById("conLiveHost");
const conLiveTime = document.getElementById("conLiveTime");
const conLiveFeed = document.getElementById("conLiveFeed");
const conLiveWait = document.getElementById("conLiveWait");
const tabConsoleEl = document.getElementById("tabConsole");
const CONSOLE_START_KEY = "acConsoleStart";

let consoleLogsText = "";
let consoleHostname = "";
let consoleCapturing = false;
let consoleStartTs = 0;
let consoleTimer = null;
let consoleLastTs = 0;

// ---- Vista en vivo mientras se graba ----
// Sin animaciones en bucle: lo que se mueve son datos reales (cronómetro,
// contadores y los últimos mensajes), que se refrescan cada segundo.
function consoleTick() {
  if (!consoleCapturing || !tabConsoleEl || tabConsoleEl.classList.contains("hidden")) return;
  var seg = Math.max(0, Math.floor((Date.now() - consoleStartTs) / 1000));
  var h = Math.floor(seg / 3600), m = Math.floor(seg / 60) % 60, sg = seg % 60;
  conLiveTime.textContent = (h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(sg).padStart(2, "0");
  if (seg % 2 === 0) refreshConsoleLogs(true);
}

function consoleLiveSync() {
  if (conLive) conLive.classList.toggle("hidden", !consoleCapturing);
  if (consoleCapturing && !consoleTimer) consoleTimer = setInterval(consoleTick, 1000);
  if (!consoleCapturing && consoleTimer) { clearInterval(consoleTimer); consoleTimer = null; }
}

function renderConsoleLive(logs) {
  if (!conLive) return;
  var n = { error: 0, warn: 0, log: 0 };
  logs.forEach(function (e) {
    if (e.level === "error") n.error++;
    else if (e.level === "warn") n.warn++;
    else n.log++;
  });
  document.getElementById("conNumErr").textContent = n.error;
  document.getElementById("conNumWarn").textContent = n.warn;
  document.getElementById("conNumLog").textContent = n.log;
  conLive.querySelector(".con-num-error").classList.toggle("is-on", n.error > 0);
  conLive.querySelector(".con-num-warn").classList.toggle("is-on", n.warn > 0);
  if (consoleHostname) conLiveHost.textContent = t("Grabando en {host}", { host: consoleHostname });

  var ultimos = logs.slice(-4).reverse();
  var previo = consoleLastTs;
  conLiveFeed.innerHTML = "";
  ultimos.forEach(function (e) {
    var li = document.createElement("li");
    li.className = "con-ev con-ev-" + (e.level === "error" || e.level === "warn" ? e.level : "log");
    if (previo && (e.ts || 0) > previo) li.classList.add("is-new");
    var hora = document.createElement("span");
    hora.className = "con-ev-hora";
    hora.textContent = new Date(e.ts || Date.now()).toLocaleTimeString(AC_LOCALE, { hour12: false });
    var txt = document.createElement("span");
    txt.className = "con-ev-txt";
    txt.textContent = (e.text || "").replace(/\s+/g, " ").slice(0, 160);
    li.appendChild(hora);
    li.appendChild(txt);
    conLiveFeed.appendChild(li);
  });
  consoleLastTs = logs.length ? (logs[logs.length - 1].ts || 0) : 0;
  conLiveWait.classList.toggle("hidden", logs.length > 0);
}

function showConsoleStatus(text, type) {
  if (!conStatus) return;
  conStatus.textContent = text;
  conStatus.className = "con-status " + (type || "");
  conStatus.classList.remove("hidden");
  setTimeout(() => conStatus.classList.add("hidden"), 3000);
}

function setConsoleToggleUI(capturing) {
  consoleCapturing = !!capturing;
  consoleLiveSync();
  if (!conToggleBtn) return;
  if (capturing) {
    conToggleBtn.innerHTML = '<svg class="icon"><use href="#i-stop"/></svg><span>' + t("Detener captura") + '</span>';
    conToggleBtn.classList.add("con-capturing");
  } else {
    conToggleBtn.innerHTML = '<svg class="icon"><use href="#i-play"/></svg><span>' + t("Iniciar captura") + '</span>';
    conToggleBtn.classList.remove("con-capturing");
  }
}

// La registración del content script es la fuente de verdad de si capturamos.
async function consoleIsCapturing() {
  try {
    const scripts = await chrome.scripting.getRegisteredContentScripts({ ids: [CONSOLE_CS_ID] });
    return scripts.length > 0;
  } catch (e) {
    return false;
  }
}

// Called when the Console tab opens — sync button state and load any logs.
async function consoleOnOpen() {
  const capturing = await consoleIsCapturing();
  if (capturing) {
    const st = await chrome.storage.local.get(CONSOLE_START_KEY).catch(() => ({}));
    consoleStartTs = (st && st[CONSOLE_START_KEY]) || Date.now();
  }
  setConsoleToggleUI(capturing);
  await refreshConsoleLogs(true);
}

async function toggleConsoleCapture() {
  const capturing = await consoleIsCapturing();
  if (capturing) {
    await stopConsoleCapture();
  } else {
    await startConsoleCapture();
  }
}

async function startConsoleCapture() {
  if (!await ensureHostPermissions()) {
    showConsoleStatus(t("Se necesitan permisos de acceso a la página"), "error");
    return;
  }
  try {
    // Re-register cleanly in case a stale registration exists
    await chrome.scripting.unregisterContentScripts({ ids: [CONSOLE_CS_ID] }).catch(() => {});
    await chrome.scripting.registerContentScripts([{
      id: CONSOLE_CS_ID,
      matches: ["http://*/*", "https://*/*"],
      js: ["content/console-capture-cs.js"],
      runAt: "document_start",
      world: "MAIN",
      persistAcrossSessions: true,
    }]);

    // Inject NOW into the active tab too, so captura empieza sin esperar recarga.
    const tabId = await getActiveTabId();
    if (tabId) {
      chrome.scripting.executeScript({
        target: { tabId },
        files: ["content/console-capture-cs.js"],
        world: "MAIN",
      }).catch(() => {});
    }

    consoleStartTs = Date.now();
    consoleLastTs = 0;
    chrome.storage.local.set({ [CONSOLE_START_KEY]: consoleStartTs }).catch(() => {});
    setConsoleToggleUI(true);
    refreshConsoleLogs(true);
    getActiveTabId().then((tid) => { if (tid) chrome.runtime.sendMessage({ type: "widget-refresh", tabId: tid }).catch(() => {}); });
      showConsoleStatus(t("Captura activa. Recarga la página para capturarla desde el inicio"), "success");
  } catch (e) {
    showConsoleStatus("Error: " + e.message, "error");
  }
}

async function stopConsoleCapture() {
  await chrome.scripting.unregisterContentScripts({ ids: [CONSOLE_CS_ID] }).catch(() => {});
  chrome.storage.local.remove(CONSOLE_START_KEY).catch(() => {});
  setConsoleToggleUI(false);
  refreshConsoleLogs(true);
  getActiveTabId().then((tid) => { if (tid) chrome.runtime.sendMessage({ type: "widget-refresh", tabId: tid }).catch(() => {}); });
  showConsoleStatus(t("Captura detenida"), "success");
}

const CONSOLE_LEVEL_LABEL = { log: "LOG", info: "INFO", warn: "WARN", error: "ERROR", debug: "DEBUG" };

// Read the captured logs from the page's sessionStorage and render them.
async function refreshConsoleLogs(silent) {
  const tabId = await getActiveTabId();
  if (!tabId) {
    if (!silent) showConsoleStatus(t("No se pudo acceder a la pestaña"), "error");
    return;
  }
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url || !tab.url.startsWith("http")) {
      if (!silent) showConsoleStatus(t("Esta pestaña no es una página web"), "error");
      return;
    }
    consoleHostname = new URL(tab.url).hostname;

    const [res] = await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      args: [CONSOLE_STORAGE_KEY],
      func: (key) => {
        try { return sessionStorage.getItem(key) || "[]"; }
        catch (e) { return "[]"; }
      },
    });

    let logs = [];
    try { logs = JSON.parse((res && res.result) || "[]"); } catch (e) { logs = []; }
    if (!Array.isArray(logs)) logs = [];

    renderConsoleLogs(logs);
  } catch (e) {
    if (!silent) showConsoleStatus("Error: " + e.message, "error");
  }
}

function renderConsoleLogs(logs) {
  renderConsoleLive(logs);
  if (!logs.length) {
    consoleLogsText = "";
    conPreview.value = "";
    conPreview.classList.add("hidden");
    conMeta.classList.add("hidden");
    conEmpty.classList.toggle("hidden", consoleCapturing);
    return;
  }

  const lines = logs.map((e) => {
    const hora = new Date(e.ts || Date.now()).toLocaleTimeString(AC_LOCALE, { hour12: false });
    const lvl = CONSOLE_LEVEL_LABEL[e.level] || (e.level || "LOG").toUpperCase();
    return "[" + hora + "] [" + lvl + "] " + (e.text || "");
  });

  const texto = lines.join("\n");
  if (texto !== consoleLogsText) {
    const alFinal = conPreview.scrollTop + conPreview.clientHeight >= conPreview.scrollHeight - 4;
    consoleLogsText = texto;
    conPreview.value = texto;
    if (alFinal) conPreview.scrollTop = conPreview.scrollHeight;
  }
  conCount.textContent = logs.length === 1 ? t("1 mensaje") : t("{n} mensajes", { n: logs.length });

  conPreview.classList.remove("hidden");
  conMeta.classList.remove("hidden");
  conEmpty.classList.add("hidden");
}

async function copyConsole() {
  if (!consoleLogsText) { showConsoleStatus(t("No hay logs capturados"), "error"); return; }
  try {
    await navigator.clipboard.writeText(consoleLogsText);
    showConsoleStatus(t("Logs copiados al portapapeles"), "success");
  } catch (e) {
    showConsoleStatus(t("No se pudo copiar al portapapeles"), "error");
  }
}

function downloadConsole() {
  if (!consoleLogsText) { showConsoleStatus(t("No hay logs capturados"), "error"); return; }
  const blob = new Blob([consoleLogsText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "consola-" + (consoleHostname || "pagina") + ".txt";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  showConsoleStatus(t("Descarga iniciada"), "success");
}

async function clearConsole() {
  const tabId = await getActiveTabId();
  if (!tabId) { showConsoleStatus(t("No se pudo acceder a la pestaña"), "error"); return; }
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      args: [CONSOLE_STORAGE_KEY],
      func: (key) => {
        try { sessionStorage.removeItem(key); } catch (e) {}
      },
    });
    renderConsoleLogs([]);
    showConsoleStatus(t("Logs limpiados"), "success");
  } catch (e) {
    showConsoleStatus("Error: " + e.message, "error");
  }
}

// =============================================
// DEBUG (dataLayer en vivo)
// =============================================
// Los pushes los guarda el service worker (ver background.js), así que siguen
// ahí aunque se cierre el popup o la web cambie de página o de dominio. La vista
// pregunta cada poco y solo repinta si ha cambiado algo (st.v). Como el modo de
// vista previa de GTM, lo más reciente va arriba: la última página primero y, dentro
// de cada una, el último push primero. Cada página es un paso numerado.

const dlvInicio = document.getElementById("dlvInicio");
const dlvEmpezarBtn = document.getElementById("dlvEmpezarBtn");
const dlvSesion = document.getElementById("dlvSesion");
const dlvPunto = document.getElementById("dlvPunto");
const dlvRecTexto = document.getElementById("dlvRecTexto");
const dlvToggleBtn = document.getElementById("dlvToggleBtn");
const dlvCopyBtn = document.getElementById("dlvCopyBtn");
const dlvClearBtn = document.getElementById("dlvClearBtn");
const dlvFiltro = document.getElementById("dlvFiltro");
const dlvGtm = document.getElementById("dlvGtm");
const dlvLista = document.getElementById("dlvLista");
const dlvVacio = document.getElementById("dlvVacio");
const dlvStatus = document.getElementById("dlvStatus");
const tabDataLayerEl = document.getElementById("tabDataLayer");
let dlvSt = null, dlvTab = null, dlvTimer = null, dlvPrimera = true;
const dlvAbiertos = new Set();
const dlvJsonAbiertos = new Set();

function dlvAviso(msg, tipo) {
  dlvStatus.textContent = msg;
  dlvStatus.className = "con-status " + tipo;
  dlvStatus.classList.remove("hidden");
  setTimeout(() => dlvStatus.classList.add("hidden"), 3500);
}

// Nombre del push: el event, o el comando de gtag (gtag mete un arguments, que llega como array)
function dlvNombre(d) {
  if (Array.isArray(d)) {
    if (d[0] === "event" && typeof d[1] === "string") return d[1];
    return "gtag " + String(d[0]) + (typeof d[1] === "string" ? " " + d[1] : "");
  }
  if (d && typeof d === "object" && typeof d.event === "string") return d.event;
  return t("push sin event");
}

// Los parámetros del push: el objeto en un push normal, el tercer argumento en gtag('event')
function dlvParams(d) {
  if (Array.isArray(d)) return d[0] === "event" && d[2] && typeof d[2] === "object" ? d[2] : null;
  return d && typeof d === "object" ? d : null;
}

function dlvEcommerce(d) {
  var p = dlvParams(d);
  if (!p) return null;
  if (p.ecommerce && typeof p.ecommerce === "object") return p.ecommerce;
  return Array.isArray(d) ? p : null;
}

function dlvResumen(d) {
  var ec = dlvEcommerce(d);
  if (!ec) return "";
  var partes = [];
  if (ec.value != null) partes.push(ec.value + (ec.currency ? " " + ec.currency : ""));
  if (Array.isArray(ec.items)) partes.push(ec.items.length === 1 ? t("1 producto") : t("{n} productos", { n: ec.items.length }));
  if (ec.transaction_id) partes.push(String(ec.transaction_id));
  return partes.join(", ");
}

// gtag('config'|'set'|'js'|'consent') y gtm.*: lo que no es un evento de negocio
function dlvEsRuido(nombre, d) {
  return /^gtm\./.test(nombre) || (Array.isArray(d) && d[0] !== "event");
}

function dlvHora(ts, seg) {
  return new Date(ts).toLocaleTimeString(AC_LOCALE, seg ? { hour12: false } : { hour12: false, hour: "2-digit", minute: "2-digit" });
}

function dlvRuta(url) {
  try { var u = new URL(url); return { ruta: (u.pathname + u.search) || "/", host: u.hostname }; }
  catch (e) { return { ruta: url, host: "" }; }
}

function dlvValor(v) {
  if (v === null) return "null";
  if (typeof v === "object") { try { return JSON.stringify(v); } catch (e) { return String(v); } }
  return String(v);
}

// Claves con la ruta que se escribiría en una variable de capa de datos de GTM
// (ecommerce.value). Las listas de productos van aparte, en tabla.
function dlvAplanar(obj, prefijo, filas, listas, prof) {
  Object.keys(obj).forEach(function (k) {
    if (!prefijo && (k === "event" || k === "gtm.uniqueEventId")) return;
    var v = obj[k], ruta = prefijo ? prefijo + "." + k : k;
    if (Array.isArray(v) && v.length && v.every(function (x) { return x && typeof x === "object" && !Array.isArray(x); })) {
      listas.push({ ruta: ruta, filas: v });
    } else if (v && typeof v === "object" && !Array.isArray(v) && prof < 2 && Object.keys(v).length) {
      dlvAplanar(v, ruta, filas, listas, prof + 1);
    } else {
      filas.push([ruta, dlvValor(v)]);
    }
  });
}

function dlvTablaItems(lista) {
  var frag = document.createDocumentFragment();
  var tit = document.createElement("p");
  tit.className = "dlv-items-tit";
  tit.textContent = lista.ruta + " (" + lista.filas.length + ")";
  frag.appendChild(tit);
  var preferidas = ["item_id", "item_name", "price", "quantity"];
  var todas = [];
  lista.filas.forEach(function (it) { Object.keys(it).forEach(function (k) { if (todas.indexOf(k) === -1) todas.push(k); }); });
  var cols = preferidas.filter(function (k) { return todas.indexOf(k) !== -1; });
  if (!cols.length) cols = todas.slice(0, 3);
  if (!cols.length) { tit.textContent += ", " + t("sin datos"); return frag; }
  var tabla = document.createElement("table");
  tabla.className = "dlv-items";
  var cab = tabla.insertRow();
  cols.forEach(function (c) { var th = document.createElement("th"); th.textContent = c; cab.appendChild(th); });
  lista.filas.slice(0, 50).forEach(function (it) {
    var tr = tabla.insertRow();
    cols.forEach(function (c) {
      var td = tr.insertCell();
      td.textContent = it[c] == null ? "" : dlvValor(it[c]);
      td.title = td.textContent;
    });
  });
  frag.appendChild(tabla);
  return frag;
}

function dlvDetalle(ps) {
  var det = document.createElement("div");
  det.className = "dlv-det";
  var d = ps.datos, filas = [], listas = [];
  if (Array.isArray(d)) {
    filas.push(["gtag", d.slice(0, 2).map(dlvValor).join(", ")]);
    if (d[2] && typeof d[2] === "object") dlvAplanar(d[2], "", filas, listas, 0);
  } else if (d && typeof d === "object") {
    dlvAplanar(d, "", filas, listas, 0);
  } else {
    filas.push(["valor", dlvValor(d)]);
  }
  if (filas.length) {
    var dl = document.createElement("dl");
    dl.className = "dlv-kv";
    filas.slice(0, 80).forEach(function (f) {
      var dt = document.createElement("dt"), dd = document.createElement("dd");
      dt.textContent = f[0]; dd.textContent = f[1];
      dl.appendChild(dt); dl.appendChild(dd);
    });
    det.appendChild(dl);
  }
  listas.forEach(function (l) { det.appendChild(dlvTablaItems(l)); });
  var jd = document.createElement("details");
  jd.className = "dlv-json-d";
  if (dlvJsonAbiertos.has(ps.n)) jd.open = true;
  var js = document.createElement("summary");
  js.textContent = t("Ver JSON");
  var pre = document.createElement("pre");
  pre.className = "dlv-json";
  pre.textContent = JSON.stringify(d, null, 2);
  jd.appendChild(js); jd.appendChild(pre);
  jd.addEventListener("toggle", function () { if (jd.open) dlvJsonAbiertos.add(ps.n); else dlvJsonAbiertos.delete(ps.n); });
  det.appendChild(jd);
  return det;
}

// En el popup se desplaza el documento; en el panel de DevTools, la propia pestaña
function dlvScroller() { return IS_PANEL ? tabDataLayerEl : document.scrollingElement; }

function dlvPintarEstado() {
  var st = dlvSt;
  var paginas = (st && st.paginas) || [];
  var total = paginas.reduce(function (n, p) { return n + p.pushes.length; }, 0);
  var grabando = !!(st && st.active);
  dlvInicio.classList.toggle("hidden", grabando || total > 0);
  dlvSesion.classList.toggle("hidden", !grabando && !total);
  dlvPunto.classList.toggle("rc-punto-off", !grabando);
  dlvToggleBtn.textContent = grabando ? t("Detener") : t("Grabar de nuevo");
  var ultima = paginas[paginas.length - 1];
  var sitio = ultima ? dlvRuta(ultima.url).host : t("esta pestaña");
  var cuenta = total === 1 ? t("1 push") : t("{n} pushes", { n: total });
  var txt = grabando ? t("Grabando en {sitio}", { sitio: sitio }) : t("Grabación parada");
  var extra = cuenta;
  if (grabando && st.inicio) {
    var s = Math.max(0, Math.floor((Date.now() - st.inicio) / 1000));
    extra = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0") + ", " + cuenta;
  }
  dlvRecTexto.textContent = txt + " ";
  var em = document.createElement("em");
  em.textContent = extra;
  dlvRecTexto.appendChild(em);
  return total;
}

function dlvPintar() {
  var total = dlvPintarEstado();
  var paginas = (dlvSt && dlvSt.paginas) || [];
  // Varios términos separados por comas valen como "o" (page_view, purchase), igual
  // que el buscador que la extensión pone en Tag Assistant
  var terminos = (dlvFiltro.value || "").toLowerCase().split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  var verGtm = dlvGtm.checked;
  var sc = dlvScroller();
  var arriba = sc ? sc.scrollTop : 0;
  var altoAntes = sc ? sc.scrollHeight : 0;

  dlvLista.innerHTML = "";
  var visibles = 0;
  for (var idx = paginas.length - 1; idx >= 0; idx--) (function (pag, idx) {
    var filas = pag.pushes.slice().reverse().filter(function (ps) {
      var nom = dlvNombre(ps.datos);
      if (!verGtm && /^gtm\./.test(nom)) return false;
      if (!terminos.length) return true;
      var n = nom.toLowerCase(), txt = null;
      return terminos.some(function (f) {
        if (n.indexOf(f) !== -1) return true;
        if (txt === null) txt = JSON.stringify(ps.datos).toLowerCase();
        return txt.indexOf(f) !== -1;
      });
    });
    if (!filas.length) return;
    visibles += filas.length;
    var r = dlvRuta(pag.url);
    var paso = document.createElement("section");
    paso.className = "dlv-paso";
    var num = document.createElement("span");
    num.className = "rc-num";
    num.textContent = String(idx + 1);
    var cab = document.createElement("div");
    cab.className = "dlv-paso-cab";
    cab.title = pag.url;
    var ruta = document.createElement("span");
    ruta.className = "dlv-ruta";
    ruta.textContent = r.ruta;
    var host = document.createElement("span");
    host.className = "dlv-host";
    host.textContent = r.host + ", " + dlvHora(pag.ts);
    cab.appendChild(ruta); cab.appendChild(host);
    var caja = document.createElement("div");
    caja.className = "dlv-eventos";
    filas.forEach(function (ps) {
      var nom = dlvNombre(ps.datos);
      var det = document.createElement("details");
      det.className = "dlv-push" + (dlvEsRuido(nom, ps.datos) ? " dlv-ruido" : "") + (nom === "purchase" ? " dlv-compra" : "");
      det.dataset.n = ps.n;
      var sum = document.createElement("summary");
      [["dlv-ev", nom], ["dlv-res", dlvResumen(ps.datos)], ["dlv-hora", dlvHora(ps.ts, true)]].forEach(function (c) {
        var sp = document.createElement("span");
        sp.className = c[0]; sp.textContent = c[1];
        sum.appendChild(sp);
      });
      det.appendChild(sum);
      // El detalle se construye al abrir: con cientos de pushes, pintar todos los JSON pesa
      var pintar = function () { if (!det.querySelector(".dlv-det")) det.appendChild(dlvDetalle(ps)); };
      if (dlvAbiertos.has(ps.n)) { det.open = true; pintar(); }
      det.addEventListener("toggle", function () {
        if (det.open) { dlvAbiertos.add(ps.n); pintar(); } else dlvAbiertos.delete(ps.n);
      });
      caja.appendChild(det);
    });
    paso.appendChild(num); paso.appendChild(cab); paso.appendChild(caja);
    dlvLista.appendChild(paso);
  })(paginas[idx], idx);

  var grabando = !!(dlvSt && dlvSt.active);
  dlvVacio.classList.toggle("hidden", visibles > 0);
  dlvVacio.textContent = total && !visibles
    ? t("Ningún push coincide con el filtro.")
    : t("Grabando. Navega por la web y los pushes irán apareciendo aquí, los más nuevos arriba.");
  if (!grabando && !total) dlvVacio.classList.add("hidden");

  // Lo nuevo entra por arriba: arriba del todo se ve al llegar; si estabas más abajo
  // leyendo un push, se compensa lo que ha crecido para que no se mueva
  if (sc) sc.scrollTop = arriba < 8 ? 0 : arriba + (sc.scrollHeight - altoAntes);
  if (visibles) dlvPrimera = false;
}

async function dlvLeer() {
  if (!dlvTab) return;
  var r = await chrome.runtime.sendMessage({ type: "dl-get", tabId: dlvTab, v: dlvSt ? dlvSt.v : -1 }).catch(function () { return null; });
  if (!r) return;
  if (r.igual) { if (dlvSt && dlvSt.active) dlvPintarEstado(); return; }
  dlvSt = r;
  dlvPintar();
}

function dlvSondear() {
  clearInterval(dlvTimer);
  dlvTimer = setInterval(function () {
    if (!tabDataLayerEl || tabDataLayerEl.classList.contains("hidden")) { clearInterval(dlvTimer); dlvTimer = null; return; }
    dlvLeer();
  }, 800);
}

async function dlvAbrir() {
  dlvTab = await getActiveTabId();
  dlvSt = null;
  dlvPrimera = true;
  await dlvLeer();
  if (!dlvSt) dlvPintar();
  dlvSondear();
}

async function dlvAlternar() {
  if (!dlvTab) dlvTab = await getActiveTabId();
  if (!dlvTab) { dlvAviso(t("No se pudo acceder a la pestaña"), "error"); return; }
  if (dlvSt && dlvSt.active) {
    await chrome.runtime.sendMessage({ type: "dl-stop", tabId: dlvTab }).catch(function () {});
  } else {
    // Dentro del clic: pedir el permiso aquí no cierra el popup
    if (!await ensureHostPermissions()) { dlvAviso(t("Se necesitan permisos de acceso a la página"), "error"); return; }
    dlvAbiertos.clear(); dlvJsonAbiertos.clear(); dlvPrimera = true;
    await chrome.runtime.sendMessage({ type: "dl-start", tabId: dlvTab }).catch(function () {});
  }
  dlvSt = null;
  await dlvLeer();
  dlvSondear();
}

async function dlvCopiar() {
  var paginas = (dlvSt && dlvSt.paginas) || [];
  if (!paginas.length) { dlvAviso(t("No hay pushes grabados"), "error"); return; }
  var salida = paginas.map(function (p) {
    return { url: p.url, pushes: p.pushes.map(function (ps) { return ps.datos; }) };
  });
  try {
    await navigator.clipboard.writeText(JSON.stringify(salida, null, 2));
    dlvAviso(t("Pushes copiados en JSON"), "success");
  } catch (e) { dlvAviso(t("No se pudo copiar al portapapeles"), "error"); }
}

async function dlvVaciar() {
  if (!dlvTab) return;
  await chrome.runtime.sendMessage({ type: "dl-clear", tabId: dlvTab }).catch(function () {});
  dlvAbiertos.clear(); dlvJsonAbiertos.clear(); dlvPrimera = true;
  dlvSt = null;
  await dlvLeer();
}

// Debug tiene dos pestañas: los pushes en vivo y lanzar uno (el generador de eventos)
var dbgSub = "vivo";
function dbgMostrar(cual) {
  dbgSub = cual === "lanzar" ? "lanzar" : "vivo";
  document.querySelectorAll(".dbg-tabs .cm-tab").forEach(function (b) {
    var on = b.dataset.dbgtab === dbgSub;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-selected", String(on));
  });
  document.getElementById("dbgVivo").classList.toggle("hidden", dbgSub !== "vivo");
  document.getElementById("dbgLanzar").classList.toggle("hidden", dbgSub !== "lanzar");
  if (dbgSub === "vivo") dlvAbrir(); else evEnsureInit();
}
document.querySelectorAll(".dbg-tabs .cm-tab").forEach(function (b) {
  b.addEventListener("click", function () { dbgMostrar(b.dataset.dbgtab); });
});

if (dlvEmpezarBtn) dlvEmpezarBtn.addEventListener("click", dlvAlternar);
if (dlvToggleBtn) dlvToggleBtn.addEventListener("click", dlvAlternar);
if (dlvCopyBtn) dlvCopyBtn.addEventListener("click", dlvCopiar);
if (dlvClearBtn) dlvClearBtn.addEventListener("click", dlvVaciar);
if (dlvFiltro) dlvFiltro.addEventListener("input", dlvPintar);
if (dlvGtm) dlvGtm.addEventListener("change", dlvPintar);

if (conToggleBtn) conToggleBtn.addEventListener("click", toggleConsoleCapture);
if (conRefreshBtn) conRefreshBtn.addEventListener("click", () => refreshConsoleLogs(false));
if (conCopyBtn) conCopyBtn.addEventListener("click", copyConsole);
if (conDownloadBtn) conDownloadBtn.addEventListener("click", downloadConsole);
if (conClearBtn) conClearBtn.addEventListener("click", clearConsole);


// =============================================
// EVENTOS GA4 — Generador de dataLayer.push
// =============================================
// Esquemas declarativos (mismo patrón que CONSENT_AUDIT_RULES): para añadir un
// evento nuevo basta con añadir un objeto a DL_EVENT_SCHEMAS. Basado en la
// guía oficial de ecommerce de GA4/GTM (developers.google.com/analytics): funnel completo, parámetros
// requeridos por evento y el convenio de limpiar con { ecommerce: null }.

const DL_DOCS_BASE = "https://developers.google.com/analytics/devguides/collection/ga4/reference/events?hl=es#";

const DL_ITEM_FIELDS = [
  { key: "item_id", required: true, example: "SKU_123" },
  { key: "item_name", required: true, example: t("Camiseta básica") },
  { key: "price", type: "number", example: 19.99 },
  { key: "quantity", type: "number", example: 1 },
  { key: "item_brand", example: t("MiMarca") },
  { key: "item_category", example: t("Ropa") },
  { key: "item_variant", example: t("Talla M") },
  { key: "discount", type: "number", example: 0 },
];

const DL_EVENT_SCHEMAS = [
  // --- Funnel ecommerce (GA4 estándar) ---
  { id: "view_item_list", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "item_list_id", example: "related_products" },
      { key: "item_list_name", example: t("Productos relacionados") },
    ] },
  { id: "select_item", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "item_list_id", example: "related_products" },
      { key: "item_list_name", example: t("Productos relacionados") },
    ] },
  { id: "view_item", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "currency", required: true, example: "EUR" },
      { key: "value", required: true, type: "number", example: 19.99 },
    ] },
  { id: "add_to_cart", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "currency", required: true, example: "EUR" },
      { key: "value", required: true, type: "number", example: 19.99 },
    ] },
  { id: "remove_from_cart", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "currency", required: true, example: "EUR" },
      { key: "value", required: true, type: "number", example: 19.99 },
    ] },
  { id: "view_cart", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "currency", required: true, example: "EUR" },
      { key: "value", required: true, type: "number", example: 39.98 },
    ] },
  { id: "begin_checkout", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "currency", required: true, example: "EUR" },
      { key: "value", required: true, type: "number", example: 39.98 },
      { key: "coupon", example: t("VERANO10") },
    ] },
  { id: "add_shipping_info", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "currency", required: true, example: "EUR" },
      { key: "value", required: true, type: "number", example: 39.98 },
      { key: "coupon", example: t("VERANO10") },
      { key: "shipping_tier", example: t("Estándar") },
    ] },
  { id: "add_payment_info", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "currency", required: true, example: "EUR" },
      { key: "value", required: true, type: "number", example: 39.98 },
      { key: "coupon", example: t("VERANO10") },
      { key: "payment_type", example: t("Tarjeta") },
    ] },
  { id: "purchase", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "transaction_id", required: true, example: "T_10001" },
      { key: "currency", required: true, example: "EUR" },
      { key: "value", required: true, type: "number", example: 44.97 },
      { key: "tax", type: "number", example: 7.80 },
      { key: "shipping", type: "number", example: 4.99 },
      { key: "coupon", example: t("VERANO10") },
    ] },
  { id: "refund", group: "Funnel ecommerce", ecommerce: true, items: true,
    fields: [
      { key: "transaction_id", required: true, example: "T_10001" },
      { key: "currency", example: "EUR" },
      { key: "value", type: "number", example: 44.97 },
    ] },
  // --- Otros eventos recomendados ---
  { id: "generate_lead", group: "Otros eventos", ecommerce: false,
    fields: [
      { key: "currency", example: "EUR" },
      { key: "value", type: "number", example: 99 },
    ] },
  { id: "login", group: "Otros eventos", ecommerce: false,
    fields: [ { key: "method", example: "Google" } ] },
  { id: "sign_up", group: "Otros eventos", ecommerce: false,
    fields: [ { key: "method", example: "Email" } ] },
  { id: "search", group: "Otros eventos", ecommerce: false,
    fields: [ { key: "search_term", required: true, example: "zapatillas running" } ] },
  { id: "evento_custom", group: "Otros eventos", ecommerce: false, custom: true,
    docs: "https://support.google.com/analytics/answer/12229021?hl=es",
    fields: [ { key: "event", label: t("Nombre del evento"), required: true, example: t("mi_evento") } ] },
];

const evSelect = document.getElementById("evSelect");
const evDocsLink = document.getElementById("evDocsLink");
const evFieldsEl = document.getElementById("evFields");
const evItemBlock = document.getElementById("evItemBlock");
const evItemFieldsEl = document.getElementById("evItemFields");
const evSnippet = document.getElementById("evSnippet");
const evCopyBtn = document.getElementById("evCopyBtn");
const evPushBtn = document.getElementById("evPushBtn");
const evResetBtn = document.getElementById("evResetBtn");
const evStatusEl = document.getElementById("evStatus");

let evInitialized = false;

function showEvStatus(text, type) {
  if (!evStatusEl) return;
  evStatusEl.textContent = text;
  evStatusEl.className = "ev-status " + (type || "");
  evStatusEl.classList.remove("hidden");
  setTimeout(() => evStatusEl.classList.add("hidden"), 3000);
}

function evCurrentSchema() {
  return DL_EVENT_SCHEMAS.find((s) => s.id === evSelect.value) || null;
}

function evFieldInput(prefix, f) {
  const wrap = document.createElement("label");
  wrap.className = "ev-field";
  const name = document.createElement("span");
  name.className = "ev-field-label";
  name.textContent = (f.label || f.key) + (f.required ? " *" : "");
  const input = document.createElement("input");
  input.type = "text";
  input.id = prefix + f.key;
  input.placeholder = String(f.example);
  input.addEventListener("input", evGenerate);
  wrap.appendChild(name);
  wrap.appendChild(input);
  return wrap;
}

function evRenderFields() {
  const sch = evCurrentSchema();
  if (!sch) return;
  evFieldsEl.innerHTML = "";
  sch.fields.forEach((f) => evFieldsEl.appendChild(evFieldInput("evf_", f)));

  const wantsItems = !!(sch.ecommerce && sch.items);
  evItemBlock.classList.toggle("hidden", !wantsItems);
  if (wantsItems) {
    evItemFieldsEl.innerHTML = "";
    DL_ITEM_FIELDS.forEach((f) => evItemFieldsEl.appendChild(evFieldInput("evi_", f)));
  }

  evDocsLink.href = sch.docs || (DL_DOCS_BASE + sch.id);
  evGenerate();
}

// Lee un campo: vacío → example si es requerido, null si es opcional.
function evReadField(id, f) {
  const el = document.getElementById(id);
  const raw = el ? el.value.trim() : "";
  if (raw === "") return f.required ? f.example : null;
  if (f.type === "number") {
    const n = Number(raw.replace(",", "."));
    return isNaN(n) ? raw : n;
  }
  return raw;
}

// Serializador: objeto JS con claves sin comillas (formato snippet legible)
function evLiteral(v) {
  if (typeof v === "number") return String(v);
  return '"' + String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
}

function evObjToCode(obj, depth) {
  const pad = "  ".repeat(depth + 1);
  const end = "  ".repeat(depth);
  const parts = Object.keys(obj).map((k) => {
    const v = obj[k];
    let out;
    if (Array.isArray(v)) {
      out = "[\n" + v.map((x) => pad + "  " + evObjToCode(x, depth + 2)).join(",\n") + "\n" + pad + "]";
    } else if (v !== null && typeof v === "object") {
      out = evObjToCode(v, depth + 1);
    } else {
      out = evLiteral(v);
    }
    return pad + k + ": " + out;
  });
  return "{\n" + parts.join(",\n") + "\n" + end + "}";
}

// Construye el objeto del evento desde el formulario (fuente única para
// snippet y push — el push NUNCA evalúa texto).
function evBuildObject() {
  const sch = evCurrentSchema();
  if (!sch) return null;

  const data = {};
  sch.fields.forEach((f) => {
    const v = evReadField("evf_" + f.key, f);
    if (v !== null) data[f.key] = v;
  });

  const eventName = sch.custom ? (data.event || t("mi_evento")) : sch.id;
  if (sch.custom) delete data.event;

  let obj;
  if (sch.ecommerce) {
    const eco = Object.assign({}, data);
    if (sch.items) {
      const item = {};
      DL_ITEM_FIELDS.forEach((f) => {
        const v = evReadField("evi_" + f.key, f);
        if (v !== null) item[f.key] = v;
      });
      eco.items = [item];
    }
    obj = Object.assign({ event: eventName }, { ecommerce: eco });
  } else {
    obj = Object.assign({ event: eventName }, data);
  }
  return { obj: obj, ecommerce: !!sch.ecommerce };
}

function evGenerate() {
  const built = evBuildObject();
  if (!built) return;
  const sch = { ecommerce: built.ecommerce };
  const obj = built.obj;

  let code = "window.dataLayer = window.dataLayer || [];\n\n";
  if (sch.ecommerce) {
    code += "// " + t("Limpia el objeto ecommerce del push anterior (recomendado por Google)") + "\n";
    code += "dataLayer.push({ ecommerce: null });\n\n";
  }
  code += "dataLayer.push(" + evObjToCode(obj, 0) + ");";
  evSnippet.value = code;
}

function evEnsureInit() {
  if (evInitialized) return;
  evInitialized = true;

  // Select agrupado por categoría
  const groups = {};
  DL_EVENT_SCHEMAS.forEach((s) => {
    (groups[s.group] = groups[s.group] || []).push(s);
  });
  Object.keys(groups).forEach((g) => {
    const og = document.createElement("optgroup");
    og.label = t(g);
    groups[g].forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.textContent = s.custom ? t("Evento personalizado") : s.id;
      og.appendChild(opt);
    });
    evSelect.appendChild(og);
  });

  evSelect.addEventListener("change", evRenderFields);
  evRenderFields();
}

async function evPushToPage() {
  // Empuja el OBJETO construido desde el formulario — dato estructurado,
  // sin evaluación de código (cumple la política de la Web Store).
  const built = evBuildObject();
  if (!built) return;
  if (!await ensureHostPermissions()) {
    showEvStatus(t("Se necesitan permisos de acceso a la página"), "error");
    return;
  }
  const tabId = await getActiveTabId();
  if (!tabId) { showEvStatus(t("No se pudo acceder a la pestaña"), "error"); return; }
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (payload) => {
        window.dataLayer = window.dataLayer || [];
        if (payload.ecommerce) window.dataLayer.push({ ecommerce: null });
        window.dataLayer.push(payload.obj);
        console.log("%c[Eventos GA4]%c dataLayer.push \u2192",
          "background:#2563eb;color:#fff;padding:2px 6px;border-radius:3px;font-weight:bold", "color:#60a5fa", payload.obj);
      },
      args: [built],
      world: "MAIN",
    });
    showEvStatus(t("Push ejecutado (valores del formulario)"), "success");
  } catch (e) {
    showEvStatus("Error: " + e.message, "error");
  }
}

if (evCopyBtn) evCopyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(evSnippet.value);
    showEvStatus(t("Snippet copiado al portapapeles"), "success");
  } catch (e) {
    showEvStatus(t("No se pudo copiar"), "error");
  }
});
if (evPushBtn) evPushBtn.addEventListener("click", evPushToPage);
if (evResetBtn) evResetBtn.addEventListener("click", () => {
  document.querySelectorAll("#dbgLanzar input").forEach((i) => { i.value = ""; });
  evGenerate();
  showEvStatus(t("Campos limpiados"), "success");
});

// =============================================
// CAPTURA DE PÁGINA COMPLETA
// =============================================
// chrome.tabs.captureVisibleTab() solo fotografía lo visible, así que recorremos
// la página por tramos y los cosemos en un <canvas>. Todo local: la imagen nunca
// sale del navegador.
//
// Claves de robustez aprendidas a base de fallos:
//  · La ESCALA se deduce de la propia imagen capturada (img.width / innerWidth).
//    Fiarse de devicePixelRatio rompe la captura con zoom distinto de 100%.
//  · Lo que Chrome captura es el viewport COMPLETO (innerWidth/innerHeight),
//    pero el área útil excluye las barras de scroll (documentElement.clientWidth).
//  · La carga diferida se fuerza recorriendo la página ANTES de capturar, con
//    esperas reales; si no, el alto medido se queda corto.
//  · Si el documento no hace scroll (apps tipo GA4), se busca el contenedor
//    interno que sí lo hace y se recorta a su zona.

const SHOT_MAX_SEGMENTS = 60;      // tope para páginas de scroll infinito
const SHOT_SETTLE_MS = 300;        // repintado tras el scroll + cuota de captura
const SHOT_MAX_CANVAS_PX = 32000;  // alto máximo práctico de un canvas en Chrome

const quickShotBtn = document.getElementById("quickShotBtn");
const shotDownloadBtn = document.getElementById("shotDownloadBtn");
const shotOpenBtn = document.getElementById("shotOpenBtn");

let shotBlob = null;
let shotObjectUrl = null;
let shotHostname = "";
let shotBusy = false;

const SHOT_LABEL_IDLE = t("Captura de la página completa, ocultando cabeceras fijas");

// --- Caché de la última captura ---
// Se guarda en IndexedDB (admite Blobs tal cual, sin inflar a base64 como haría
// chrome.storage) para que Descargar/Abrir sigan disponibles al reabrir el popup.
const SHOT_DB = "ac-shots";
const SHOT_STORE = "shots";
let shotMeta = null;

function shotDbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHOT_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(SHOT_STORE)) req.result.createObjectStore(SHOT_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function shotDbPut(rec) {
  return shotDbOpen().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(SHOT_STORE, "readwrite");
    tx.objectStore(SHOT_STORE).put(rec, "last");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

function shotDbGet() {
  return shotDbOpen().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(SHOT_STORE, "readonly");
    const req = tx.objectStore(SHOT_STORE).get("last");
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  }));
}

// Etiquetas de los botones con el detalle de qué captura es
function shotUpdateResultLabels() {
  if (!shotMeta) return;
  const cuando = shotMeta.ts ? caRelTime(shotMeta.ts / 1000) : "";
  const desc = [shotMeta.hostname, shotMeta.width + " × " + shotMeta.height + " px", cuando]
    .filter(Boolean).join(" · ");
  if (shotDownloadBtn) shotDownloadBtn.title = t("Descargar última captura") + ". " + desc;
  if (shotOpenBtn) shotOpenBtn.title = t("Ver la última captura") + ". " + desc;
}

// Al abrir el popup, recuperar la última captura si la hay
(async function shotRestoreLast() {
  try {
    const rec = await shotDbGet();
    if (!rec || !rec.blob) return;
    shotBlob = rec.blob;
    shotHostname = rec.hostname || "";
    shotMeta = rec;
    shotShowResult(true);
    shotUpdateResultLabels();
  } catch (e) {}
})();

function shotSetBtn(label, busy, badge) {
  if (!quickShotBtn) return;
  quickShotBtn.disabled = !!busy;
  quickShotBtn.classList.toggle("is-busy", !!busy);
  quickShotBtn.title = label;
  quickShotBtn.innerHTML = '<svg class="icon icon-sm"><use href="#i-camera"/></svg><span class="hdr-txt">' + t("Captura") + '</span>' +
    (badge ? '<span class="shot-badge">' + badge + '</span>' : '');
}

function shotSetProgress(done, total) {
  shotSetBtn(t("Capturando {hecho} de {total} tramos…", { hecho: done, total }), true, done + "/" + total);
}

function shotShowResult(show) {
  if (shotDownloadBtn) shotDownloadBtn.classList.toggle("hidden", !show);
  if (shotOpenBtn) shotOpenBtn.classList.toggle("hidden", !show);
}

// ---------- Funciones que se ejecutan DENTRO de la página (world MAIN) ----------

// Mide la geometría y decide qué elemento hace scroll.
function shotMeasure() {
  const de = document.documentElement;
  const b = document.body;
  const docH = Math.max(de.scrollHeight, b ? b.scrollHeight : 0, de.clientHeight);
  const docScrolls = docH > de.clientHeight + 4;

  let el = null;
  if (!docScrolls) {
    const all = document.querySelectorAll("body *");
    let bestArea = 0;
    for (let i = 0; i < all.length; i++) {
      const cand = all[i];
      let cs;
      try { cs = getComputedStyle(cand); } catch (e) { continue; }
      if (cs.overflowY !== "auto" && cs.overflowY !== "scroll") continue;
      if (cand.scrollHeight <= cand.clientHeight + 4) continue;
      const r = cand.getBoundingClientRect();
      if (r.width < 200 || r.height < 200) continue;
      const area = r.width * r.height;
      if (area > bestArea) { bestArea = area; el = cand; }
    }
  }
  window.__acShotEl = el;

  const vw = window.innerWidth;    // lo que Chrome captura de ancho
  const vh = window.innerHeight;

  if (el) {
    const r = el.getBoundingClientRect();
    const x = Math.max(0, r.left);
    const y = Math.max(0, r.top);
    const w = Math.min(Math.min(vw, r.right) - x, el.clientWidth); // sin su barra
    const h = Math.min(vh, r.bottom) - y;
    return {
      mode: "el", viewportW: vw, viewportH: vh,
      cropX: x, cropY: y, cropW: w, cropH: h,
      step: h, scrollHeight: el.scrollHeight,
      scrollX: window.scrollX, scrollY: el.scrollTop,
    };
  }
  return {
    mode: "doc", viewportW: vw, viewportH: vh,
    cropX: 0, cropY: 0,
    cropW: de.clientWidth,          // excluye la barra de scroll vertical
    cropH: de.clientHeight,         // excluye la barra horizontal si la hay
    step: de.clientHeight,
    scrollHeight: docH,
    scrollX: window.scrollX, scrollY: window.scrollY,
  };
}

function shotScrollTo(y) {
  const el = window.__acShotEl;
  if (el) { el.scrollTop = y; return el.scrollTop; }
  window.scrollTo(0, y);
  return window.scrollY;
}

// Desactiva el scroll suave (rompería la sincronía) y guarda el estado.
function shotPrepare() {
  window.__acShot = { hidden: [], sb: document.documentElement.style.scrollBehavior };
  document.documentElement.style.scrollBehavior = "auto";
}

// Oculta cabeceras/barras flotantes. Se re-escanea en cada tramo porque muchas
// webs las activan al hacer scroll. Se usa visibility (no display) para no
// provocar reflow y que el alto de la página no cambie a mitad de captura.
function shotHideFixedNow(mode, cropH) {
  const st = window.__acShot;
  if (!st) return 0;
  const all = document.querySelectorAll("body *");
  let n = 0;
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    if (el.__acHidden) continue;
    let cs;
    try { cs = getComputedStyle(el); } catch (e) { continue; }
    const pos = cs.position;
    if (pos !== "fixed" && pos !== "sticky") continue;
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    // En un panel interno, un sticky alto es contenido congelado (columna de
    // tabla, por ejemplo): hay que conservarlo, no es una barra flotante.
    if (mode === "el" && pos === "sticky" && cropH && r.height > cropH * 0.25) continue;
    st.hidden.push([el, el.style.visibility]);
    el.__acHidden = true;
    el.style.visibility = "hidden";
    n++;
  }
  return n;
}

function shotRestore(scrollX, scrollY) {
  const st = window.__acShot;
  if (st) {
    for (let i = 0; i < st.hidden.length; i++) {
      st.hidden[i][0].style.visibility = st.hidden[i][1] || "";
      try { delete st.hidden[i][0].__acHidden; } catch (e) {}
    }
    document.documentElement.style.scrollBehavior = st.sb || "";
    delete window.__acShot;
  }
  const el = window.__acShotEl;
  if (el) { el.scrollTop = scrollY; delete window.__acShotEl; return; }
  window.scrollTo(scrollX, scrollY);
}

// ---------- Orquestación (en el popup) ----------

const shotSleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function shotRun(tabId, run) {
  const [res] = await chrome.scripting.executeScript(
    Object.assign({ target: { tabId }, world: "MAIN" }, run)
  );
  return res ? res.result : null;
}

function shotLoadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(t("No se pudo leer un tramo de la captura")));
    img.src = dataUrl;
  });
}

async function shotCaptureVisible(windowId) {
  for (let intento = 0; intento < 4; intento++) {
    try {
      return await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
    } catch (e) {
      await shotSleep(500 + intento * 250);   // cuota de captureVisibleTab
    }
  }
  throw new Error(t("Chrome bloqueó la captura por límite de frecuencia"));
}

// Recorre la página con esperas reales para disparar la carga diferida.
async function shotPrimeLazy(tabId, m) {
  const step = Math.max(300, Math.round(m.step * 0.9));
  let y = 0, guard = 0;
  while (y < m.scrollHeight && guard++ < SHOT_MAX_SEGMENTS * 2) {
    await shotRun(tabId, { func: shotScrollTo, args: [y] });
    await shotSleep(110);
    y += step;
  }
  await shotRun(tabId, { func: shotScrollTo, args: [m.scrollHeight] });
  await shotSleep(450);
  await shotRun(tabId, { func: shotScrollTo, args: [0] });
  await shotSleep(250);
}

async function captureFullPage() {
  if (shotBusy) return;
  if (!await ensureHostPermissions()) {
    showStatus(t("Se necesitan permisos de acceso a la página"), "error");
    return;
  }
  const tabId = await getActiveTabId();
  if (!tabId) { showStatus(t("No se pudo acceder a la pestaña"), "error"); return; }

  let tab;
  try { tab = await chrome.tabs.get(tabId); } catch (e) {}
  if (!tab || !tab.url || !tab.url.startsWith("http")) {
    showStatus(t("Esta pestaña no es una página web"), "error");
    return;
  }
  shotHostname = new URL(tab.url).hostname;

  shotBusy = true;
  shotShowResult(false);
  shotSetBtn(t("Preparando la página…"), true, "…");

  let m = null;
  try {
    m = await shotRun(tabId, { func: shotMeasure });
    if (!m) throw new Error(t("No se pudieron leer las medidas de la página"));

    await shotRun(tabId, { func: shotPrepare });

    // 1) Forzar carga diferida y volver a medir con el alto ya estabilizado
    if (m.scrollHeight > m.step) {
      await shotPrimeLazy(tabId, m);
      const m2 = await shotRun(tabId, { func: shotMeasure });
      if (m2 && m2.scrollHeight >= m.scrollHeight) m = m2;
      await shotRun(tabId, { func: shotPrepare });
    }

    // 2) Plan de tramos
    const segsPorAltura = Math.max(1, Math.ceil(m.scrollHeight / m.step));
    const total = Math.min(segsPorAltura, SHOT_MAX_SEGMENTS);

    let canvas = null, ctx = null, scale = 1, sx = 0, sy = 0, sw = 0, sh = 0;

    for (let i = 0; i < total; i++) {
      const realY = await shotRun(tabId, { func: shotScrollTo, args: [i * m.step] });
      await shotSleep(SHOT_SETTLE_MS);
      // Ocultamos justo antes de disparar: muchas webs activan la cabecera
      // sticky con retardo tras el scroll.
      if (i > 0) {
        await shotRun(tabId, { func: shotHideFixedNow, args: [m.mode, m.cropH] });
        await shotSleep(90);
      }

      const img = await shotLoadImage(await shotCaptureVisible(tab.windowId));

      if (!canvas) {
        // La escala real la manda la imagen, no devicePixelRatio
        scale = img.width / m.viewportW;
        sx = Math.round(m.cropX * scale);
        sy = Math.round(m.cropY * scale);
        sw = Math.round(m.cropW * scale);
        sh = Math.round(m.cropH * scale);
        canvas = document.createElement("canvas");
        canvas.width = sw;
        canvas.height = Math.min(Math.round(m.scrollHeight * scale), SHOT_MAX_CANVAS_PX);
        ctx = canvas.getContext("2d");
      }

      const dy = Math.round((realY != null ? realY : i * m.step) * scale);
      if (dy < canvas.height) ctx.drawImage(img, sx, sy, sw, sh, 0, dy, sw, sh);
      shotSetProgress(i + 1, total);
    }

    await shotRun(tabId, { func: shotRestore, args: [m.scrollX, m.scrollY] });

    shotBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (shotObjectUrl) { URL.revokeObjectURL(shotObjectUrl); shotObjectUrl = null; }
    shotMeta = {
      blob: shotBlob,
      hostname: shotHostname,
      width: canvas.width,
      height: canvas.height,
      ts: Date.now(),
      filename: shotFilename(),
    };
    try { await shotDbPut(shotMeta); } catch (e) { /* sin caché, pero la captura sirve igual */ }
    shotShowResult(true);
    shotUpdateResultLabels();

    const tam = shotBlob.size > 1048576
      ? (shotBlob.size / 1048576).toFixed(1) + " MB"
      : Math.round(shotBlob.size / 1024) + " KB";
    const recortada = total < segsPorAltura || Math.round(m.scrollHeight * scale) > SHOT_MAX_CANVAS_PX;
    showStatus(
      (recortada ? t("Captura recortada (página demasiado larga)") + " · " : t("Captura lista") + " · ") +
      canvas.width + " × " + canvas.height + " px · " + tam,
      recortada ? "error" : "success"
    );
  } catch (e) {
    showStatus("Error: " + e.message, "error");
    try {
      if (m) await shotRun(tabId, { func: shotRestore, args: [m.scrollX, m.scrollY] });
    } catch (e2) {}
  } finally {
    shotBusy = false;
    shotSetBtn(SHOT_LABEL_IDLE, false);
  }
}

function shotFilename() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return (shotHostname || "captura") + "-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
    "-" + p(d.getHours()) + p(d.getMinutes()) + ".png";
}

function shotDownload() {
  if (!shotBlob) return;
  const url = URL.createObjectURL(shotBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = (shotMeta && shotMeta.filename) || shotFilename();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showStatus(t("Descarga iniciada"), "success");
}

// Abrimos la página visor, que lee la captura de IndexedDB. Así la imagen no
// depende de una blob: URL del popup (se invalidaría al cerrarse este).
function shotOpen() {
  if (!shotBlob) return;
  chrome.tabs.create({ url: chrome.runtime.getURL("ui/shot.html") });
}

if (quickShotBtn) quickShotBtn.addEventListener("click", captureFullPage);
if (shotDownloadBtn) shotDownloadBtn.addEventListener("click", shotDownload);
if (shotOpenBtn) shotOpenBtn.addEventListener("click", shotOpen);

// =============================================
// TIME TRAVEL
// =============================================

const ttToggle = document.getElementById("ttToggle");
const ttDateInput = document.getElementById("ttDate");
const ttTimeInput = document.getElementById("ttTime");
const ttStatus = document.getElementById("ttStatus");
const ttCurrentTime = document.getElementById("ttCurrentTime");
const ttNowBtn = document.getElementById("ttNowBtn");
let ttActive = false;
let ttTimerInterval = null;

// Format date for input[type=date]
function toDateStr(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function toTimeStr(d) {
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

// Initialize date/time inputs with current time
function initTimeTravelInputs() {
  const now = new Date();
  ttDateInput.value = toDateStr(now);
  ttTimeInput.value = toTimeStr(now);
}

// Load saved time travel state
async function loadTimeTravelState() {
  try {
    const data = await chrome.storage.local.get(["timeTravelEnabled", "timeTravelTarget"]);
    if (data.timeTravelEnabled && data.timeTravelTarget) {
      ttActive = true;
      const target = new Date(data.timeTravelTarget);
      ttDateInput.value = toDateStr(target);
      ttTimeInput.value = toTimeStr(target);
      ttToggle.innerHTML = '<svg class="icon"><use href="#i-stop"/></svg><span>' + t("Desactivar") + '</span>';
      ttToggle.classList.add("btn-stop");
      ttStatus.textContent = t("Viajando en el tiempo");
      ttStatus.className = "tt-badge tt-badge-active";
      startFakeClock(data.timeTravelTarget);
    } else {
      ttActive = false;
      ttToggle.innerHTML = '<svg class="icon"><use href="#i-fast-forward"/></svg><span>' + t("Activar Time Travel") + '</span>';
      ttToggle.classList.remove("btn-stop");
      ttStatus.textContent = t("Inactivo");
      ttStatus.className = "tt-badge tt-badge-idle";
      ttCurrentTime.textContent = "";
      stopFakeClock();
    }
  } catch { /* ignore */ }
}

// Show the simulated "current time" ticking
function startFakeClock(targetTimestamp) {
  stopFakeClock();
  const offset = targetTimestamp - Date.now();
  function tick() {
    const fakeNow = new Date(Date.now() + offset);
    ttCurrentTime.textContent = fakeNow.toLocaleString(AC_LOCALE, {
      weekday: "short", year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    });
  }
  tick();
  ttTimerInterval = setInterval(tick, 1000);
}

function stopFakeClock() {
  if (ttTimerInterval) {
    clearInterval(ttTimerInterval);
    ttTimerInterval = null;
  }
}

// Activate time travel
async function activateTimeTravel() {
  if (!await ensureHostPermissions()) {
    showStatus(t("Se necesitan permisos de acceso a páginas web"), "error");
    return;
  }

  const dateVal = ttDateInput.value;
  const timeVal = ttTimeInput.value || "12:00";
  if (!dateVal) {
    showStatus(t("Selecciona una fecha"), "error");
    return;
  }

  const target = new Date(`${dateVal}T${timeVal}:00`);
  if (isNaN(target.getTime())) {
    showStatus(t("Fecha/hora inválida"), "error");
    return;
  }

  const targetTimestamp = target.getTime();

  // Save to storage (background reads this)
  await chrome.storage.local.set({
    timeTravelEnabled: true,
    timeTravelTarget: targetTimestamp,
  });

  ttActive = true;
  getActiveTabId().then((tid) => { if (tid) chrome.runtime.sendMessage({ type: "widget-refresh", tabId: tid }).catch(() => {}); });
  ttToggle.innerHTML = '<svg class="icon"><use href="#i-stop"/></svg><span>' + t("Desactivar") + '</span>';
  ttToggle.classList.add("btn-stop");
  ttStatus.textContent = t("Viajando en el tiempo");
  ttStatus.className = "tt-badge tt-badge-active";
  startFakeClock(targetTimestamp);

  // Refresh the active tab to apply
  const tabId = await getActiveTabId();
  if (tabId) {
    chrome.tabs.reload(tabId);
  }
}

// Deactivate time travel
async function deactivateTimeTravel() {
  await chrome.storage.local.set({
    timeTravelEnabled: false,
    timeTravelTarget: null,
  });

  ttActive = false;
  getActiveTabId().then((tid) => { if (tid) chrome.runtime.sendMessage({ type: "widget-refresh", tabId: tid }).catch(() => {}); });
  ttToggle.innerHTML = '<svg class="icon"><use href="#i-fast-forward"/></svg><span>' + t("Activar Time Travel") + '</span>';
  ttToggle.classList.remove("btn-stop");
  ttStatus.textContent = t("Inactivo");
  ttStatus.className = "tt-badge tt-badge-idle";
  ttCurrentTime.textContent = "";
  stopFakeClock();

  // Remove home warning if present
  const ttHomeWarning = document.getElementById("homeTtWarning");
  if (ttHomeWarning) ttHomeWarning.remove();

  // Refresh the active tab to remove override
  const tabId = await getActiveTabId();
  if (tabId) {
    chrome.tabs.reload(tabId);
  }
}

// Get current tab
async function getActiveTabId() {
  if (IS_PANEL && chrome.devtools?.inspectedWindow?.tabId) {
    return chrome.devtools.inspectedWindow.tabId;
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id || null;
}

// Toggle button
ttToggle.addEventListener("click", () => {
  if (ttActive) {
    deactivateTimeTravel();
  } else {
    activateTimeTravel();
  }
});

// "Now" button — reset to current real time
ttNowBtn.addEventListener("click", () => {
  const now = new Date();
  ttDateInput.value = toDateStr(now);
  ttTimeInput.value = toTimeStr(now);
});

// Info popover toggle
const ttInfoBtn = document.getElementById("ttInfoBtn");
const ttInfoPopover = document.getElementById("ttInfoPopover");
if (ttInfoBtn && ttInfoPopover) {
  ttInfoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = ttInfoPopover.classList.toggle("hidden");
    ttInfoBtn.setAttribute("aria-expanded", String(!open));
  });
  document.addEventListener("click", (e) => {
    if (ttInfoPopover.classList.contains("hidden")) return;
    if (ttInfoPopover.contains(e.target) || ttInfoBtn.contains(e.target)) return;
    ttInfoPopover.classList.add("hidden");
    ttInfoBtn.setAttribute("aria-expanded", "false");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !ttInfoPopover.classList.contains("hidden")) {
      ttInfoPopover.classList.add("hidden");
      ttInfoBtn.setAttribute("aria-expanded", "false");
    }
  });
}

// Init
initTimeTravelInputs();
loadTimeTravelState();

// =============================================
// CACHE
// =============================================

const cacheClearBtn = document.getElementById("cacheClearBtn");
const cacheStatusEl = document.getElementById("cacheStatus");
const cacheSiteBadge = document.getElementById("cacheSiteBadge");

function showCacheStatus(text, type) {
  cacheStatusEl.textContent = text;
  cacheStatusEl.className = "cache-status cache-status-" + type;
  cacheStatusEl.classList.remove("hidden");
  setTimeout(() => cacheStatusEl.classList.add("hidden"), 3000);
}

// Show current site hostname in the badge
async function updateCacheSiteBadge() {
  try {
    const tabId = await getActiveTabId();
    if (!tabId) return;
    const tabObj = await chrome.tabs.get(tabId);
    const url = tabObj?.url;
    if (url) {
      const host = new URL(url).hostname;
      cacheSiteBadge.textContent = host;
    }
  } catch (e) {}
}

// Clear site data (only current site) and reload, optionally adding refreshCache=now
async function clearSiteData() {
  if (!await ensureHostPermissions()) {
    showCacheStatus(t("Se necesitan permisos de acceso a la página"), "error");
    return;
  }

  const doCookies = document.getElementById("cacheClearCookies").checked;
  const doStorage = document.getElementById("cacheClearStorage").checked;
  const doCache = document.getElementById("cacheClearCache").checked;
  const doSW = document.getElementById("cacheClearServiceWorkers").checked;

  if (!doCookies && !doStorage && !doCache && !doSW) {
    showCacheStatus(t("Selecciona al menos una opción"), "error");
    return;
  }

  try {
    const tabId = await getActiveTabId();
    if (!tabId) { showCacheStatus(t("No se pudo obtener la pestaña"), "error"); return; }

    const tabObj = await chrome.tabs.get(tabId);
    const url = tabObj?.url;
    if (!url) { showCacheStatus(t("No se pudo obtener la URL"), "error"); return; }

    const origin = new URL(url).origin;

    // Run all clears in parallel — sequential awaits made the reload feel laggy.
    const tasks = [];

    // In-page clear: document.cookie + localStorage/sessionStorage
    if (doCookies || doStorage) {
      tasks.push(chrome.scripting.executeScript({
        target: { tabId },
        func: (clearCookies, clearStorage) => {
          if (clearStorage) {
            try { localStorage.clear(); } catch (e) {}
            try { sessionStorage.clear(); } catch (e) {}
          }
          if (clearCookies) {
            document.cookie.split(";").forEach((c) => {
              const name = c.split("=")[0].trim();
              if (!name) return;
              const paths = [location.pathname, "/"];
              const domains = [location.hostname, "." + location.hostname];
              paths.forEach((p) => {
                document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=" + p;
                domains.forEach((d) => {
                  document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=" + p + ";domain=" + d;
                });
              });
            });
          }
        },
        args: [doCookies, doStorage],
        world: "MAIN",
      }).catch(() => {}));
    }

    // browsingData scoped to origin (fast)
    const originScoped = {};
    if (doStorage) { originScoped.localStorage = true; originScoped.indexedDB = true; }
    if (doSW) { originScoped.serviceWorkers = true; originScoped.cacheStorage = true; }
    // Cache Storage sí admite filtro por origen: nunca en el borrado global de abajo,
    // que se llevaría los datos offline de todas las webs (PWAs incluidas)
    if (doCache) { originScoped.cacheStorage = true; }
    if (doCookies) { originScoped.cookies = true; }
    if (Object.keys(originScoped).length > 0) {
      tasks.push(chrome.browsingData.remove({ origins: [origin] }, originScoped).catch(() => {}));
    }

    // HTTP cache (no per-origin filter in the API). Limit to the last hour
    // so it's fast — large global cache clears can take 10-30s.
    if (doCache) {
      const sinceOneHour = Date.now() - 60 * 60 * 1000;
      tasks.push(chrome.browsingData.remove({ since: sinceOneHour }, { cache: true }).catch(() => {}));
    }

    await Promise.all(tasks);
    chrome.tabs.reload(tabId, { bypassCache: true });

    const items = [];
    if (doCookies) items.push("cookies");
    if (doStorage) items.push("storage");
    if (doCache) items.push("cache");
    if (doSW) items.push("SW");
    showCacheStatus(t("Aplicado: {lista}", { lista: items.join(", ") }), "success");
  } catch (e) {
    showCacheStatus("Error: " + e.message, "error");
  }
}

cacheClearBtn.addEventListener("click", clearSiteData);

// =============================================
// CONSENT MODE
// =============================================

const CONSENT_TYPES = [
  { key: "ad_storage", label: "ad_storage", gcd: true },
  { key: "analytics_storage", label: "analytics_storage", gcd: true },
  { key: "ad_user_data", label: "ad_user_data", gcd: true },
  { key: "ad_personalization", label: "ad_personalization", gcd: true },
  { key: "personalization_storage", label: "personalization_storage", gcd: false },
  { key: "functionality_storage", label: "functionality_storage", gcd: false },
  { key: "security_storage", label: "security_storage", gcd: false },
];

// GCD character meanings
const GCD_CHARS = {
  l: { label: t("No configurado"), cls: "muted" },
  p: { label: t("Denegado (default, sin update)"), cls: "denied" },
  q: { label: t("Denegado \u2192 Denegado (sin cambio)"), cls: "denied" },
  t: { label: t("Permitido (default, sin update)"), cls: "granted" },
  r: { label: t("Denegado \u2192 Permitido (actualizado)"), cls: "granted" },
  u: { label: t("Permitido \u2192 Denegado (revocado)"), cls: "denied" },
  v: { label: t("Permitido \u2192 Permitido (confirmado)"), cls: "granted" },
  m: { label: t("Sin default \u2192 Denegado"), cls: "denied" },
  n: { label: t("Sin default \u2192 Permitido"), cls: "granted" },
};

// GCS descriptions
const GCS_DESC = {
  G100: t("ad_storage: denegado, analytics_storage: denegado"),
  G101: t("ad_storage: denegado, analytics_storage: permitido"),
  G110: t("ad_storage: permitido, analytics_storage: denegado"),
  G111: t("ad_storage: permitido, analytics_storage: permitido"),
};

// Plain-language descriptions per signal
const CONSENT_SIGNAL_INFO = {
  ad_storage: t("Cookies y almacenamiento para publicidad"),
  analytics_storage: t("Cookies y almacenamiento para analítica (GA4)"),
  ad_user_data: t("Envío de datos del usuario a Google Ads"),
  ad_personalization: t("Personalización de anuncios (remarketing)"),
  personalization_storage: t("Preferencias de personalización de contenido"),
  functionality_storage: t("Funcionalidad básica del sitio (idioma, vídeo…)"),
  security_storage: t("Seguridad (antifraude, autenticación)"),
};

// ---- MAIN world: scan consent state ----
function scanConsentMode() {
  var TYPES = [
    "ad_storage", "analytics_storage", "ad_user_data",
    "ad_personalization", "personalization_storage",
    "functionality_storage", "security_storage",
  ];

  var result = {
    detected: false,
    signals: {},
    defaultConsent: {},
    updateConsent: {},
    gcsCode: null,
    gcdCode: null,
    gcdRaw: null,
    cmp: null,
    consentHistory: [],
    waitForUpdate: null,
    networkHits: [],
    urlPassthrough: null,
    adsDataRedaction: null,
    regions: [],
    v2: false,
    // Estado que aplica de verdad el tag (google_tag_data.ics.getConsentState):
    // 1 permitido, 2 denegado, 3 permitido implícito, 4 denegado implícito, 0 nada
    effective: null,
    // Peticiones de píxeles publicitarios que no son de Google en esta página
    otherPixels: {},
    // ¿Ha tocado el usuario la página? y cookies de medición nacidas en esta misma
    // carga. Sirve para ver un consentimiento que la CMP da sola, sin que nadie acepte
    visita: { interactuo: null, nuevas: [] },
    // ¿La CMP tiene una decisión guardada? true, false o null si no se sabe. Lo da
    // content/consent-estado.js, el mismo que pinta el sello del icono
    decidido: null,
    // Contexto: distingue "la web no tiene Consent Mode" de "no pudimos leerlo"
    hasDataLayer: false,
    hasGoogleTagData: false,
    hasGoogleTagScript: false,
  };

  // ¿Hay gtag/GTM en el DOM aunque no veamos sus objetos?
  try {
    result.hasDataLayer = Array.isArray(window.dataLayer);
    result.hasGoogleTagData = !!(window.google_tag_data);
    var tagScripts = document.querySelectorAll(
      'script[src*="googletagmanager.com/gtm.js"],script[src*="googletagmanager.com/gtag/js"],script[src*="/gtm.js"],script[src*="/gtag/js"]'
    );
    result.hasGoogleTagScript = tagScripts.length > 0;
  } catch (e) {}

  // ¿Es un hit de Google que puede llevar estado de consentimiento?
  // Incluye google.com/pagead/1p-conversion (Safari/Firefox) y pagead2.googlesyndication.
  function isGoogleHit(str) {
    return /google-analytics\.com|analytics\.google\.com|doubleclick\.net|googleadservices\.com|googlesyndication\.com/i.test(str) ||
           /\/(g|ccm)\/collect(\?|$)/.test(str) ||
           /^https?:\/\/(www\.)?google\.[a-z.]{2,6}\/pagead\//i.test(str);
  }

  // Clasificador de vendor para hits de Google
  function classifyVendor(host, path) {
    if (host.indexOf("google-analytics") !== -1 || host.indexOf("analytics.google") !== -1 || path.indexOf("/g/collect") !== -1) return "GA4";
    if (path.indexOf("/ccm/collect") !== -1) return "Ads CCM";
    if (host.indexOf("googleadservices") !== -1 || path.indexOf("/pagead/") !== -1) return "Google Ads";
    if (host.indexOf("fls.doubleclick") !== -1) return "Floodlight";
    if (host.indexOf("doubleclick") !== -1) return "DoubleClick";
    if (host.indexOf("googlesyndication") !== -1) return "AdSense";
    return "Google";
  }

  // 1. Read google_tag_data.ics (PRIMARY source — live consent state)
  try {
    var gtd = window.google_tag_data;
    if (gtd && gtd.ics) {
      result.detected = true;
      var ics = gtd.ics;
      var entries = ics.entries;

      if (entries) {
        // Handle Map, plain object, or any iterable
        var allKeys = [];
        if (typeof entries.forEach === "function") {
          // Map.forEach(value, key)
          entries.forEach(function (val, key) { allKeys.push(key); });
        } else if (typeof entries === "object") {
          allKeys = Object.keys(entries);
        }

        var getEntry = function (key) {
          if (typeof entries.get === "function") return entries.get(key);
          return entries[key];
        };

        // Read all known types + any extra keys from the map
        var allTypes = TYPES.slice();
        allKeys.forEach(function (k) {
          if (allTypes.indexOf(k) === -1) allTypes.push(k);
        });

        allTypes.forEach(function (type) {
          if (TYPES.indexOf(type) === -1) return; // only process known types
          var entry = getEntry(type);
          if (!entry) return;

          var defVal = null, updVal = null;

          // Try string first, then boolean
          if (typeof entry.default === "string") defVal = entry.default;
          else if (typeof entry.default === "boolean") defVal = entry.default ? "granted" : "denied";

          if (typeof entry.update === "string") updVal = entry.update;
          else if (typeof entry.update === "boolean") updVal = entry.update ? "granted" : "denied";

          // Also check 'declare' field (some CMPs use this)
          if (!defVal && !updVal && entry.declare) {
            if (typeof entry.declare === "string") defVal = entry.declare;
            else if (typeof entry.declare === "boolean") defVal = entry.declare ? "granted" : "denied";
          }

          result.signals[type] = {
            default: defVal,
            update: updVal,
            current: updVal || defVal || "not set",
            implicit: !!entry.implicit,
          };
        });
      }

      if (typeof ics.getConsentState === "function") {
        result.effective = {};
        ["ad_storage", "analytics_storage", "ad_user_data", "ad_personalization"].forEach(function (type) {
          try {
            var ev = ics.getConsentState(type, { delegatedConsentTypes: {} });
            if (typeof ev === "number") result.effective[type] = ev;
          } catch (e1) {}
        });
      }

      // Also try ics.hasLoaded or ics.cmpLoaded flags
      if (ics.wait_for_update) {
        result.waitForUpdate = ics.wait_for_update;
      }
    }
  } catch (e) {}

  // 2. Scan dataLayer for consent commands (for history + fill missing signals)
  // gtag() empuja el objeto `arguments`, no un array: hay que tratarlo como tal
  // o se pierden todos los gtag('consent'|'set', …) del snippet estándar.
  try {
    var dl = window.dataLayer;
    if (dl && Array.isArray(dl)) {
      for (var i = 0; i < dl.length; i++) {
        var entry = dl[i];
        if (entry && Object.prototype.toString.call(entry) === "[object Arguments]") {
          entry = Array.prototype.slice.call(entry);
        }

        if (Array.isArray(entry) && entry[0] === "consent") {
          result.detected = true;
          var action = entry[1];
          var config = {};
          try { config = JSON.parse(JSON.stringify(entry[2] || {})); } catch (e2) {}

          if (action === "default") {
            Object.keys(config).forEach(function (k) {
              if (k !== "wait_for_update") result.defaultConsent[k] = config[k];
            });
            if (config.wait_for_update) result.waitForUpdate = config.wait_for_update;
            if (config.region && Array.isArray(config.region)) {
              config.region.forEach(function (r) {
                if (result.regions.indexOf(r) === -1) result.regions.push(r);
              });
            }
          } else if (action === "update") {
            Object.keys(config).forEach(function (k) {
              result.updateConsent[k] = config[k];
            });
          }

          result.consentHistory.push({ action: action, config: config, index: i });
        }

        // gtag('set', ...) — ads_data_redaction / url_passthrough
        if (Array.isArray(entry) && entry[0] === "set") {
          var setKey = entry[1], setVal = entry[2];
          if (typeof setKey === "string") {
            if (setKey === "ads_data_redaction") result.adsDataRedaction = !!setVal;
            if (setKey === "url_passthrough") result.urlPassthrough = !!setVal;
          } else if (setKey && typeof setKey === "object") {
            if ("ads_data_redaction" in setKey) result.adsDataRedaction = !!setKey.ads_data_redaction;
            if ("url_passthrough" in setKey) result.urlPassthrough = !!setKey.url_passthrough;
          }
        }

        if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          if (entry.event === "gtm.init_consent" || entry.event === "consent_update" ||
              entry.event === "cookie_consent_update") {
            result.detected = true;
            var histConfig = {};
            try { histConfig = JSON.parse(JSON.stringify(entry)); } catch (e3) {}
            result.consentHistory.push({ action: entry.event, config: histConfig, index: i });
          }
        }
      }
    }
  } catch (e) {}

  // 3. Fill missing signals from dataLayer + enrich existing with dataLayer defaults
  TYPES.forEach(function (type) {
    var dlDef = result.defaultConsent[type] || null;
    var dlUpd = result.updateConsent[type] || null;

    if (!result.signals[type]) {
      // Not in ICS — use dataLayer data
      if (dlDef || dlUpd) {
        result.detected = true;
        result.signals[type] = {
          default: dlDef,
          update: dlUpd,
          current: dlUpd || dlDef || "not set",
          implicit: false,
        };
      }
    } else {
      // Already from ICS — fill in default from dataLayer if ICS didn't have it
      if (!result.signals[type].default && dlDef) {
        result.signals[type].default = dlDef;
      }
      if (!result.signals[type].update && dlUpd) {
        result.signals[type].update = dlUpd;
        result.signals[type].current = dlUpd;
      }
    }
  });

  // 4. Calculate GCS code from CURRENT state
  var adSig = result.signals.ad_storage;
  var anSig = result.signals.analytics_storage;
  if (adSig || anSig) {
    var adBit = (adSig && adSig.current === "granted") ? "1" : "0";
    var anBit = (anSig && anSig.current === "granted") ? "1" : "0";
    result.gcsCode = "G1" + adBit + anBit;
  }

  // 5. Calculate GCD code from signals
  var gcdTypes = ["ad_storage", "analytics_storage", "ad_user_data", "ad_personalization"];
  var gcdStr = "1";
  gcdTypes.forEach(function (type) {
    var sig = result.signals[type];
    var ch = "l";
    if (sig) {
      var d = sig.default;
      var u = sig.update;
      if (!d && !u) ch = "l";
      else if (d === "denied" && !u) ch = "p";
      else if (d === "granted" && !u) ch = "t";
      else if (d === "denied" && u === "denied") ch = "q";
      else if (d === "denied" && u === "granted") ch = "r";
      else if (d === "granted" && u === "denied") ch = "u";
      else if (d === "granted" && u === "granted") ch = "v";
      else if (!d && u === "denied") ch = "m";
      else if (!d && u === "granted") ch = "n";
    }
    gcdStr += "3" + ch;
  });
  gcdStr += "5";
  result.gcdCode = gcdStr;

  // 5b. Versión: v2 si existen las señales nuevas (ad_user_data / ad_personalization)
  result.v2 = !!(result.signals.ad_user_data || result.signals.ad_personalization);

  // 6. Detect CMP (Consent Management Platform)
  var cmps = [
    { name: "OneTrust", check: function () { return !!window.OneTrust || !!window.OptanonWrapper; } },
    { name: "Cookiebot", check: function () { return !!window.Cookiebot || !!window.CookieConsent; } },
    { name: "Didomi", check: function () { return !!window.Didomi || !!window.didomiOnReady; } },
    { name: "Usercentrics", check: function () { return !!window.UC_UI || !!window.usercentrics; } },
    { name: "CookieYes", check: function () { return !!window.getCkyConsent; } },
    { name: "Iubenda", check: function () { return !!window._iub; } },
    { name: "TrustArc", check: function () { return !!window.truste; } },
    { name: "Osano", check: function () { return !!window.Osano; } },
    // window.quantserve es el píxel de medición de Quantcast, no su CMP
    { name: "Quantcast", check: function () { return !!window.__cmpapi; } },
    { name: "Consentmanager", check: function () { return !!window.__cmp && typeof window.__cmp === "function"; } },
    { name: "CMP (TCF)", check: function () { return !!window.__tcfapi; } },
    { name: "Cookie Script", check: function () { return !!window.CookieScript; } },
    { name: "Complianz", check: function () { return !!window.complianz; } },
  ];

  for (var c = 0; c < cmps.length; c++) {
    try {
      if (cmps[c].check()) {
        result.cmp = cmps[c].name;
        break;
      }
    } catch (e) {}
  }

  // 6b. Píxeles publicitarios que no son de Google y ya han enviado algo en esta
  // página (Consent Mode no los controla: los tiene que bloquear la CMP)
  try {
    var PIXELES = [
      { nombre: "Meta", re: /^https?:\/\/(www\.)?facebook\.com\/tr\/?(\?|$)/ },
      { nombre: "TikTok", re: /^https?:\/\/analytics\.tiktok\.com\/api\/v2\/pixel/ },
      { nombre: "Pinterest", re: /^https?:\/\/ct\.pinterest\.com\/(v3|user)\// },
      { nombre: "Snapchat", re: /^https?:\/\/tr\.snapchat\.com\// },
      { nombre: "LinkedIn", re: /^https?:\/\/px\.ads\.linkedin\.com\/(collect|wa)/ },
      { nombre: "X (Twitter)", re: /^https?:\/\/(t\.co\/i\/adsct|analytics\.twitter\.com\/i\/adsct)/ },
      { nombre: "Reddit", re: /^https?:\/\/alb\.reddit\.com\/rp\.gif/ },
    ];
    performance.getEntriesByType("resource").forEach(function (en) {
      for (var q = 0; q < PIXELES.length; q++) {
        if (PIXELES[q].re.test(en.name)) {
          result.otherPixels[PIXELES[q].nombre] = (result.otherPixels[PIXELES[q].nombre] || 0) + 1;
          break;
        }
      }
    });
  } catch (e) {}

  try { if (window.__acConsent) result.decidido = window.__acConsent().decidido; } catch (e) {}

  // 6c. Visita. userActivation solo se activa con un clic, una tecla o un toque de
  // verdad (hacer scroll no cuenta). Las cookies _ga, _gcl_au y _fbp llevan dentro
  // cuándo se crearon: si es después de empezar esta carga, el navegador no tenía
  // ninguna, así que tampoco podía haber un consentimiento guardado de otra visita.
  try {
    if (navigator.userActivation) result.visita.interactuo = !!navigator.userActivation.hasBeenActive;
    var inicio = (performance.timeOrigin || (Date.now() - performance.now())) - 3000;
    var NACE = [
      { nombre: "_ga", re: /^GA\d\.\d\.\d+\.(\d{9,10})$/, ms: 1000 },
      { nombre: "_gcl_au", re: /^\d\.\d\.\d+\.(\d{9,10})$/, ms: 1000 },
      { nombre: "_fbp", re: /^fb\.\d\.(\d{12,13})\.\d+$/, ms: 1 },
    ];
    document.cookie.split(/;\s*/).forEach(function (par) {
      var i = par.indexOf("=");
      if (i < 1) return;
      var nombre = par.slice(0, i), valor = par.slice(i + 1);
      NACE.forEach(function (n) {
        var m = nombre === n.nombre && n.re.exec(valor);
        if (m && Number(m[1]) * n.ms >= inicio && result.visita.nuevas.indexOf(nombre) === -1) result.visita.nuevas.push(nombre);
      });
    });
  } catch (e) {}

  // 7. Hits de Google con estado de consentimiento: interceptados en vivo +
  // performance entries (capturan hits disparados ANTES de inyectar el interceptor)
  try {
    var hits = (window.__AA_CONSENT_HITS || []).slice();
    var seenKeys = {};
    hits.forEach(function (h) {
      seenKeys[(h.en || "") + "|" + (h.gcs || "") + "|" + (h.vendor || "") + "|" + Math.round(h.timestamp / 2000)] = true;
    });
    var perf = performance.getEntriesByType("resource");
    for (var p = 0; p < perf.length; p++) {
      var pname = perf[p].name;
      if (!isGoogleHit(pname)) continue;
      try {
        var pu = new URL(pname);
        var pgcs = pu.searchParams.get("gcs");
        var pgcd = pu.searchParams.get("gcd");
        if (!pgcs && !pgcd) continue;
        var pts = Math.round((performance.timeOrigin || 0) + perf[p].startTime);
        var ven = classifyVendor(pu.hostname, pu.pathname);
        var pen = pu.searchParams.get("en");
        var key = (pen || "") + "|" + (pgcs || "") + "|" + ven + "|" + Math.round(pts / 2000);
        if (seenKeys[key]) continue;
        seenKeys[key] = true;
        hits.push({ gcs: pgcs, gcd: pgcd, timestamp: pts, vendor: ven, en: pen });
      } catch (e7) {}
    }
    hits.sort(function (a, b) { return a.timestamp - b.timestamp; });
    result.networkHits = hits.slice(-25);
    var last = hits[hits.length - 1];
    if (last && last.gcd) result.gcdRaw = last.gcd;
  } catch (e) {}

  return result;
}

// ---- MAIN world: lo que la CMP publica para el resto de la publicidad ----
// TCF (IAB, Europa) y GPP (IAB, EE. UU.) por sus API estándar, y la señal GPC del
// navegador. Solo se lee; las API responden por callback, así que hay tope de espera.
function scanPrivacyFrameworks() {
  var out = { gpc: null, tcf: null, gpp: null };
  try {
    if (typeof navigator.globalPrivacyControl === "boolean") out.gpc = navigator.globalPrivacyControl;
  } catch (e) {}
  function conTope(llamar) {
    return new Promise(function (resolver) {
      var hecho = false;
      var fin = function (v) { if (!hecho) { hecho = true; clearTimeout(tope); resolver(v); } };
      var tope = setTimeout(function () { fin(null); }, 1500);
      try { llamar(fin); } catch (e) { fin(null); }
    });
  }
  var tcfP = typeof window.__tcfapi === "function"
    ? conTope(function (cb) { window.__tcfapi("getTCData", 2, function (d, ok) { cb(ok === false ? null : d); }); })
    : Promise.resolve(null);
  var gppP = typeof window.__gpp === "function"
    ? conTope(function (cb) { window.__gpp("ping", function (d, ok) { cb(ok === false ? null : d); }); })
    : Promise.resolve(null);
  return Promise.all([tcfP, gppP]).then(function (r) {
    var d = r[0];
    if (d && typeof d === "object") {
      var pc = (d.purpose && d.purpose.consents) || {};
      var vc = (d.vendor && d.vendor.consents) || {};
      var aceptados = [];
      for (var i = 1; i <= 11; i++) if (pc[i] === true) aceptados.push(i);
      var nVendors = 0;
      Object.keys(vc).forEach(function (k) { if (vc[k] === true) nVendors++; });
      out.tcf = {
        gdprApplies: d.gdprApplies,
        eventStatus: d.eventStatus || null,
        cmpId: d.cmpId || null,
        tcString: String(d.tcString || ""),
        purposes: aceptados,
        google: vc[755] === true,  // 755 = Google Advertising Products en la lista del IAB
        vendors: nVendors,
      };
    }
    var g = r[1];
    if (g && typeof g === "object") {
      out.gpp = {
        gppString: String(g.gppString || ""),
        applicable: Array.isArray(g.applicableSections) ? g.applicableSections : [],
        supported: Array.isArray(g.supportedAPIs) ? g.supportedAPIs : [],
        signalStatus: g.signalStatus || null,
      };
    }
    return out;
  });
}

// ---- MAIN world: intercept GA4 network requests to capture GCS/GCD ----
function consentNetworkInterceptor() {
  if (window.__AA_CONSENT_NET) return;
  window.__AA_CONSENT_NET = true;
  window.__AA_CONSENT_HITS = [];

  function classifyVendor(host, path) {
    if (host.indexOf("google-analytics") !== -1 || host.indexOf("analytics.google") !== -1 || path.indexOf("/g/collect") !== -1) return "GA4";
    if (path.indexOf("/ccm/collect") !== -1) return "Ads CCM";
    if (host.indexOf("googleadservices") !== -1 || path.indexOf("/pagead/") !== -1) return "Google Ads";
    if (host.indexOf("fls.doubleclick") !== -1) return "Floodlight";
    if (host.indexOf("doubleclick") !== -1) return "DoubleClick";
    if (host.indexOf("googlesyndication") !== -1) return "AdSense";
    return "Google";
  }

  function isGoogleHit(str) {
    return /google-analytics\.com|analytics\.google\.com|doubleclick\.net|googleadservices\.com|googlesyndication\.com/i.test(str) ||
           /\/(g|ccm)\/collect(\?|$)/.test(str) ||
           /^https?:\/\/(www\.)?google\.[a-z.]{2,6}\/pagead\//i.test(str);
  }

  function extractParams(url) {
    try {
      if (!url) return;
      var str = typeof url === "string" ? url : url.toString();
      if (!isGoogleHit(str)) return;

      var u = new URL(str, location.href);
      var gcs = u.searchParams.get("gcs");
      var gcd = u.searchParams.get("gcd");
      if (gcs || gcd) {
        window.__AA_CONSENT_HITS.push({
          gcs: gcs,
          gcd: gcd,
          timestamp: Date.now(),
          vendor: classifyVendor(u.hostname, u.pathname),
          en: u.searchParams.get("en"),
        });
        if (window.__AA_CONSENT_HITS.length > 100) {
          window.__AA_CONSENT_HITS = window.__AA_CONSENT_HITS.slice(-50);
        }
      }
    } catch (e) {}
  }

  // Intercept sendBeacon
  var origBeacon = navigator.sendBeacon;
  navigator.sendBeacon = function (url) {
    extractParams(url);
    return origBeacon.apply(navigator, arguments);
  };

  // Intercept fetch
  var origFetch = window.fetch;
  window.fetch = function (input) {
    // string, Request (lleva .url) o URL (se convierte con String)
    var url = input && input.url ? input.url : String(input || "");
    extractParams(url);
    return origFetch.apply(this, arguments);
  };

  // Intercept XMLHttpRequest
  var origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__aa_url = url;
    return origOpen.apply(this, arguments);
  };
  var origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    extractParams(this.__aa_url);
    return origSend.apply(this, arguments);
  };
}

// ---- UI: Consent Mode elements ----
const consentScanBtn = document.getElementById("consentScanBtn");
const consentResults = document.getElementById("consentResults");
const consentBanner = document.getElementById("consentBanner");
const consentBadge = document.getElementById("consentBadge");
const consentLead = document.getElementById("consentLead");
const consentTimeline = document.getElementById("consentTimeline");
const consentIco = document.getElementById("consentIco");
const consentFallos = document.getElementById("consentFallos");
const consentGCS = document.getElementById("consentGCS");
const consentGCSDesc = document.getElementById("consentGCSDesc");
const consentGCD = document.getElementById("consentGCD");
const consentGCDDesc = document.getElementById("consentGCDDesc");
const consentSignalsBody = document.getElementById("consentSignalsBody");
const consentGCDSection = document.getElementById("consentGCDSection");
const consentGCDDecoded = document.getElementById("consentGCDDecoded");
const consentAuditSection = document.getElementById("consentAuditSection");
const consentAuditBody = document.getElementById("consentAuditBody");
const consentHistorySection = document.getElementById("consentHistorySection");
const consentHistoryBody = document.getElementById("consentHistoryBody");
const consentNetworkSection = document.getElementById("consentNetworkSection");
const consentNetworkBody = document.getElementById("consentNetworkBody");
const consentModeInfo = document.getElementById("consentModeInfo");
const consentModeType = document.getElementById("consentModeType");
const consentModeExtras = document.getElementById("consentModeExtras");
const consentGcdCalcInput = document.getElementById("consentGcdCalcInput");
const consentGcdCalcOut = document.getElementById("consentGcdCalcOut");
const consentCopyBtn = document.getElementById("consentCopyBtn");
const consentAuditDetails = document.getElementById("consentAuditDetails");
const consentAuditSummary = document.getElementById("consentAuditSummary");
const consentHitsInfoBtn = document.getElementById("consentHitsInfoBtn");
const consentHitsInfoPop = document.getElementById("consentHitsInfoPop");
const consentHitsEmpty = document.getElementById("consentHitsEmpty");

let consentInterceptorInjected = false;
let lastConsentData = null;
let lastConsentHost = "";

// Decodificar un gcd. Formato (no documentado por Google; descrito por Thyngster y la
// librería analytics-debugger/consent-string): "1" + un par de caracteres por señal
// (ad_storage, analytics_storage, ad_user_data, ad_personalization) + banderas…
// Cada carácter es un número de 0 a 63 en GCD_ALPHABET:
//   1.º del par = (delegación << 2) | implícito
//   2.º del par = (declare << 4) | (default << 2) | update
// Cada valor ocupa 2 bits: 1 sin fijar, 2 denegado, 3 permitido. Las minúsculas
// habituales (p, q, r, t, u, v, m, n, l) son los casos sin declare: GCD_CHARS.
// Las mayúsculas llevan declare o delegación: no se pueden pasar a minúscula.
const GCD_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
const GCD_TYPES = ["ad_storage", "analytics_storage", "ad_user_data", "ad_personalization"];
const GCD_RE = /^1[0-9A-Za-z_-]{8}/;

function gcdState(bits) { return bits === 2 ? "denied" : bits === 3 ? "granted" : null; }
function gcdWord(state) { return state === "granted" ? t("permitido") : t("denegado"); }

// Los cuatro pares de un gcd en bruto (implícito, declare, default, update, delegación)
function gcdPairs(gcd) {
  var s = String(gcd || "");
  if (!GCD_RE.test(s)) return null;
  var raw = {};
  GCD_TYPES.forEach(function (type, i) {
    var a = GCD_ALPHABET.indexOf(s[1 + 2 * i]), b = GCD_ALPHABET.indexOf(s[2 + 2 * i]);
    var del = a >> 2;
    raw[type] = {
      first: s[1 + 2 * i], ch: s[2 + 2 * i],
      implicit: gcdState(a & 3), declare: gcdState((b >> 4) & 3),
      defBits: (b >> 2) & 3, updBits: b & 3,
      delegatedTo: del >= 12 ? GCD_TYPES[del - 12] : del === 8 ? "other" : null,
    };
  });
  return raw;
}

function decodeGCDString(gcd) {
  var raw = gcdPairs(gcd);
  if (!raw) return null;
  // Estado efectivo: se sigue la delegación y manda update > default > declare > implícito
  function effective(type) {
    var t = type, seen = [type];
    while (raw[t].delegatedTo && raw[t].delegatedTo !== "other" && seen.indexOf(raw[t].delegatedTo) < 0) {
      t = raw[t].delegatedTo; seen.push(t);
    }
    var r = raw[t];
    return gcdState(r.updBits) || gcdState(r.defBits) || r.declare || r.implicit;
  }
  var decoded = {};
  GCD_TYPES.forEach(function (type) {
    var r = raw[type];
    var info;
    if (r.delegatedTo) {
      var eff = effective(type);
      info = {
        label: t("Delegado en {senal}", { senal: r.delegatedTo === "other" ? t("otra señal") : r.delegatedTo }) + (eff ? " \u2192 " + gcdWord(eff) : ""),
        cls: eff ? (eff === "granted" ? "granted" : "denied") : "muted",
      };
    } else {
      var key = GCD_ALPHABET[16 | (r.defBits << 2) | r.updBits];
      info = GCD_CHARS[key] || { label: t("Desconocido ({c})", { c: r.ch }), cls: "muted" };
      if (r.declare && key === "l") {
        info = { label: t("Declarado: {estado} (sin default ni update)", { estado: gcdWord(r.declare) }), cls: r.declare === "granted" ? "granted" : "denied" };
      } else if (r.declare) {
        info = { label: info.label + ", " + t("declarado: {estado}", { estado: gcdWord(r.declare) }), cls: info.cls };
      }
    }
    decoded[type] = { char: r.delegatedTo ? r.first + r.ch : r.ch, info: info };
  });
  return decoded;
}

// La cola del gcd. Carácter 10: (GPC << 3) | (Consent Mode activo << 2) | ads signals
// (1 sin fijar, 2 true, 3 false). Caracteres 11 y 12: defaults del propio contenedor,
// (ad_storage << 4) | (analytics_storage << 2) | ad_user_data y (usados << 2) | ad_personalization.
function decodeGCDFlags(gcd) {
  var s = String(gcd || "");
  if (!GCD_RE.test(s) || s.length < 10) return null;
  var f = GCD_ALPHABET.indexOf(s[9]);
  if (f < 0) return null;
  var ads = f & 3;
  var out = {
    char: s[9],
    gpc: !!((f >> 3) & 1),
    active: !!((f >> 2) & 1),
    adsSignals: ads === 2 ? true : ads === 3 ? false : null,
    scoped: null,
  };
  if (s.length >= 12) {
    var a = GCD_ALPHABET.indexOf(s[10]), b = GCD_ALPHABET.indexOf(s[11]);
    if (a >= 0 && b >= 0) {
      out.scoped = {
        char: s[10] + s[11],
        used: !!((b >> 2) & 1),
        ad_storage: gcdState((a >> 4) & 3),
        analytics_storage: gcdState((a >> 2) & 3),
        ad_user_data: gcdState(a & 3),
        ad_personalization: gcdState(b & 3),
      };
    }
  }
  return out;
}

function gcdScopedList(sc) {
  return GCD_TYPES.filter(function (k) { return sc[k]; })
    .map(function (k) { return k + " " + gcdWord(sc[k]); }).join(", ");
}

// Filas de la cola del gcd para la vista decodificada y la calculadora
function gcdFlagRows(fl) {
  if (!fl) return [];
  var rows = [
    { type: "Consent Mode", char: fl.char, info: fl.active
      ? { label: t("Activo cuando salió el hit"), cls: "granted" }
      : { label: t("Nada fijado cuando salió el hit"), cls: "denied" } },
    { type: "GPC", char: fl.char, info: fl.gpc
      ? { label: t("El navegador pide no rastrear y Google lo aplica"), cls: "denied" }
      : { label: t("No aplica"), cls: "muted" } },
    { type: "ads signals", char: fl.char, info: fl.adsSignals === null
      ? { label: t("Sin fijar"), cls: "muted" }
      : fl.adsSignals ? { label: t("Permitidas"), cls: "granted" } : { label: t("Desactivadas"), cls: "denied" } },
  ];
  if (fl.scoped) {
    rows.push({ type: t("Defaults del contenedor"), char: fl.scoped.char, info: fl.scoped.used
      ? { label: t("Sí, pisan el default de la página"), cls: "denied", title: gcdScopedList(fl.scoped) }
      : { label: t("No se usan"), cls: "muted" } });
  }
  return rows;
}

function gcdFlagRowEl(r) {
  var row = document.createElement("div");
  row.className = "cm-gcd-row";
  row.innerHTML =
    '<span class="cm-gcd-type"></span><span class="cm-gcd-char"></span>' +
    '<span class="cm-gcd-nota cm-gcd-' + r.info.cls + '"></span>';
  row.querySelector(".cm-gcd-type").textContent = r.type;
  row.querySelector(".cm-gcd-char").textContent = r.char;
  var m = row.querySelector(".cm-gcd-nota");
  m.textContent = r.info.label;
  if (r.info.title) m.title = r.info.title;
  return row;
}

// Los 4 caracteres de estado de un gcd, para comparar códigos sin depender de la cola variable
function gcdLetters(gcd) {
  var s = String(gcd || "");
  return GCD_RE.test(s) ? s[2] + s[4] + s[6] + s[8] : null;
}

// =============================================
// Consent Mode audit rules (declarative)
// =============================================
// Each rule has:
//   id:          stable identifier (kebab-case)
//   title:       short headline shown in the rules popover
//   description: plain-language explanation of what is being checked
//   severity:    'error' | 'warn' | 'info'
//   docs:        URL to the source of truth (Google documentation)
//   terminal:    optional; if true, stops further checks when triggered
//   check(ctx):  function that returns null / string / string[]
//                - string: single finding message
//                - string[]: multiple finding messages (one rule, many hits)
//                - null or undefined: rule passes (no finding)
//
// To add a new rule (e.g. when Google publishes new guidance):
//   1) Append a new object to CONSENT_AUDIT_RULES below
//   2) Reference the official docs URL in `docs`
//   3) Implement `check` against the `ctx` helper
// The rule appears automatically in the "i" popover and in the audit output.
const CONSENT_AUDIT_RULES = [
  {
    id: "not-configured",
    title: t("Consent Mode debe estar configurado"),
    description: t("La web debe declarar al menos un gtag('consent','default',…) o un 'update' para respetar las categorías de consentimiento del usuario."),
    severity: "error",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    terminal: true,
    check: function (ctx) {
      if (!ctx.data || !ctx.data.detected || (!ctx.hasAnyDefault && !ctx.hasAnyUpdate)) {
        var d = ctx.data || {};
        var gcsHits = (d.networkHits || []).filter(function (h) { return h.gcs; });
        // No acusar a la web si el problema es que no pudimos leer su estado
        if (gcsHits.length > 0 || (d.hasGoogleTagScript && !d.hasDataLayer && !d.hasGoogleTagData)) {
          return gcsHits.length
            ? t("No se ha podido leer el estado de Consent Mode (la pestaña se cargó antes de activar la extensión). Recarga la página y vuelve a escanear. Los hits salen con gcs={gcs}, así que Consent Mode sí está activo.", { gcs: gcsHits[gcsHits.length - 1].gcs })
            : t("No se ha podido leer el estado de Consent Mode (la pestaña se cargó antes de activar la extensión). Recarga la página y vuelve a escanear.");
        }
        if (!d.hasGoogleTagScript && !d.hasDataLayer && !d.hasGoogleTagData) {
          return t("No se detecta Google Tag ni GTM en esta página: no hay Consent Mode que auditar.");
        }
        return t("Consent Mode no está configurado en esta web. No se están respetando las categorías de consentimiento. GA4 y publicidad envían datos sin control.");
      }
    },
  },
  {
    id: "v2-ad-user-data-missing",
    title: t("Falta ad_user_data (Consent Mode v2)"),
    description: t("ad_user_data es una señal de Consent Mode v2 requerida para tráfico del EEE, UK y Suiza desde marzo de 2024 cuando se usan funciones de medición basadas en datos de usuario (Enhanced Conversions, user_id, Customer Match) o audiencias. Sin ella no se envían datos de usuario a Google Ads (peor matching) y los usuarios europeos quedan fuera de las audiencias."),
    severity: "error",
    docs: "https://support.google.com/tagmanager/answer/13695607",
    check: function (ctx) {
      if (ctx.usingAdsOrAnalytics && !ctx.has("ad_user_data")) {
        return t("Falta ad_user_data (Consent Mode v2, EEA/UK/Suiza desde marzo 2024). Sin ella no se envían datos de usuario a Google (Enhanced Conversions, user_id, Customer Match): las conversiones europeas pierden matching y los usuarios EEA se excluyen de audiencias/remarketing.");
      }
    },
  },
  {
    id: "v2-ad-personalization-missing",
    title: t("Falta ad_personalization (Consent Mode v2)"),
    description: t("ad_personalization es una señal de Consent Mode v2 requerida para tráfico del EEE, UK y Suiza desde marzo de 2024 para publicidad personalizada y remarketing. Sin ella, los usuarios europeos no entran en audiencias ni reciben anuncios personalizados."),
    severity: "error",
    docs: "https://support.google.com/tagmanager/answer/13695607",
    check: function (ctx) {
      if (ctx.usingAdsOrAnalytics && !ctx.has("ad_personalization")) {
        return t("Falta ad_personalization (Consent Mode v2, EEA/UK/Suiza desde marzo 2024). Sin ella, los usuarios europeos quedan excluidos de audiencias, remarketing y personalización de anuncios.");
      }
    },
  },
  {
    id: "sensitive-default-granted",
    title: t("Defaults deben ser 'denied' para señales sensibles"),
    description: t("Para tráfico EEE/UK, ePrivacy y RGPD exigen que las señales que implican cookies no esenciales partan de default='denied'. El ejemplo oficial de Google cubre ad_storage, ad_user_data, ad_personalization y analytics_storage; personalization_storage se incluye como buena práctica de esta auditoría. Un default 'granted' implica tracking antes del consentimiento."),
    severity: "warn",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    resumen: function (ctx) { return ctx.SENSITIVE.filter(function (k) { return ctx.getDef(k) === "granted"; }).join(", "); },
    check: function (ctx) {
      var msgs = [];
      ctx.SENSITIVE.forEach(function (k) {
        if (ctx.getDef(k) === "granted") {
          msgs.push(k === "personalization_storage"
            ? t("{senal} tiene default = granted. Para tráfico EEE debería partir de 'denied' (ePrivacy/RGPD; buena práctica, no señal de Consent Mode). El usuario recibe tracking antes de consentir.", { senal: k })
            : t("{senal} tiene default = granted. Para tráfico EEE debería partir de 'denied' (ePrivacy/RGPD; ejemplo oficial de Google). El usuario recibe tracking antes de consentir.", { senal: k }));
        }
      });
      return msgs.length ? msgs : null;
    },
  },
  {
    id: "wait-for-update-missing",
    title: t("wait_for_update recomendado con CMPs asíncronas"),
    description: t("Si la CMP carga asíncronamente, los primeros eventos pueden dispararse antes del update y perder el consentimiento. Google recomienda ~500ms."),
    severity: "info",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    check: function (ctx) {
      if (!ctx.data.waitForUpdate) {
        return t("No se detecta wait_for_update. Con CMPs asíncronos pueden perderse los primeros eventos antes del update. Recomendado: 500ms.");
      }
    },
  },
  {
    id: "ad-user-data-requires-ad-storage",
    title: t("ad_user_data granted con ad_storage denied (combinación inusual)"),
    description: t("Son señales independientes según Google: ad_storage controla las cookies publicitarias y ad_user_data el envío de datos de usuario (Enhanced Conversions, user_id). No es un error, pero la mayoría de CMPs las agrupan en la misma categoría."),
    severity: "info",
    docs: "https://support.google.com/tagmanager/answer/13802165",
    check: function (ctx) {
      if (ctx.ad === "denied" && ctx.adUserData === "granted") {
        return t("ad_user_data = granted con ad_storage = denied. Combinación inusual (la mayoría de CMPs las agrupan en la categoría de marketing); comprueba el mapeo del CMP.");
      }
    },
  },
  {
    id: "ad-personalization-requires-ad-storage",
    title: t("ad_personalization granted con ad_storage denied (combinación inusual)"),
    description: t("Son señales independientes según Google: ad_storage controla las cookies publicitarias y ad_personalization la personalización de anuncios. No es un error, pero la mayoría de CMPs las agrupan en la misma categoría."),
    severity: "info",
    docs: "https://support.google.com/tagmanager/answer/13802165",
    check: function (ctx) {
      if (ctx.ad === "denied" && ctx.adPers === "granted") {
        return t("ad_personalization = granted con ad_storage = denied. Combinación inusual (la mayoría de CMPs las agrupan en la categoría de marketing); comprueba el mapeo del CMP.");
      }
    },
  },
  {
    id: "personalization-storage-needs-consent",
    title: t("personalization_storage granted sin consentimiento de ads/analytics"),
    description: t("personalization_storage es un 'privacy parameter' que Google no evalúa en sus etiquetas (solo actúa vía additional consent checks). No es estrictamente necesaria según ePrivacy, así que solo debería estar granted si el usuario aceptó una categoría de preferencias/personalización en la CMP."),
    severity: "info",
    docs: "https://support.google.com/tagmanager/answer/13802165",
    check: function (ctx) {
      if (ctx.bothDenied && ctx.pers === "granted") {
        return t("personalization_storage = granted con ad_storage y analytics_storage denegados. Comprueba que la CMP lo enlaza a una categoría aceptada por el usuario; si no, debería ser denied (buena práctica ePrivacy, no un requisito de Google).");
      }
    },
  },
  {
    id: "functionality-storage-strictly-necessary",
    title: t("functionality_storage sólo granted si es estrictamente necesario"),
    description: t("Cuando ads + analytics están denegados, functionality_storage sólo debería ser granted si cubre funciones estrictamente necesarias (idioma, sesión básica). Si incluye tracking, debe denegarse."),
    severity: "info",
    docs: "https://support.google.com/tagmanager/answer/13802165",
    check: function (ctx) {
      if (ctx.bothDenied && ctx.func === "granted") {
        return t("functionality_storage = granted sin consentimiento de analítica/publicidad. Aceptable sólo si cubre funciones estrictamente necesarias (idioma, sesión básica).");
      }
    },
  },
  {
    id: "security-storage-usually-granted",
    title: t("security_storage suele mantenerse granted"),
    description: t("security_storage cubre antifraude y autenticación y habitualmente se mantiene granted incluso sin consentimiento, porque se considera estrictamente necesaria."),
    severity: "info",
    docs: "https://support.google.com/tagmanager/answer/13802165",
    check: function (ctx) {
      if (ctx.bothDenied && ctx.sec === "denied") {
        return t("security_storage = denied. Lo habitual es mantenerlo granted para antifraude/sesión, incluso sin consentimiento.");
      }
    },
  },
  {
    id: "ad-granted-user-data-denied",
    title: t("ad_storage granted pero ad_user_data denied"),
    description: t("Con ad_user_data denied no se envían enhanced conversions (datos first-party hasheados) ni user_id, y la exportación de conversiones por click ID hacia Google Ads queda limitada. Las conversiones básicas siguen midiéndose."),
    severity: "info",
    docs: "https://developers.google.com/tag-platform/security/concepts/consent-mode",
    check: function (ctx) {
      if (ctx.ad === "granted" && ctx.adUserData === "denied") {
        return t("ad_storage = granted pero ad_user_data = denied: no se envían enhanced conversions ni user_id y la exportación de conversiones por click ID queda limitada. Suele indicar un mapeo de CMP incompleto.");
      }
    },
  },
  {
    id: "security-denied-when-accepted",
    title: t("security_storage denied con aceptación total es anómalo"),
    description: t("Cuando el usuario acepta todo, security_storage debería estar granted. Si sigue denied, probablemente hay un bug en la CMP."),
    severity: "warn",
    docs: "https://support.google.com/tagmanager/answer/13802165",
    check: function (ctx) {
      if (ctx.ad === "granted" && ctx.an === "granted" && ctx.sec === "denied") {
        return t("security_storage = denied con consentimiento aceptado. Posible bug en la CMP. Esta señal debería estar granted casi siempre.");
      }
    },
  },
  {
    id: "update-without-default",
    title: t("default debe ejecutarse antes del primer update"),
    description: t("Si se dispara gtag('consent','update',...) sin un gtag('consent','default',...) previo, las etiquetas que hayan disparado antes envían hits con las señales sin definir (Google las trata como granted) y el default nunca llega a aplicarse."),
    severity: "warn",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    check: function (ctx) {
      if (ctx.updateCalls.length > 0 && ctx.defaultCalls.length === 0) {
        return t("Se detectó gtag('consent','update',...) sin gtag('consent','default',...) previo. Según Google, el default debe ejecutarse antes de cargar gtag/GTM y antes de cualquier config/event; sin él los hits previos salen con señales sin definir (tratadas como granted).");
      }
    },
  },
  {
    id: "default-after-update-order",
    title: t("Orden default → update en dataLayer"),
    description: t("El default debe aparecer antes del primer update en dataLayer y antes de cargar gtag/GTM. Si se invierte el orden, el default no surte efecto (no anula un update ya aplicado) y los hits previos salen con señales sin definir, tratadas como granted."),
    severity: "warn",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    check: function (ctx) {
      if (ctx.defaultCalls.length > 0 && ctx.updateCalls.length > 0) {
        var firstDef = ctx.defaultCalls[0].index != null ? ctx.defaultCalls[0].index : -1;
        var firstUpd = ctx.updateCalls[0].index != null ? ctx.updateCalls[0].index : -1;
        if (firstUpd >= 0 && firstDef >= 0 && firstUpd < firstDef) {
          return t("El primer update se ejecutó antes que el default en dataLayer. El orden correcto es default → carga de gtag/GTM → update; en caso contrario el default no surte efecto y los hits previos al update salen con señales sin definir (tratadas como granted). Un default posterior NO sobrescribe un update ya aplicado.");
        }
      }
    },
  },
  {
    id: "multiple-defaults",
    title: t("Defaults solapados con el mismo ámbito regional"),
    description: t("Google permite varios gtag('consent','default',…) por página (uno global + uno por región; el más específico prevalece). Solo es problemático que dos defaults fijen la misma señal para el mismo ámbito: el orden de ejecución decide y el resultado es frágil."),
    severity: "info",
    docs: "https://developers.google.com/tag-platform/security/guides/consent#region-specific_behavior",
    check: function (ctx) {
      var CONSENT_KEYS = ["ad_storage", "ad_user_data", "ad_personalization", "analytics_storage", "functionality_storage", "personalization_storage", "security_storage"];
      var calls = ctx.defaultCalls;
      if (calls.length < 2) return;
      var seen = {}, conflicts = [];
      calls.forEach(function (c, ci) {
        var cfg = c.config || {};
        var regions = Array.isArray(cfg.region) && cfg.region.length ? cfg.region.map(String) : ["global"];
        var keys = Object.keys(cfg).filter(function (k) { return CONSENT_KEYS.indexOf(k) !== -1; });
        regions.forEach(function (r) {
          keys.forEach(function (k) {
            var id = r + "|" + k;
            if (seen[id] != null && seen[id] !== ci) conflicts.push(k + " (" + (r === "global" ? "global" : "region " + r) + ")");
            else if (seen[id] == null) seen[id] = ci;
          });
        });
      });
      if (conflicts.length) {
        var uniq = conflicts.filter(function (v, i, a) { return a.indexOf(v) === i; });
        return t("Se detectaron {n} llamadas a gtag('consent','default',...) que fijan la misma señal para el mismo ámbito: {lista}. El resultado depende del orden de ejecución. Un default global + defaults por región (más específicos) es correcto y no genera este aviso.", { n: calls.length, lista: uniq.join(", ") });
      }
    },
  },
  {
    id: "implicit-granted",
    title: t("Consentimiento permitido de forma implícita"),
    description: t("Si a una señal de almacenamiento no le llega ningún default ni update que se aplique al visitante, Google le pone un valor implícito según su país. Fuera de la zona que exige consentimiento ese valor es permitido: las etiquetas escriben cookies y gcs marca la señal con «-», como si no estuviera definida."),
    severity: "warn",
    docs: "https://developers.google.com/tag-platform/security/concepts/consent-mode",
    resumen: function (ctx) { return ctx.implicitGranted.filter(function (k) { return k === "ad_storage" || k === "analytics_storage"; }).join(", "); },
    check: function (ctx) {
      var msgs = ctx.implicitGranted.filter(function (k) { return k === "ad_storage" || k === "analytics_storage"; })
        .map(function (k) {
          return t("{senal} está permitida de forma implícita. Google no ha recibido un default ni un update que se aplique a este visitante y la da por buena según su país, así que se escriben cookies aunque gcs no lo diga. Si el default lleva region, este visitante se ha quedado fuera.", { senal: k });
        });
      return msgs.length ? msgs : null;
    },
  },
  {
    id: "hits-before-consent",
    title: t("Hits enviados antes de fijar el consentimiento"),
    description: t("El gcd de cada hit dice si Consent Mode estaba activo cuando salió. Si la página tiene default pero algún hit dice que no, ese hit se disparó antes del gtag('consent','default') y salió sin ninguna regla de consentimiento."),
    severity: "warn",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    resumen: function (ctx) { return t("{n} hits", { n: ctx.hitsSinConsent.length }); },
    check: function (ctx) {
      if (ctx.hasAnyDefault && ctx.hitsSinConsent.length) {
        return t("{n} hits salieron antes de que la página fijara el consentimiento (su gcd dice que Consent Mode no estaba activo). El gtag('consent','default') tiene que ejecutarse antes de cargar gtag o GTM.", { n: ctx.hitsSinConsent.length });
      }
    },
  },
  {
    id: "container-scoped-defaults",
    title: t("Defaults de consentimiento del propio contenedor"),
    description: t("Google permite fijar defaults de consentimiento en la configuración de la etiqueta o del flujo. Cuando se usan, sustituyen al gtag('consent','default') de la página, así que la página puede decir una cosa y los hits otra."),
    severity: "info",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    resumen: function (ctx) { return ctx.gcdFlags && ctx.gcdFlags.scoped ? gcdScopedList(ctx.gcdFlags.scoped) : ""; },
    check: function (ctx) {
      var sc = ctx.gcdFlags && ctx.gcdFlags.scoped;
      if (sc && sc.used) {
        return t("El contenedor usa sus propios defaults de consentimiento ({lista}) y sustituyen al default de la página. Si no cuadran con el banner, revisa la configuración de consentimiento de la etiqueta de Google.", { lista: gcdScopedList(sc) || "-" });
      }
    },
  },
  {
    id: "gpc-honoured",
    title: t("Global Privacy Control activo"),
    description: t("El navegador manda Global Privacy Control y el visitante está en un estado de EE. UU. donde Google lo respeta. Puede explicar que los hits no coincidan con lo que marca el banner."),
    severity: "info",
    docs: "https://developers.google.com/tag-platform/security/concepts/consent-mode",
    check: function (ctx) {
      if (ctx.gcdFlags && ctx.gcdFlags.gpc) {
        return t("El navegador manda Global Privacy Control y Google lo está aplicando a este visitante. Tenlo en cuenta si los hits no cuadran con lo que se eligió en el banner.");
      }
    },
  },
  {
    id: "ads-signals-off",
    title: t("Señales de anuncios desactivadas"),
    description: t("allow_ad_personalization_signals en false hace que los datos no se usen para anuncios personalizados ni remarketing, aunque el consentimiento lo permita."),
    severity: "info",
    docs: "https://developers.google.com/tag-platform/devguides/privacy",
    check: function (ctx) {
      if (ctx.gcdFlags && ctx.gcdFlags.adsSignals === false) {
        return t("allow_ad_personalization_signals está en false. Los datos no se usan para anuncios personalizados ni remarketing aunque el usuario lo haya aceptado.");
      }
    },
  },
  {
    id: "non-google-pixels-denied",
    title: t("Píxeles que no son de Google con la publicidad denegada"),
    description: t("Consent Mode solo controla las etiquetas de Google. Los píxeles de Meta, TikTok, Pinterest y demás los tiene que bloquear la CMP hasta que el usuario acepte. Si envían datos con ad_storage denegado, es tracking sin consentimiento. Para comprobarlo, recarga y escanea antes de responder al banner, y otra vez después de rechazar."),
    severity: "error",
    docs: "https://www.cnil.fr/fr/cookies-et-autres-traceurs",
    resumen: function (ctx) { var px = (ctx.data && ctx.data.otherPixels) || {}; return Object.keys(px).filter(function (k) { return px[k] > 0; }).map(function (k) { return k + " (" + px[k] + ")"; }).join(", "); },
    check: function (ctx) {
      if (!ctx.adDenegado) return;
      var px = (ctx.data && ctx.data.otherPixels) || {};
      var msgs = Object.keys(px).filter(function (k) { return px[k] > 0; }).map(function (k) {
        return px[k] === 1
          ? t("El píxel de {pixel} ha enviado 1 petición en esta página con ad_storage denegado. Si el usuario no ha aceptado o ha rechazado, es tracking sin consentimiento: la CMP tiene que bloquearlo hasta que acepte.", { pixel: k })
          : t("El píxel de {pixel} ha enviado {n} peticiones en esta página con ad_storage denegado. Si el usuario no ha aceptado o ha rechazado, es tracking sin consentimiento: la CMP tiene que bloquearlo hasta que acepte.", { pixel: k, n: px[k] });
      });
      return msgs.length ? msgs : null;
    },
  },
  {
    id: "consent-without-interaction",
    title: t("Consentimiento aceptado sin que el usuario lo diga"),
    description: t("Algunas CMPs dan el consentimiento solas, por ejemplo con una regla por país que no enseña el banner y acepta todo. Se detecta cuando llega un update que permite ad_storage o analytics_storage, nadie ha hecho clic ni pulsado una tecla en la página y las cookies de medición se han creado en esta misma carga, así que no había ninguna decisión guardada de otra visita. Para probarlo, borra los datos del sitio, recarga y escanea sin tocar la página."),
    severity: "error",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    resumen: function (ctx) { return ((ctx.data && ctx.data.visita && ctx.data.visita.nuevas) || []).join(", "); },
    check: function (ctx) {
      var v = ctx.data && ctx.data.visita;
      if (!v || v.interactuo !== false || !v.nuevas || !v.nuevas.length) return;
      var sig = (ctx.data && ctx.data.signals) || {};
      var permitidas = ["ad_storage", "analytics_storage"].filter(function (k) { return sig[k] && sig[k].update === "granted"; });
      if (!permitidas.length) return;
      var px = (ctx.data && ctx.data.otherPixels) || {};
      var pixeles = Object.keys(px).filter(function (k) { return px[k] > 0; });
      var msg = t("Hay un update que permite {senales} y nadie ha tocado la página. Las cookies {cookies} se han creado en esta misma carga, así que no venía ninguna decisión de otra visita. Lo ha aceptado la CMP{cmp} por su cuenta. Si lo hace solo fuera de la UE, comprueba que a un visitante de la UE le sale el banner.", {
        senales: permitidas.join(", "),
        cookies: v.nuevas.join(", "),
        cmp: ctx.data.cmp ? " (" + ctx.data.cmp + ")" : "",
      });
      if (pixeles.length) msg += " " + t("Con ese consentimiento también han enviado datos {pixeles}.", { pixeles: pixeles.join(", ") });
      return msg;
    },
  },
  {
    id: "cookies-born-denied",
    title: t("Cookies de medición creadas con el consentimiento denegado"),
    description: t("Con analytics_storage denegado las etiquetas de Google no leen ni escriben cookies de analítica, y con ad_storage denegado no se escriben cookies nuevas de publicidad. Si _ga, _gcl_au o _fbp nacen en esta carga sin que ningún update lo haya permitido, las escribe algo que se salta Consent Mode: un gtag o una etiqueta sin consentimiento, una plantilla de terceros o el píxel de Meta. Para probarlo, borra los datos del sitio, recarga y escanea antes de responder al banner, y otra vez después de rechazar."),
    severity: "error",
    docs: "https://developers.google.com/tag-platform/security/concepts/consent-mode",
    resumen: function (ctx) { return ctx.cookiesSinConsent.map(function (c) { return c.cookie; }).join(", "); },
    check: function (ctx) {
      var msgs = ctx.cookiesSinConsent.map(function (c) {
        return c.cookie === "_fbp"
          ? t("La cookie _fbp se ha creado en esta carga con ad_storage denegado y sin ningún update que lo permita. La escribe el píxel de Meta, que Consent Mode no controla: la CMP tiene que bloquearlo hasta que el usuario acepte.")
          : t("La cookie {cookie} se ha creado en esta carga con {senal} denegado y sin ningún update que lo permita. Google dice que con esa señal denegada sus etiquetas no la escriben: algo se salta Consent Mode (un gtag o una etiqueta sin consentimiento, o una plantilla de terceros).", { cookie: c.cookie, senal: c.senal });
      });
      return msgs.length ? msgs : null;
    },
  },
  {
    id: "tcf-vs-consent-mode",
    title: t("TCF y Consent Mode dicen cosas distintas"),
    description: t("Si la web usa TCF, la CMP debería dar lo mismo a los dos. El propósito 1 de TCF (guardar y leer en el dispositivo) va con ad_storage, y los propósitos 3 y 4 (perfil y anuncios personalizados) con ad_personalization. Si no cuadran, Google y el resto de proveedores reciben decisiones distintas del mismo usuario."),
    severity: "warn",
    docs: "https://developers.google.com/tag-platform/security/guides/implement-TCF-strings",
    check: function (ctx) {
      var tcf = ctx.tcf;
      if (!tcf || tcf.gdprApplies !== true || !ctx.tcfDecidido) return;
      var tiene = function (n) { return tcf.purposes.indexOf(n) !== -1; };
      var msgs = [];
      var p1 = tiene(1) ? "granted" : "denied";
      if (ctx.ad && ctx.ad !== p1) {
        msgs.push(t("ad_storage está {cm} en Consent Mode pero el propósito 1 de TCF está {tcf}. La CMP no da lo mismo a Google que al resto de proveedores.", { cm: ctx.ad, tcf: p1 }));
      }
      var p34 = tiene(3) && tiene(4) ? "granted" : "denied";
      if (ctx.adPers && ctx.adPers !== p34) {
        msgs.push(t("ad_personalization está {cm} en Consent Mode pero los propósitos 3 y 4 de TCF están {tcf}.", { cm: ctx.adPers, tcf: p34 }));
      }
      return msgs.length ? msgs : null;
    },
  },
  {
    id: "tcf-google-vendor-missing",
    title: t("TCF sin Google como proveedor"),
    description: t("Con TCF, las etiquetas de Google leen la cadena TC. Si el usuario acepta el propósito 1 pero Google (proveedor 755) no tiene consentimiento, Google Ads trata la visita como denegada aunque Consent Mode diga granted."),
    severity: "warn",
    docs: "https://developers.google.com/tag-platform/security/guides/implement-TCF-strings",
    check: function (ctx) {
      var tcf = ctx.tcf;
      if (tcf && tcf.gdprApplies === true && ctx.tcfDecidido && tcf.purposes.indexOf(1) !== -1 && !tcf.google) {
        return t("El usuario aceptó el propósito 1 de TCF pero Google (proveedor 755) no tiene consentimiento. Google Ads no usará estos datos. Revisa que Google esté en la lista de proveedores de la CMP.");
      }
    },
  },
  {
    id: "gpc-ignored",
    title: t("GPC del navegador sin respetar"),
    description: t("Global Privacy Control es la señal de \"no vender ni compartir mis datos\" que manda el navegador. En California y otros estados de EE. UU. es obligatorio respetarla para publicidad."),
    severity: "info",
    docs: "https://globalprivacycontrol.org/",
    check: function (ctx) {
      if (ctx.gpcNavegador && (ctx.ad === "granted" || ctx.adPers === "granted")) {
        return t("El navegador manda GPC y la web da los anuncios por permitidos. Si tienes tráfico de California u otros estados que lo exigen, la CMP debería tratarlo como un rechazo.");
      }
    },
  },
  {
    id: "ads-data-redaction-recommended",
    title: t("ads_data_redaction: minimización de datos con publicidad denegada"),
    description: t("Con ad_storage denegado, ads_data_redaction=true redacta los identificadores de clic (gclid/dclid) de los pings cookieless de Google Ads y Floodlight. Es una opción de minimización de datos, no una recomendación explícita de Google; no afecta a GA4 y no tiene efecto si ad_storage está granted."),
    severity: "info",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    check: function (ctx) {
      if (ctx.ad === "denied" && ctx.data.adsDataRedaction !== true) {
        return t("ad_storage está denegado pero ads_data_redaction no está activo. Valora activarlo para redactar gclid/dclid de los pings de Google Ads/Floodlight sin consentimiento (minimización de datos; GA4 no se ve afectado).");
      }
    },
  },
  {
    id: "url-passthrough-hint",
    title: t("url_passthrough conserva los click IDs sin cookies"),
    description: t("Con ad_storage denegado, url_passthrough=true pasa gclid/dclid/wbraid por la URL entre páginas, conservando la atribución de campañas sin usar cookies."),
    severity: "info",
    docs: "https://developers.google.com/tag-platform/security/guides/consent",
    check: function (ctx) {
      if (ctx.ad === "denied" && ctx.data.urlPassthrough !== true) {
        return t("ad_storage está denegado y url_passthrough no está activo. Sin él se pierde el gclid al navegar. Valora activarlo para conservar la atribución.");
      }
    },
  },
  {
    id: "advanced-mode-pings",
    title: t("Modo Avanzado: pings sin consentimiento"),
    description: t("Se detectaron hits de Google enviados con todo el consentimiento denegado (gcs=G100). Es el comportamiento del modo Avanzado. Válido para Google, pero algunas autoridades europeas lo cuestionan; confirma que encaja con tu política de privacidad."),
    severity: "info",
    docs: "https://support.google.com/analytics/answer/9976101",
    resumen: function (ctx) { return t("{n} pings sin consentimiento", { n: ctx.deniedPings.length }); },
    check: function (ctx) {
      if (ctx.deniedPings.length > 0) {
        return t("Se enviaron {n} pings cookieless con el consentimiento denegado (modo Avanzado). Confirma que tu política de privacidad lo contempla.", { n: ctx.deniedPings.length });
      }
    },
  },
  {
    id: "region-specific-defaults",
    title: t("Defaults por región (parámetro region)"),
    description: t("gtag('consent','default',…) acepta un array region para aplicar denied sólo donde la ley lo exige (p.ej. EEA) y granted en el resto, maximizando datos donde es legal."),
    severity: "info",
    docs: "https://developers.google.com/tag-platform/security/guides/consent#region-specific_behavior",
    check: function (ctx) {
      if (ctx.defaultCalls.length > 0 && ctx.data.regions.length === 0 && ctx.getDef("ad_storage") === "denied") {
        return t("El default denegado se aplica globalmente (sin parámetro region). Valora defaults por región: denied sólo en EEA/UK y granted donde no se exige consentimiento previo.");
      }
    },
  },
];

// Build a shared context object with all derived values the rules need.
function buildConsentAuditContext(data) {
  var get = function (key) {
    var s = data && data.signals && data.signals[key];
    return s && s.current !== "not set" ? s.current : null;
  };
  var getDef = function (key) {
    var s = data && data.signals && data.signals[key];
    return s ? s.default : null;
  };
  var has = function (key) {
    var s = data && data.signals && data.signals[key];
    return !!(s && (s.default || s.update));
  };
  var hasAnyDefault = data && CONSENT_TYPES.some(function (ct) {
    var s = data.signals[ct.key]; return s && s.default;
  });
  var hasAnyUpdate = data && CONSENT_TYPES.some(function (ct) {
    var s = data.signals[ct.key]; return s && s.update;
  });
  var ad = get("ad_storage");
  var an = get("analytics_storage");
  var history = (data && data.consentHistory) || [];
  var hits = (data && data.networkHits) || [];
  // Señales con permitido implícito: lo dice el propio tag (getConsentState = 3) o,
  // si no se pudo leer, el último gcd (implícito permitido y nada más fijado)
  var pairs = gcdPairs(data && data.gcdRaw);
  var implicitGranted = GCD_TYPES.filter(function (k) {
    var ev = data && data.effective ? data.effective[k] : undefined;
    if (ev === 3) return true;
    if (ev != null || has(k) || !pairs || !pairs[k]) return false;
    var r = pairs[k];
    return !r.delegatedTo && r.implicit === "granted" && !gcdState(r.defBits) && !gcdState(r.updBits) && !r.declare;
  });
  return {
    data: data,
    get: get, getDef: getDef, has: has,
    hasAnyDefault: hasAnyDefault, hasAnyUpdate: hasAnyUpdate,
    ad: ad,
    an: an,
    adUserData: get("ad_user_data"),
    adPers: get("ad_personalization"),
    pers: get("personalization_storage"),
    func: get("functionality_storage"),
    sec: get("security_storage"),
    SENSITIVE: ["ad_storage", "ad_user_data", "ad_personalization", "analytics_storage", "personalization_storage"],
    usingAdsOrAnalytics: has("ad_storage") || has("analytics_storage") || has("ad_user_data") || has("ad_personalization"),
    bothDenied: ad === "denied" && an === "denied",
    networkHits: hits,
    tcf: data && data.frameworks ? data.frameworks.tcf : null,
    tcfDecidido: !!(data && data.frameworks && data.frameworks.tcf &&
      (data.frameworks.tcf.eventStatus === "useractioncomplete" || data.frameworks.tcf.eventStatus === "tcloaded")),
    gpcNavegador: !!(data && data.frameworks && data.frameworks.gpc === true),
    // ad_storage denegado según la etiqueta de Google (tiene en cuenta region) o, si no
    // se pudo leer, según el dataLayer
    adDenegado: (function () {
      var ev = data && data.effective ? data.effective.ad_storage : undefined;
      if (ev === 2 || ev === 4) return true;
      if (ev === 1 || ev === 3) return false;
      return ad === "denied";
    })(),
    // Cookies de medición nacidas en esta carga con su señal denegada y sin ningún
    // update que la haya permitido antes (si se aceptó y luego se rechazó, no cuenta)
    cookiesSinConsent: (function () {
      var nuevas = (data && data.visita && data.visita.nuevas) || [];
      var SENAL = { _ga: "analytics_storage", _gcl_au: "ad_storage", _fbp: "ad_storage" };
      var denegada = function (k) {
        var ev = data && data.effective ? data.effective[k] : undefined;
        if (ev === 2 || ev === 4) return true;
        if (ev === 1 || ev === 3) return false;
        return get(k) === "denied";
      };
      var algunaVezPermitida = function (k) {
        var s = data && data.signals && data.signals[k];
        if (s && s.update === "granted") return true;
        return history.some(function (h) { return h.action !== "default" && h.config && h.config[k] === "granted"; });
      };
      return nuevas.filter(function (c) {
        var k = SENAL[c];
        return k && denegada(k) && !algunaVezPermitida(k);
      }).map(function (c) { return { cookie: c, senal: SENAL[c] }; });
    })(),
    gcdFlags: decodeGCDFlags(data && data.gcdRaw),
    implicitGranted: implicitGranted,
    hitsSinConsent: hits.filter(function (h) { var f = decodeGCDFlags(h.gcd); return f && !f.active; }),
    deniedPings: ((data && data.networkHits) || []).filter(function (h) { return h.gcs === "G100"; }),
    defaultCalls: history.filter(function (h) { return h.action === "default"; }),
    updateCalls: history.filter(function (h) { return h.action === "update"; }),
  };
}

function auditConsent(data) {
  var ctx = buildConsentAuditContext(data);
  var findings = [];
  for (var i = 0; i < CONSENT_AUDIT_RULES.length; i++) {
    var rule = CONSENT_AUDIT_RULES[i];
    var result;
    try { result = rule.check(ctx); } catch (e) { continue; }
    if (!result) continue;
    var msgs = Array.isArray(result) ? result : [result];
    var res = "";
    try { res = rule.resumen ? rule.resumen(ctx) || "" : ""; } catch (e) {}
    for (var j = 0; j < msgs.length; j++) {
      findings.push({ severity: rule.severity, message: msgs[j], ruleId: rule.id, titulo: rule.title, resumen: res, docs: rule.docs });
    }
    if (rule.terminal) return findings;
  }
  var ORDER = { error: 0, warn: 1, info: 2, ok: 3 };
  findings.sort(function (a, b) { return ORDER[a.severity] - ORDER[b.severity]; });
  if (findings.length === 0) {
    findings.push({ severity: "ok", message: t("Configuración coherente con Consent Mode v2 y con el consentimiento del usuario.") });
  }
  return findings;
}

// ---- Vista de Consent: veredicto arriba y las 7 señales a la vista ----
// Pensada para que el analista diga "listo, funciona" sin hacer scroll: un
// veredicto que sale de la auditoría y una tabla compacta Al cargar / Ahora.
// Una señal SIN declarar no es "denied": los tags actúan como si fuese granted.
var CMV_SENALES = ["ad_storage", "analytics_storage", "ad_user_data", "ad_personalization",
  "personalization_storage", "functionality_storage", "security_storage"];
var CMV_SENSIBLES = ["ad_storage", "analytics_storage", "ad_user_data", "ad_personalization", "personalization_storage"];
var lastConsentFrase = "";

// Resumen del estado vigente en palabras, para el informe copiado
function cmvFrase(data) {
  var cur = function (k) { var sg = data.signals[k]; return sg ? sg.current : null; };
  var an = cur("analytics_storage");
  var ads = ["ad_storage", "ad_user_data", "ad_personalization"].map(cur);
  if (!an || ads.some(function (v) { return !v; })) return t("Faltan señales por definir");
  var adsSi = ads.every(function (v) { return v === "granted"; });
  var adsNo = ads.every(function (v) { return v === "denied"; });
  if (an === "granted" && adsSi) return t("Todo concedido");
  if (an === "denied" && adsNo) return t("Todo denegado");
  if (an === "granted" && adsNo) return t("Analítica sí, anuncios no");
  if (an === "denied" && adsSi) return t("Anuncios sí, analítica no");
  return t("Consentimiento parcial");
}

// Cada estado es una marca dibujada (concedido, denegado, sin elegir o sin definir).
// La palabra va oculta para lectores de pantalla y en el title al pasar el ratón.
function cmvCelda(v, opts) {
  var c = document.createElement("span");
  var marca, texto, titulo;
  if (!v) {
    if (opts.ahora) {
      c.className = "cmv-v cmv-vacio";
      marca = "i-marca-nada"; texto = t("sin elegir");
      titulo = t("Sin update todavía. El usuario no ha interactuado con el banner");
    } else {
      c.className = "cmv-v " + (opts.sensible ? "cmv-nd" : "cmv-vacio");
      marca = "i-marca-nada"; texto = t("sin definir");
      titulo = opts.sensible
        ? t("Sin configurar: al no declararse, los tags de Google actúan como si fuese GRANTED (tracking sin consentimiento). En EEA debería declararse denied por defecto.")
        : t("Sin configurar. Para esta señal suele ser aceptable (por defecto se comporta como granted)");
    }
  } else {
    c.className = "cmv-v cmv-" + (v === "granted" ? "si" : "no");
    marca = v === "granted" ? "i-marca-si" : "i-marca-no";
    texto = v; titulo = v;
  }
  c.title = titulo;
  c.innerHTML = '<svg aria-hidden="true"><use href="#' + marca + '"/></svg><span class="cmv-txt"></span>';
  c.querySelector(".cmv-txt").textContent = texto;
  return c;
}

function cmvLeyenda() {
  var l = document.createElement("div");
  l.className = "cmv-leyenda";
  [["cmv-si", "i-marca-si", t("concedido")], ["cmv-no", "i-marca-no", t("denegado")],
   ["cmv-nd", "i-marca-nada", t("sin definir")], ["cmv-vacio", "i-marca-nada", t("sin elegir")]].forEach(function (x) {
    var it = document.createElement("span");
    it.className = x[0];
    it.innerHTML = '<svg aria-hidden="true"><use href="#' + x[1] + '"/></svg>';
    it.appendChild(document.createTextNode(x[2]));
    l.appendChild(it);
  });
  return l;
}

function renderConsentVista(data, est, findings, modo) {
  var sinDatos = est.pageUnreadable || est.noGoogleTag || est.notConfigured;
  lastConsentFrase = sinDatos ? "" : cmvFrase(data);
  var errores = (findings || []).filter(function (f) { return f.severity === "error"; });

  var tono, titular, lead, icono;
  if (est.pageUnreadable) {
    tono = "aviso"; icono = "i-refresh"; titular = t("Recarga la página"); lead = est.diagText;
  } else if (est.noGoogleTag) {
    tono = "neutro"; icono = "i-info"; titular = t("Sin Google Tag en esta página"); lead = t("No hay gtag ni GTM, así que no hay Consent Mode que revisar.");
  } else if (est.notConfigured) {
    tono = "mal"; icono = "i-ban"; titular = t("No hay Consent Mode"); lead = t("GA4 y Ads reciben datos sin control del usuario.");
  } else {
    var quien = data.cmp ? data.cmp + ". " : "";
    var tecnico = modo + ", Consent Mode " + (data.v2 ? "v2" : "v1") + ".";
    if (errores.length) {
      tono = "mal"; icono = "i-ban";
      titular = errores.length > 1 ? t("{n} fallos que revisar", { n: errores.length }) : t("1 fallo que revisar");
      lead = quien + tecnico;
    } else if (!est.hasAnyUpdate || data.decidido === false) {
      // Hay CMPs que mandan un update al cargar, antes de que nadie elija
      tono = "aviso"; icono = "i-info";
      titular = t("Default correcto, falta elegir");
      lead = quien + t("Acepta o rechaza en el banner y vuelve a escanear para comprobar el update.");
    } else {
      tono = "bien"; icono = "i-check-circle";
      titular = t("Consent Mode funciona");
      lead = quien + t("El usuario ya eligió.") + " " + tecnico;
    }
  }
  consentBanner.dataset.tono = tono;
  consentIco.setAttribute("href", "#" + icono);
  consentBadge.textContent = titular;
  consentLead.textContent = lead;

  consentFallos.innerHTML = "";
  var vistas = {};
  errores.filter(function (f) { var nueva = !vistas[f.ruleId]; vistas[f.ruleId] = true; return nueva; }).slice(0, 3).forEach(function (f) {
    var li = document.createElement("li");
    li.textContent = (f.titulo || f.message) + (f.resumen ? " (" + f.resumen + ")" : "");
    consentFallos.appendChild(li);
  });
  consentFallos.classList.toggle("hidden", !errores.length);

  consentTimeline.classList.toggle("hidden", sinDatos);
  consentSignalsBody.innerHTML = "";
  if (sinDatos) return;

  var cab = document.createElement("div");
  cab.className = "cmv-r cmv-cab";
  cab.innerHTML = "<span>" + t("Señal") + "</span><span>" + t("Al cargar") + "</span><span></span><span>" + t("Ahora") + "</span>";
  consentSignalsBody.appendChild(cab);
  CMV_SENALES.forEach(function (k) {
    var sg = data.signals[k] || {};
    var fila = document.createElement("div");
    fila.className = "cmv-r";
    fila.dataset.senal = k;
    fila.title = CONSENT_SIGNAL_INFO[k] || "";
    var nom = document.createElement("span");
    nom.className = "cmv-nombre";
    nom.textContent = k;
    fila.appendChild(nom);
    fila.appendChild(cmvCelda(sg.default || null, { sensible: CMV_SENSIBLES.indexOf(k) !== -1 }));
    var fl = document.createElement("span");
    fl.className = "cmv-flecha"; fl.setAttribute("aria-hidden", "true"); fl.textContent = "→";
    fila.appendChild(fl);
    // Si hubo update pero no tocó esta señal, sigue valiendo el default
    var ahora = est.hasAnyUpdate ? (sg.update || sg.default || null) : null;
    fila.appendChild(cmvCelda(ahora, { ahora: true }));
    consentSignalsBody.appendChild(fila);
  });
  consentSignalsBody.appendChild(cmvLeyenda());
}

function renderConsentResults(data) {
  if (!data) return;
  lastConsentData = data;

  consentResults.classList.remove("hidden");

  // Detect consent configuration state:
  //  - hasAnyDefault: at least one gtag('consent','default',…) fired
  //  - hasAnyUpdate: at least one gtag('consent','update',…) fired
  var hasAnyDefault = CONSENT_TYPES.some(function (ct) {
    var s = data.signals[ct.key];
    return s && s.default;
  });
  var hasAnyUpdate = CONSENT_TYPES.some(function (ct) {
    var s = data.signals[ct.key];
    return s && s.update;
  });
  // No Consent Mode at all, or a stray event fired but no actual signals configured
  var noConsentData = !data.detected || (!hasAnyDefault && !hasAnyUpdate);

  // Un hit con gcs demuestra que Consent Mode SÍ está activo aunque no hayamos
  // podido leer el estado (p.ej. pestaña abierta antes de instalar/activar la
  // extensión: el snapshot del DOM no refleja lo que ya se ejecutó).
  var hitsWithGcs = (data.networkHits || []).filter(function (h) { return h.gcs; });
  var pageUnreadable = noConsentData && (hitsWithGcs.length > 0 ||
    (data.hasGoogleTagScript && !data.hasDataLayer && !data.hasGoogleTagData));
  var noGoogleTag = noConsentData && !pageUnreadable &&
    !data.hasGoogleTagScript && !data.hasDataLayer && !data.hasGoogleTagData;
  var notConfigured = noConsentData && !pageUnreadable && !noGoogleTag;

  // Defaults set but user hasn't decided yet
  var awaiting = !noConsentData && !hasAnyUpdate;

  // Banner — differentiate "implemented" from "consent granted"
  var diagText = "";
  var diagTone = "neutral";
  if (pageUnreadable) {
    diagText = hitsWithGcs.length
      ? t("Se detectan hits con parámetro gcs ({gcs}), así que Consent Mode está activo, pero no se puede leer su estado: la pestaña se cargó antes de activar la extensión. Recarga la página y vuelve a escanear.", { gcs: escapeHtml(hitsWithGcs[hitsWithGcs.length - 1].gcs) })
      : t("Hay gtag/GTM en la página pero no se puede leer su estado de consentimiento: la pestaña se cargó antes de activar la extensión. Recarga la página y vuelve a escanear.");
    diagTone = "pending";
  } else if (noGoogleTag) {
    diagText = t("No se detecta Google Tag ni GTM en esta página, así que no hay Consent Mode que auditar.");
    diagTone = "neutral";
  } else if (notConfigured) {
    diagText = t("Sin Consent Mode: GA4 y Ads reciben datos sin control del usuario.");
    diagTone = "alert";
  } else if (data.gcsCode === "G111") {
    diagText = t("Todo aceptado: GA4 y Ads reciben datos completos.");
    diagTone = "ok";
  } else if (data.gcsCode === "G100") {
    diagText = t("Todo denegado: como mucho, pings anónimos sin cookies.");
    diagTone = "neutral";
  } else if (data.gcsCode === "G110") {
    diagText = t("Consentimiento parcial: publicidad aceptada, analítica denegada.");
    diagTone = "partial";
  } else if (data.gcsCode === "G101") {
    diagText = t("Consentimiento parcial: analítica aceptada, publicidad denegada.");
    diagTone = "partial";
  } else {
    diagText = t("Consent Mode implementado, con estado personalizado o en transición.");
    diagTone = "neutral";
  }

  if (!(notConfigured || pageUnreadable || noGoogleTag)) {
    diagText += " " + (hasAnyUpdate
      ? t("El usuario ya ha decidido (hay update).")
      : t("Aún sin decisión del usuario: es el estado por defecto, que está en vigor igualmente."));
  }
  consentBanner.title = diagText;


  // Implementación: un chip (Avanzado/Básico) + extras sólo si existen
  if (consentModeInfo) {
    if (data.detected) {
      consentModeInfo.classList.remove("hidden");
      var hits = data.networkHits || [];
      var hasDeniedPing = hits.some(function (h) { return h.gcs === "G100"; });
      var adNow = data.signals.ad_storage && data.signals.ad_storage.current;
      var anNow = data.signals.analytics_storage && data.signals.analytics_storage.current;
      var deniedNow = adNow === "denied" && anNow === "denied";
      if (hasDeniedPing) {
        consentModeType.textContent = t("Modo Avanzado");
        consentModeType.title = t("Los tags cargan siempre y envían pings sin cookies aunque el consentimiento esté denegado.");
      } else if (deniedNow && hits.length === 0) {
        consentModeType.textContent = t("Modo Básico (probable)");
        consentModeType.title = t("Con el consentimiento denegado no se envía ningún hit. Los tags quedan bloqueados hasta el update.");
      } else {
        consentModeType.textContent = t("Modo por determinar");
        consentModeType.title = t("Rechaza el consentimiento en la web y re-escanea para determinarlo.");
      }
      var extras = [];
      if (data.waitForUpdate) extras.push("wait_for_update " + data.waitForUpdate + " ms");
      if (data.adsDataRedaction) extras.push("ads_data_redaction");
      if (data.urlPassthrough) extras.push("url_passthrough");
      if (data.regions.length > 0) extras.push("region " + data.regions.join(","));
      consentModeExtras.textContent = extras.join(" · ");
    } else {
      consentModeInfo.classList.add("hidden");
    }
  }

  // Audit
  var findings = auditConsent(data);
  var AUDIT_ICONS = { ok: "i-check-circle", info: "i-info", warn: "i-info", error: "i-ban" };
  consentAuditBody.innerHTML = "";
  // Una fila por regla: el título y el dato clave a la vista, el porqué plegado
  var grupos = [], porRegla = {};
  findings.forEach(function (f) {
    var k = f.ruleId || "_" + grupos.length;
    if (!porRegla[k]) { porRegla[k] = { f: f, msgs: [] }; grupos.push(porRegla[k]); }
    porRegla[k].msgs.push(f.message);
  });
  grupos.forEach(function (g) {
    var f = g.f;
    var ico = '<span class="cm-audit-icon"><svg><use href="#' + (AUDIT_ICONS[f.severity] || "i-info") + '"/></svg></span>';
    if (!f.ruleId) {
      var row = document.createElement("div");
      row.className = "cm-audit-item cm-audit-" + f.severity;
      row.innerHTML = ico + '<span class="cm-audit-msg"></span>';
      row.querySelector(".cm-audit-msg").textContent = f.message;
      consentAuditBody.appendChild(row);
      return;
    }
    var det = document.createElement("details");
    det.className = "cm-audit-item cm-aviso cm-audit-" + f.severity;
    det.dataset.regla = f.ruleId;
    var sum = document.createElement("summary");
    sum.innerHTML = ico + '<span class="cm-aviso-txt"><strong></strong><span></span></span>' +
      '<span class="cm-aviso-mas"><span class="cm-aviso-abrir">' + t("Más info") + '</span><span class="cm-aviso-cerrar">' + t("Menos") + '</span></span>';
    sum.querySelector(".cm-aviso-txt strong").textContent = f.titulo || f.message;
    var dato = sum.querySelector(".cm-aviso-txt span");
    dato.textContent = f.resumen || (g.msgs.length > 1 ? t("{n} casos", { n: g.msgs.length }) : "");
    if (!dato.textContent) dato.remove();
    var cuerpo = document.createElement("div");
    cuerpo.className = "cm-aviso-cuerpo";
    g.msgs.forEach(function (m) {
      var p = document.createElement("p");
      p.textContent = m;
      cuerpo.appendChild(p);
    });
    if (f.docs) {
      var a = document.createElement("a");
      a.href = f.docs; a.target = "_blank"; a.rel = "noopener noreferrer";
      a.textContent = t("Documentación");
      cuerpo.appendChild(a);
    }
    det.appendChild(sum);
    det.appendChild(cuerpo);
    consentAuditBody.appendChild(det);
  });
  // Resumen compacto en el summary; sólo se auto-abre si hay errores
  var nErr = findings.filter(function (f) { return f.severity === "error"; }).length;
  var nWarn = findings.filter(function (f) { return f.severity === "warn"; }).length;
  var nInfo = findings.filter(function (f) { return f.severity === "info"; }).length;
  if (consentAuditSummary) {
    var parts = [];
    if (nErr) parts.push('<span class="cm-audit-count cm-count-err">' + (nErr > 1 ? t("{n} errores", { n: nErr }) : t("1 error")) + '</span>');
    if (nWarn) parts.push('<span class="cm-audit-count cm-count-warn">' + (nWarn > 1 ? t("{n} avisos", { n: nWarn }) : t("1 aviso")) + '</span>');
    if (nInfo) parts.push('<span class="cm-audit-count cm-count-info">' + nInfo + ' info</span>');
    if (!parts.length) parts.push('<span class="cm-audit-count cm-count-ok">' + t("todo correcto") + ' ✓</span>');
    consentAuditSummary.innerHTML = t("Auditoría") + '. <span class="cm-audit-cuentas">' + parts.join(", ") + '</span>';
  }
  if (consentAuditDetails) consentAuditDetails.open = nErr > 0;
  consentAuditSection.classList.remove("hidden");

  renderConsentVista(data, {
    pageUnreadable: pageUnreadable, noGoogleTag: noGoogleTag, notConfigured: notConfigured,
    hasAnyUpdate: hasAnyUpdate, diagText: diagText
  }, findings, data.detected ? consentModeType.textContent : "");

  // GCS — always use calculated (reflects current state)
  if (data.gcsCode) {
    consentGCS.textContent = data.gcsCode;
    consentGCSDesc.textContent = GCS_DESC[data.gcsCode] || "";
  } else {
    consentGCS.textContent = data.detected ? t("Sin datos") : "\u2014";
    consentGCSDesc.textContent = "";
  }

  // GCD — use calculated code (matches current signals), show network raw as secondary
  var gcdCalc = data.gcdCode;
  if (gcdCalc && data.detected) {
    consentGCD.textContent = gcdCalc;
    var lc = gcdLetters(gcdCalc), lr = gcdLetters(data.gcdRaw);
    consentGCDDesc.textContent = (data.gcdRaw && lr && lc && lr !== lc)
      ? t("Red: {gcd}", { gcd: data.gcdRaw })
      : "";
  } else {
    consentGCD.textContent = data.detected ? t("Sin datos") : "\u2014";
    consentGCDDesc.textContent = "";
  }

  // GCD decoded — always from CALCULATED code (matches current signals)
  var gcdData = decodeGCDString(gcdCalc);
  if (gcdData && data.detected) {
    consentGCDSection.classList.remove("hidden");
    consentGCDDecoded.innerHTML = "";
    var gcdTypes = ["ad_storage", "analytics_storage", "ad_user_data", "ad_personalization"];
    gcdTypes.forEach(function (type) {
      var entry = gcdData[type];
      if (!entry) return;
      var row = document.createElement("div");
      row.className = "cm-gcd-row";
      row.innerHTML =
        '<span class="cm-gcd-type">' + type + '</span>' +
        '<span class="cm-gcd-char">' + escapeHtml(entry.char) + '</span>' +
        '<span class="cm-gcd-meaning cm-gcd-' + entry.info.cls + '">' + entry.info.label + '</span>';
      consentGCDDecoded.appendChild(row);
    });
    // La cola (GPC, Consent Mode activo, defaults del contenedor) solo la sabe el hit real
    gcdFlagRows(decodeGCDFlags(data.gcdRaw)).forEach(function (r) {
      consentGCDDecoded.appendChild(gcdFlagRowEl(r));
    });
  } else {
    consentGCDSection.classList.add("hidden");
  }

  renderConsentFrameworks(data.frameworks);

  // Consent history
  if (data.consentHistory.length > 0) {
    consentHistorySection.classList.remove("hidden");
    consentHistoryBody.innerHTML = "";
    data.consentHistory.forEach(function (h) {
      var div = document.createElement("div");
      div.className = "cm-history-entry";

      var actionBadge = document.createElement("span");
      actionBadge.className = "cm-history-action cm-history-" + (h.action === "default" ? "default" : "update");
      actionBadge.textContent = h.action;

      var configPre = document.createElement("pre");
      configPre.className = "cm-history-config";
      var configObj = Object.assign({}, h.config);
      delete configObj.event;
      configPre.textContent = JSON.stringify(configObj, null, 2);

      div.appendChild(actionBadge);
      div.appendChild(configPre);
      consentHistoryBody.appendChild(div);
    });
  } else {
    consentHistorySection.classList.add("hidden");
  }

  // Hits de Google — solo los que llevan estado de consentimiento (gcs)
  var stateHits = data.networkHits.filter(function (h) { return h.gcs; });
  if (consentHitsEmpty) consentHitsEmpty.classList.toggle("hidden", stateHits.length > 0);
  if (stateHits.length > 0) {
    consentNetworkSection.classList.remove("hidden");
    consentNetworkBody.innerHTML = "";
    stateHits.slice().reverse().forEach(function (hit) {
      var div = document.createElement("div");
      var denied = hit.gcs === "G100";
      div.className = "cm-network-hit" + (denied ? " cm-hit-denied" : "");
      var time = new Date(hit.timestamp).toLocaleTimeString(AC_LOCALE, { hour12: false });
      div.title = "gcs=" + hit.gcs + (hit.gcd ? " · gcd=" + hit.gcd : "");
      div.innerHTML =
        '<span class="cm-net-time">' + time + '</span>' +
        '<span class="cm-net-vendor">' + escapeHtml(hit.vendor || "Google") + '</span>' +
        (hit.en ? '<span class="cm-net-event">' + escapeHtml(hit.en) + '</span>' : '') +
        '<span class="cm-net-spacer"></span>' +
        hitStatePill(hit.gcs);
      consentNetworkBody.appendChild(div);
    });
  } else {
    consentNetworkSection.classList.add("hidden");
  }
}

// TCF, GPP y GPC: una fila por marco que exista en la página
function renderConsentFrameworks(fw) {
  var sec = document.getElementById("consentFwSection");
  var body = document.getElementById("consentFwBody");
  if (!sec || !body) return;
  body.innerHTML = "";
  var filas = [];
  if (fw && fw.tcf) {
    var tc = fw.tcf;
    var txt, cls;
    if (tc.gdprApplies === false) {
      txt = t("La CMP dice que el RGPD no aplica a esta visita"); cls = "muted";
    } else if (!tc.purposes.length) {
      txt = t("Ningún propósito aceptado"); cls = "denied";
    } else {
      txt = t("Propósitos aceptados {lista}. Google (755) {g}. {n} proveedores con consentimiento", {
        lista: tc.purposes.join(", "), g: tc.google ? t("sí") : t("no"), n: tc.vendors });
      cls = tc.purposes.indexOf(1) !== -1 && tc.google ? "granted" : "denied";
    }
    filas.push({ type: "TCF v2", char: tc.cmpId ? String(tc.cmpId) : "-", info: { label: txt, cls: cls, title: tc.tcString } });
  }
  if (fw && fw.gpp) {
    var gp = fw.gpp;
    filas.push({ type: "GPP", char: gp.applicable.length ? String(gp.applicable.join(",")) : "-", info: gp.applicable.length && gp.applicable[0] !== -1
      ? { label: t("Secciones aplicadas {lista}", { lista: gp.applicable.join(", ") }), cls: "granted", title: gp.gppString }
      : { label: t("Ninguna sección aplica a esta visita"), cls: "muted", title: gp.gppString } });
  }
  if (fw && fw.gpc === true) {
    filas.push({ type: "GPC", char: "1", info: { label: t("El navegador pide no vender ni compartir datos"), cls: "denied" } });
  }
  filas.forEach(function (r) { body.appendChild(gcdFlagRowEl(r)); });
  sec.classList.toggle("hidden", !filas.length);
}

// Una sola píldora de estado por hit: ✓ (todo), parcial, ✕ (nada)
function hitStatePill(gcs) {
  if (!gcs || !/^G1[01][01]$/.test(gcs)) return "";
  var ad = gcs[2] === "1", an = gcs[3] === "1";
  var tip = "ads " + (ad ? "\u2713" : "\u2715") + " · analytics " + (an ? "\u2713" : "\u2715") + " (" + gcs + ")";
  if (ad && an) return '<span class="cm-hit-state cm-hit-ok" title="' + tip + '">\u2713</span>';
  if (!ad && !an) return '<span class="cm-hit-state cm-hit-no" title="' + tip + '">\u2715</span>';
  return '<span class="cm-hit-state cm-hit-mid" title="' + tip + '">' + t("parcial") + '</span>';
}

// ---- Calculadora GCD (pega cualquier valor gcd y lo decodifica) ----
function renderGcdCalc() {
  if (!consentGcdCalcInput || !consentGcdCalcOut) return;
  var raw = consentGcdCalcInput.value.trim();
  consentGcdCalcOut.innerHTML = "";
  if (!raw) return;
  var decoded = decodeGCDString(raw);
  if (!decoded) {
    consentGcdCalcOut.innerHTML = '<div class="cm-calc-invalid">' + t("Formato no reconocido. Un gcd válido empieza por 1 y sigue con un par de caracteres por señal, p. ej. 13p3p3p3p5l1") + '</div>';
    return;
  }
  Object.keys(decoded).forEach(function (type) {
    var entry = decoded[type];
    var row = document.createElement("div");
    row.className = "cm-gcd-row";
    row.innerHTML =
      '<span class="cm-gcd-type">' + type + '</span>' +
      '<span class="cm-gcd-char">' + escapeHtml(entry.char) + '</span>' +
      '<span class="cm-gcd-meaning cm-gcd-' + entry.info.cls + '">' + entry.info.label + '</span>';
    consentGcdCalcOut.appendChild(row);
  });
  gcdFlagRows(decodeGCDFlags(raw)).forEach(function (r) {
    consentGcdCalcOut.appendChild(gcdFlagRowEl(r));
  });
}
if (consentGcdCalcInput) consentGcdCalcInput.addEventListener("input", renderGcdCalc);

// ---- Sub-pestañas del Consent (Estado / Pings) ----
// Solo las de Consent (data-cmtab): Debug usa la misma clase para sus pestañas
document.querySelectorAll(".cm-tab[data-cmtab]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    document.querySelectorAll(".cm-tab[data-cmtab]").forEach(function (b) { b.classList.toggle("is-active", b === btn); });
    var key = btn.dataset.cmtab;
    var estado = document.getElementById("cmTabEstado");
    var hits = document.getElementById("cmTabHits");
    if (estado) estado.classList.toggle("hidden", key !== "estado");
    if (hits) hits.classList.toggle("hidden", key !== "hits");
  });
});

// ---- Popover "i" de los hits: qué significa "ping sin consentimiento" ----
if (consentHitsInfoBtn && consentHitsInfoPop) {
  consentHitsInfoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    consentHitsInfoPop.classList.toggle("hidden");
  });
  document.addEventListener("click", (e) => {
    if (consentHitsInfoPop.classList.contains("hidden")) return;
    if (consentHitsInfoPop.contains(e.target) || consentHitsInfoBtn.contains(e.target)) return;
    consentHitsInfoPop.classList.add("hidden");
  });
}

// ---- Copiar informe de Consent Mode (para compartir con el equipo) ----
function buildConsentReport(data) {
  var L = [];
  L.push("CONSENT MODE, " + (lastConsentHost || t("página actual")) + ", " + new Date().toLocaleString(AC_LOCALE));
  var choseAlready = CONSENT_TYPES.some(function (ct) { var sg = data.signals[ct.key]; return sg && sg.update; });
  L.push(t("Vigente") + ": " + (lastConsentFrase || consentBadge.textContent) + (data.gcsCode ? " (" + data.gcsCode + ")" : "") +
         " · " + t("Elección del usuario") + ": " + (choseAlready ? t("registrada") : t("pendiente (rige el default)")) +
         " · " + t("Versión") + ": " + (data.v2 ? "v2" : "v1") + (data.cmp ? " · CMP: " + data.cmp : ""));
  L.push("wait_for_update: " + (data.waitForUpdate ? data.waitForUpdate + " ms" : t("no detectado")) +
         " · ads_data_redaction: " + (data.adsDataRedaction === null ? t("no detectado") : data.adsDataRedaction ? t("activo") : "off") +
         " · url_passthrough: " + (data.urlPassthrough === null ? t("no detectado") : data.urlPassthrough ? t("activo") : "off") +
         " · region: " + (data.regions.length ? data.regions.join(",") : "global"));
  L.push("");
  L.push(t("Señales") + ":");
  CONSENT_TYPES.forEach(function (ct) {
    var sig = data.signals[ct.key];
    if (!sig) return;
    var line = "  " + ct.key + ": " + (sig.current || "not set");
    if (sig.default && sig.update && sig.default !== sig.update) line += "  (default " + sig.default + " \u2192 " + sig.update + ")";
    else if (sig.default && !sig.update) line += "  (" + t("default, sin update") + ")";
    L.push(line);
  });
  var findings = auditConsent(data);
  L.push("");
  L.push(t("Auditoría") + ":");
  findings.forEach(function (f) { L.push("  [" + f.severity.toUpperCase() + "] " + f.message); });
  if (data.networkHits.length > 0) {
    L.push("");
    L.push(t("Hits de Google (últimos {n})", { n: data.networkHits.length }) + ":");
    data.networkHits.forEach(function (h) {
      L.push("  " + new Date(h.timestamp).toLocaleTimeString(AC_LOCALE, { hour12: false }) + "  " + (h.vendor || "Google") + (h.en ? " " + h.en : "") + (h.gcs ? "  gcs=" + h.gcs : "") + (h.gcs === "G100" ? "  [" + t("ping sin consentimiento") + "]" : ""));
    });
  }
  return L.join("\n");
}
if (consentCopyBtn) consentCopyBtn.addEventListener("click", async () => {
  if (!lastConsentData) { showStatus(t("Primero escanea la página"), "error"); return; }
  try {
    await navigator.clipboard.writeText(buildConsentReport(lastConsentData));
    showStatus(t("Informe de Consent Mode copiado"), "success");
  } catch (e) {
    showStatus(t("No se pudo copiar"), "error");
  }
});

async function runConsentScan() {
  // Solo comprobar (nunca pedir aquí): esta función corre al abrir el popup y
  // un permissions.request() sin gesto de usuario cerraría el popup.
  if (!await hasHostPermissions()) {
    const prompt = document.getElementById("consentPermPrompt");
    if (prompt) {
      consentResults.classList.add("hidden");
      prompt.classList.remove("hidden");
      renderPermissionPrompt(prompt, () => {
        prompt.classList.add("hidden");
        consentResults.classList.remove("hidden");
        runConsentScan();
      });
    }
    return;
  }
  {
    const prompt = document.getElementById("consentPermPrompt");
    if (prompt) prompt.classList.add("hidden");
    consentResults.classList.remove("hidden");
  }

  const tabId = await getActiveTabId();
  if (!tabId) {
    showStatus(t("No se pudo obtener la pestaña activa"), "error");
    return;
  }

  try {
    const tabObj = await chrome.tabs.get(tabId);
    lastConsentHost = tabObj.url ? new URL(tabObj.url).hostname : "";
  } catch (e) {}

  // Always re-inject in panel mode (page may have navigated)
  if (IS_PANEL) consentInterceptorInjected = false;

  // Inject network interceptor once
  if (!consentInterceptorInjected) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        func: consentNetworkInterceptor,
        world: "MAIN",
      });
      consentInterceptorInjected = true;
    } catch (e) {}
  }

  // Run the scan
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: scanConsentMode,
      world: "MAIN",
    });

    if (result && result.result) {
      var datos = result.result;
      try {
        const [fw] = await chrome.scripting.executeScript({
          target: { tabId },
          func: scanPrivacyFrameworks,
          world: "MAIN",
        });
        datos.frameworks = (fw && fw.result) || null;
      } catch (e2) { datos.frameworks = null; }
      renderConsentResults(datos);
    }
  } catch (e) {
    showStatus(t("Error al escanear: {msg}", { msg: e.message }), "error");
  }
}

// Manual scan button — el click es un gesto válido, así que aquí sí podemos pedir permisos
consentScanBtn.addEventListener("click", async () => {
  if (!await ensureHostPermissions()) {
    showStatus(t("Se necesitan permisos de acceso a la página"), "error");
    return;
  }
  consentInterceptorInjected = false;
  runConsentScan();
});

// Rules popover — renders CONSENT_AUDIT_RULES as an on-demand reference
(function initConsentRulesPopover() {
  const btn = document.getElementById("consentRulesBtn");
  const popover = document.getElementById("consentRulesPopover");
  const closeBtn = document.getElementById("consentRulesClose");
  const list = document.getElementById("consentRulesList");
  if (!btn || !popover || !list) return;

  let rendered = false;
  function renderRulesOnce() {
    if (rendered) return;
    // Acordeón compacto agrupado por severidad: una línea por regla,
    // la descripción sólo se muestra al desplegarla.
    const ORDER = [["error", t("Errores")], ["warn", t("Avisos")], ["info", "Info"]];
    ORDER.forEach(function (group) {
      const sevKey = group[0];
      const rules = CONSENT_AUDIT_RULES.filter(function (r) { return r.severity === sevKey; });
      if (rules.length === 0) return;

      const header = document.createElement("div");
      header.className = "cm-rules-group";
      header.innerHTML = '<span class="cm-rule-sev cm-rule-sev-' + sevKey + '">' + sevKey + '</span> ' + group[1] + ' (' + rules.length + ')';
      list.appendChild(header);

      rules.forEach(function (rule) {
        const item = document.createElement("details");
        item.className = "cm-rule cm-rule-" + rule.severity;

        const head = document.createElement("summary");
        head.className = "cm-rule-head";
        const title = document.createElement("span");
        title.className = "cm-rule-title";
        title.textContent = rule.title;
        head.appendChild(title);

        const desc = document.createElement("div");
        desc.className = "cm-rule-desc";
        desc.textContent = rule.description;

        item.appendChild(head);
        item.appendChild(desc);
        if (rule.docs) {
          const link = document.createElement("a");
          link.className = "cm-rule-link";
          link.href = rule.docs;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = t("Ver documentación") + " →";
          item.appendChild(link);
        }
        list.appendChild(item);
      });
    });
    rendered = true;
  }

  function open() {
    renderRulesOnce();
    popover.classList.remove("hidden");
    btn.setAttribute("aria-expanded", "true");
  }
  function close() {
    popover.classList.add("hidden");
    btn.setAttribute("aria-expanded", "false");
  }

  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    if (popover.classList.contains("hidden")) open(); else close();
  });
  if (closeBtn) closeBtn.addEventListener("click", close);
  document.addEventListener("click", function (e) {
    if (popover.classList.contains("hidden")) return;
    if (popover.contains(e.target) || btn.contains(e.target)) return;
    close();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !popover.classList.contains("hidden")) close();
  });
})();

// =============================================
// TAB: Recorrido de compra (antes Cookie Audit)
// =============================================
// El background graba cookies, navegación y hits (GA4, Google Ads, Meta) y
// devuelve un informe en códigos (rcEvaluar en recorrido.js). Aquí solo se
// pinta: cada código tiene su frase en RC_TEXTOS.

const rcInicio = document.getElementById("rcInicio");
const rcGrabando = document.getElementById("rcGrabando");
const rcEmpezarBtn = document.getElementById("rcEmpezarBtn");
const rcGclidBtn = document.getElementById("rcGclidBtn");
const rcFbclidBtn = document.getElementById("rcFbclidBtn");
const rcAviso = document.getElementById("rcAviso");
const rcPunto = document.getElementById("rcPunto");
const rcRecTexto = document.getElementById("rcRecTexto");
const rcTerminarBtn = document.getElementById("rcTerminarBtn");
const rcNuevoBtn = document.getElementById("rcNuevoBtn");
const rcInforme = document.getElementById("rcInforme");
const caResults = document.getElementById("caResults");

let rcActivo = false;
let rcPollTimer = null;
let rcPollVueltas = 0;
let rcRefrescoPendiente = null;
let caInitialSnapshot = null;
let caCurrentSnapshot = null;
let caTimelineEvents = [];
let caETLDplus1 = null;
let caActiveSubTab = "cookies";
let caShowAllCookies = false;

const CA_TWO_PART_TLDS = new Set([
  "co.uk","co.jp","co.kr","co.nz","co.za","co.in","co.il","co.id",
  "com.au","com.br","com.mx","com.ar","com.cn","com.tr","com.co","com.pe","com.ve",
  "com.sg","com.hk","com.tw","com.my","com.ph","com.pk","com.sa","com.eg",
  "org.uk","net.au","ac.uk","gov.uk","ne.jp","or.jp",
]);
function caGetETLDplus1(host) {
  if (!host) return "";
  // Una IP (127.0.0.1, entornos de desarrollo) es su propio "dominio", no "0.1"
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return host;
  const h = host.replace(/^www\./, "");
  const parts = h.split(".");
  if (parts.length <= 2) return h;
  const last2 = parts.slice(-2).join(".");
  if (CA_TWO_PART_TLDS.has(last2) && parts.length >= 3) return parts.slice(-3).join(".");
  return last2;
}


// Format a "hace X" / "en X" relative string from a unix ts (seconds) or ms delta.
function caRelTime(tsSec, now) {
  if (!tsSec) return "";
  now = now || (Date.now() / 1000);
  const diff = now - tsSec;
  const abs = Math.abs(diff);
  let text;
  if (abs < 60) text = Math.round(abs) + " s";
  else if (abs < 3600) text = Math.round(abs / 60) + " min";
  else if (abs < 86400) text = (abs / 3600).toFixed(1) + " h";
  else text = Math.round(abs / 86400) + " d";
  return diff >= 0 ? t("hace {x}", { x: text }) : t("en {x}", { x: text });
}


function caValidateCookieAttrs(cookie, eTLDplus1) {
  const issues = [];
  const isGA = cookie.name === "_ga" || /^_ga_/.test(cookie.name);
  const isGCL = cookie.name === "_gcl_au";
  const isFBP = cookie.name === "_fbp";
  if (!isGA && !isGCL && !isFBP) return issues;

  const dom = (cookie.domain || "").replace(/^\./, "").toLowerCase();
  const expectedDomain = (eTLDplus1 || "").toLowerCase();

  // Domain must cover the eTLD+1 and start with a leading dot so subdomains share it.
  if (expectedDomain) {
    if (dom !== expectedDomain) {
      issues.push({
        severity: "error",
        title: t("Domain del cookie no cubre el eTLD+1"),
        detail: t("Se esperaba \".{esperado}\" y está en \"{dominio}\". Los subdominios no compartirán la cookie y la sesión se romperá al cambiar de subdominio.", { esperado: expectedDomain, dominio: cookie.domain }),
      });
    } else if (!cookie.domain.startsWith(".")) {
      issues.push({
        severity: "warn",
        title: t("Falta el punto inicial en Domain"),
        detail: t("Domain \"{dominio}\" restringe la cookie al host exacto. Para compartir con subdominios debería ser \".{esperado}\".", { esperado: expectedDomain, dominio: cookie.domain }),
      });
    }
  }

  // SameSite: strict rompe navegación cross-site. Debe ser Lax o None.
  const ss = (cookie.sameSite || "").toLowerCase();
  if (ss === "strict") {
    issues.push({
      severity: "error",
      title: t("SameSite=Strict detectado"),
      detail: t("La cookie no se envía si el usuario llega desde otro sitio. Usa \"Lax\" (por defecto) o \"None\" si necesitas cross-domain."),
    });
  }
  if (ss === "no_restriction" || ss === "none") {
    if (!cookie.secure) {
      issues.push({
        severity: "error",
        title: t("SameSite=None sin Secure"),
        detail: t("Navegadores modernos descartan cookies con SameSite=None sin el flag Secure (requiere HTTPS)."),
      });
    }
  }

  // Session cookie (sin expires). _ga y _ga_* deben persistir ~2 años.
  if (cookie.session) {
    issues.push({
      severity: "warn",
      title: t("Cookie de sesión (sin Expires)"),
      detail: t("{nombre} se pierde al cerrar el navegador. GA4 configura 2 años por defecto. Revisa quién la está sobreescribiendo.", { nombre: cookie.name }),
    });
  }

  return issues;
}


// --- Sub-pestaña Cookies: tabla actual + perdidas; problemas como ⚠ con tooltip ---
function caRenderCookies(initial, cookies, eTLDplus1) {
  // "ver todas" usa la lista completa del snapshot actual (o inicial como fallback)
  const source = caShowAllCookies
    ? ((caCurrentSnapshot && caCurrentSnapshot.allCookies) || initial.allCookies || cookies)
    : cookies;
  const currentNames = new Set(source.map(c => c.name));
  const lost = (initial.cookies || []).filter(c => !currentNames.has(c.name));
  const total = ((caCurrentSnapshot && caCurrentSnapshot.allCookies) || initial.allCookies || []).length;
  let html = '<div class="ca-ck-bar">' +
    '<span>' + (caShowAllCookies
      ? (source.length === 1 ? t("1 cookie") : t("{n} cookies", { n: source.length }))
      : (source.length === 1 ? t("1 cookie de tracking") : t("{n} cookies de tracking", { n: source.length }))) + '</span>' +
    (total > 0 ? '<button type="button" class="ca-ck-toggle" data-catoggle>' + (caShowAllCookies ? t("ver solo tracking") : t("ver todas ({n})", { n: total })) + '</button>' : '') +
    '</div>';
  html += '<div class="ca-ck-table">';
  html += '<div class="ca-ck-row ca-ck-head"><span>Cookie</span><span>' + t("Dominio") + '</span><span>' + t("Expira") + '</span><span></span></div>';
  lost.forEach(function (c) {
    html += '<div class="ca-ck-row ca-ck-lost" title="' + t("Estaba al iniciar el audit y ya no existe") + '">' +
      '<span class="ca-mono">' + escapeHtml(c.name) + '</span>' +
      '<span>' + escapeHtml(c.domain || "") + '</span>' +
      '<span></span>' +
      '<span class="ca-ck-flag ca-ck-flag-lost">' + t("perdida") + '</span></div>';
  });
  source.forEach(function (c) {
    const issues = caValidateCookieAttrs(c, eTLDplus1).filter(i => i.severity !== "info");
    let tip = t("valor") + ": " + truncateValue(c.value || "");
    if (c.sameSite) tip += " · SameSite=" + c.sameSite;
    if (c.secure) tip += " · Secure";
    issues.forEach(function (i) { tip += "\n⚠ " + i.title + ": " + i.detail; });
    html += '<div class="ca-ck-row" title="' + escapeHtml(tip) + '">' +
      '<span class="ca-mono">' + escapeHtml(c.name) + '</span>' +
      '<span>' + escapeHtml(c.domain || "") + '</span>' +
      '<span>' + escapeHtml(formatCookieExpiry(c.expirationDate)) + '</span>' +
      (issues.length
        ? '<span class="ca-ck-flag ca-ck-flag-warn">⚠ ' + issues.length + '</span>'
        : '<span class="ca-ck-flag ca-ck-flag-ok">✓</span>') +
      '</div>';
  });
  html += '</div>';
  return html;
}

// --- Sub-pestaña Timeline: una línea por evento, diff en tooltip ---
function caRenderTimeline2(events) {
  if (!events.length) {
    return '<div class="dl-empty">' + t("Aún no hay eventos. Navega por la web con el audit activo y aparecerán aquí.") + '</div>';
  }
  let html = '<div class="ca-tl2-body">';
  events.slice().reverse().forEach(function (e) { html += caTl2Row(e); });
  html += '</div>';
  return html;
}

function caTl2Row(e) {
  const time = new Date(e.ts).toLocaleTimeString(AC_LOCALE, { hour12: false });
  let chip = "", chipCls = "ca-tl2-mut", main = "", extra = "", rowCls = "", tip = "";
  if (e.type === "nav") {
    chip = e.initial ? t("inicio") : "nav"; chipCls = "ca-tl2-nav";
    main = e.hostname || "";
    const adm = e.url && e.url.match(/[?&](gclid|gbraid|wbraid|dclid)=([^&#]+)/);
    if (adm) {
      extra = t("aterrizaje de anuncio ({param})", { param: adm[1] });
      rowCls += " ca-tl2-adclick";
      tip = adm[1] + "=" + adm[2];
    }
  } else if (e.type === "xdomain") {
    if (e.adClick) {
      chip = "ad click"; chipCls = "ca-tl2-ok";
      main = (e.fromETLD || "") + " → " + (e.toETLD || "");
      extra = t("aterrizaje de anuncio ({param})", { param: e.clickParam || "gclid" });
      rowCls = " ca-tl2-adclick";
    } else {
      chip = t("salto"); chipCls = "ca-tl2-nav";
      main = (e.fromETLD || "") + " → " + (e.toETLD || "");
      extra = e.hasLinker ? t("con _gl") : t("sin _gl");
    }
  } else if (e.type === "cookie") {
    const action = e.removed ? t("borrada") : (e.oldValue == null ? t("creada") : t("cambiada"));
    chip = action;
    chipCls = e.removed ? "ca-tl2-err" : (e.oldValue == null ? "ca-tl2-ok" : "ca-tl2-mut");
    main = e.name || "";
    if (e.removed && (e.name === "_ga" || /^_ga_/.test(e.name))) rowCls = " ca-tl2-critical";
    if (e.removed) {
      extra = ({ explicit: t("borrada por la web"), evicted: t("desalojada por el navegador"), expired: t("expirada") })[e.cause] || "";
    }
    tip = (e.oldValue ? truncateValue(e.oldValue) : "∅") + " → " + (e.newValue ? truncateValue(e.newValue) : "∅");
  } else if (e.type === "hit") {
    chip = ({ ga4: "GA4", ads: "Ads", meta: "Meta" })[e.plat] || e.plat; chipCls = "ca-tl2-ok";
    main = e.nombre || "";
    extra = e.value != null ? rcValor(e.value, e.cu) : t("sin importe");
  } else {
    chip = e.type || "?";
  }
  return '<div class="ca-tl2-row' + rowCls + '"' + (tip ? ' title="' + escapeHtml(tip) + '"' : '') + '>' +
    '<span class="ca-tl2-time">' + time + '</span>' +
    '<span class="ca-tl2-chip ' + chipCls + '">' + escapeHtml(chip) + '</span>' +
    '<span class="ca-tl2-main ca-mono">' + escapeHtml(main) + '</span>' +
    (extra ? '<span class="ca-tl2-extra">' + escapeHtml(extra) + '</span>' : '') +
    '</div>';
}


// ---- Helper: format cookie expiry as human-readable duration ----
function formatCookieExpiry(expirationDate) {
  if (!expirationDate) return t("Sesión");
  const now = Date.now() / 1000;
  const diff = expirationDate - now;
  if (diff <= 0) return t("Expirada");
  if (diff < 3600) return Math.round(diff / 60) + " min";
  if (diff < 86400) return Math.round(diff / 3600) + " h";
  if (diff < 86400 * 30) return Math.round(diff / 86400) + " d";
  if (diff < 86400 * 365) return t("{n} meses", { n: Math.round(diff / (86400 * 30)) });
  const years = diff / (86400 * 365);
  return years >= 1.9 ? t("{n} años", { n: Math.round(years) }) : t("{n} meses", { n: (years * 12).toFixed(0) });
}

// ---- Helper: truncate long cookie values ----
function truncateValue(val) {
  if (!val) return '';
  return val.length > 40 ? val.substring(0, 37) + '...' : val;
}


// ---------- Textos del informe ----------

const RC_PLAT = { ga4: "GA4", ads: "Google Ads", meta: "Meta", sesion: t("Sesión"), salto: t("Salida"), vuelta: t("Vuelta") };
const RC_NIVEL = { ok: t("Bien"), warn: t("Revisa"), mej: t("Mejorable"), err: t("Fallo"), info: "Info", wait: t("Esperando") };
const RC_GRUPO_NOMBRE = { ga4: "GA4", ads: "Google Ads", meta: "Meta" };

function rcC(v) { return "<code>" + escapeHtml(String(v == null ? "" : v)) + "</code>"; }
function rcE(v) { return escapeHtml(String(v == null ? "" : v)); }

function rcValor(v, cu) {
  if (v == null || v === "") return t("sin importe");
  const n = Number(v);
  const txt = isNaN(n) ? String(v) : n.toLocaleString(AC_LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return txt + (cu ? " " + cu : "");
}

function rcLista(nombres) {
  const l = nombres.map((g) => RC_GRUPO_NOMBRE[g] || g);
  if (l.length < 2) return l.join("");
  return l.slice(0, -1).join(", ") + " " + t("y") + " " + l[l.length - 1];
}

const RC_TEXTOS = {
  // 1. Aterrizaje
  "ga-sin-consent": () => t("analytics_storage denegado. GA4 manda pings sin cookies y no puede seguir al usuario"),
  "ga-cid": (p) => "client_id " + rcC(p.cid) + (p.tid ? " " + t("en {sitio}", { sitio: rcE(p.tid) }) : ""),
  "ga-no-visto": () => t("No llega ningún hit de GA4 a esta web"),
  "clic-perdido": (p) => t("La URL de prueba perdió el {param} al cargar. Una redirección lo quita y el clic no se atribuye", { param: rcC(p.param) }),
  "ads-sin-clic": () => t("No has entrado con gclid, así que no hay clic que seguir"),
  "ads-guardado": (p) => t("clic guardado en {cookie}", { cookie: rcC(p.cookie) }) + (p.sgtm ? " " + t("(desde servidor)") : ""),
  "comprobando": () => t("Comprobando la cookie del clic..."),
  "ads-sin-consent": (p) => t("ad_storage denegado, así que no se crea {cookie}. Es lo esperado sin consentimiento", { cookie: rcC(p.cookie) }),
  "ads-otro-clic": (p) => t("{cookie} guarda otro clic, no el {param} con el que has entrado", { cookie: rcC(p.cookie), param: rcE(p.param) }),
  "ads-no-guardado": (p) => t("Entraste con {param} pero no se creó {cookie}. Falta el Conversion Linker o no se dispara en esta página", { cookie: rcC(p.cookie), param: rcE(p.param) }),
  "meta-sin-clic": () => t("No has entrado con fbclid, así que no hay clic que seguir"),
  "meta-guardado": () => t("clic guardado en {cookie}", { cookie: rcC("_fbc") }),
  "meta-otro-clic": () => t("{cookie} guarda otro clic, no el {param} con el que has entrado", { cookie: rcC("_fbc"), param: "fbclid" }),
  "meta-sin-pixel": () => t("Entraste con fbclid pero no hay píxel de Meta en la página"),
  "meta-no-guardado": () => t("Entraste con fbclid pero el píxel no creó {cookie}", { cookie: rcC("_fbc") }),
  // 2. Navegación
  "ses-sin-consent": () => t("Sin consentimiento de analítica no hay sesión que comprobar"),
  "ses-pocos-datos": () => t("Pasa a otra página para comprobarla"),
  "ses-cid-cambia": (p) => t("El client_id cambió a mitad del recorrido ({antes} a {ahora}). GA4 lo cuenta como otro usuario", { antes: rcC(p.antes), ahora: rcC(p.ahora) }),
  "ses-caduca": (p) => t("Sesión nueva tras {min} min sin actividad. Es normal", { min: rcE(p.min) }),
  "ses-anuncio": () => t("Sesión nueva al volver a entrar desde un anuncio"),
  "ses-reinicio-tiempo": (p) => t("La sesión se reinició tras {min} min. Es normal si acortaste el tiempo de sesión de GA4; si no, algo borra la cookie {cookie}", { min: rcE(p.min), cookie: rcC("_ga_") }),
  "ses-reinicio": () => t("La sesión se reinició sin motivo. Algo borra o reescribe la cookie {cookie}", { cookie: rcC("_ga_") }),
  "ses-estable": () => t("Mismo client_id y misma sesión de principio a fin"),
  "vuelta-sin-hits": (p) => t("Vuelves desde {de} pero no llega ningún hit de GA4", { de: rcC(p.de) }),
  "vuelta-ignorada": (p) => t("Vuelves desde {de} y GA4 no la cuenta como referencia", { de: rcC(p.de) }),
  "vuelta-referencia": (p) => t("Vuelves desde {de}. Si no está en referencias no deseadas de GA4, la venta se atribuye a esa web", { de: rcC(p.de) }),
  "vuelta-limpia": (p) => t("Vuelves desde {de} sin romper la atribución", { de: rcC(p.de) }),
  "salto-sin-ga": (p) => t("a {a}, sin GA4. No afecta", { a: rcC(p.a) }),
  "comprobando-salto": (p) => t("a {a}. Mirando si tiene GA4...", { a: rcC(p.a) }),
  "salto-otra-prop": (p) => t("a {a}, con otra propiedad ({tid}). No comparten usuario", { a: rcC(p.a), tid: rcE(p.tid) }),
  "salto-sin-consent": (p) => t("a {a}. No se puede comparar el client_id", { a: rcC(p.a) }),
  "salto-ok": (p) => t("a {a} con el mismo client_id", { a: rcC(p.a) }),
  "salto-gl-ignorado": (p) => t("a {a} con {gl}, pero allí GA4 crea otro client_id. Añade los dos dominios en Configurar dominios de GA4", { a: rcC(p.a), gl: rcC("_gl") }),
  "salto-sin-gl": (p) => t("a {a} sin {gl}. Allí GA4 crea otro usuario. Añade los dos dominios en Configurar dominios de GA4", { a: rcC(p.a), gl: rcC("_gl") }),
  // 3. Compra
  "esperando-compra": () => t("Esperando la compra"),
  "ga-sin-compra": () => t("No se ha enviado ningún purchase"),
  "ga-compra": (p) => (p.varias ? rcE(p.tid) + ", " : "") + "purchase " + rcE(rcValor(p.value, p.cu)) +
    (p.txid ? ", transaction_id " + rcC(p.txid) : "") + (p.mismoCid ? ", " + t("mismo client_id") : ""),
  "ga-compra-sin-valor": () => t("Sin value. La venta llega sin importe"),
  "ga-compra-sin-moneda": () => t("Sin currency. GA4 descarta el importe"),
  "ga-compra-sin-txid": () => t("Sin transaction_id. GA4 no puede quitar duplicados"),
  "ga-compra-txid-relleno": (p) => t("transaction_id {v} no es un ID de pedido. GA4 junta en una todas las compras que lo llevan", { v: rcC(p.v) }),
  "ga-compra-otro-cid": () => t("Con otro client_id que al entrar. La venta no se une al anuncio"),
  "compra-repetida": (p) => t("Enviada {n} veces", { n: rcE(p.n) }),
  "ads-sin-conversion": () => t("No se ha visto la conversión. Si la mandas desde servidor o la importas de GA4, es normal"),
  "ads-sin-conversion-ni-clic": () => t("No se ha visto ninguna conversión de Google Ads"),
  "ads-conv": (p) => t("conversión {valor}", { valor: rcE(rcValor(p.value, p.cu)) }) + (p.clic ? " " + t("con {clic}", { clic: rcE(p.clic) }) : ""),
  "ads-conv-sin-valor": () => t("Sin value. La conversión llega sin importe"),
  "ads-conv-sin-moneda": () => t("Sin currency_code. Se usa la moneda de la cuenta"),
  "ads-conv-sin-clic": () => t("No lleva el clic. Google Ads no puede atribuirla"),
  "ads-conv-sin-clic-consent": () => t("Sin clic porque ad_storage está denegado"),
  "ads-conv-sin-oid": () => t("Sin transaction_id. Puede contarse dos veces"),
  "ads-conv-oid-relleno": (p) => t("transaction_id {v} no es un ID de pedido. Google Ads junta en una todas las conversiones que lo llevan", { v: rcC(p.v) }),
  "ads-conv-sin-em": () => t("Sin conversiones mejoradas"),
  "meta-sin-compra": () => t("No se ha visto el Purchase. Si lo mandas por CAPI, es normal"),
  "meta-compra": (p) => "Purchase " + rcE(rcValor(p.value, p.cu)) + (p.fbc ? " " + t("con {clic}", { clic: "fbc" }) : ""),
  "meta-compra-sin-valor": () => t("Sin value. La compra llega sin importe"),
  "meta-compra-sin-moneda": () => t("Sin currency. Meta descarta el importe"),
  "meta-compra-sin-fbc": () => t("Sin fbc. Meta no la une al clic"),
  "meta-compra-sin-eid": () => t("Sin eventID. Si también la mandas por CAPI se cuenta dos veces"),
};

function rcTexto(code, p) {
  const f = RC_TEXTOS[code];
  return f ? f(p || {}) : rcE(code);
}

// El motivo principal de una fila: su primera nota si la tiene (las notas van
// ordenadas de peor a mejor), si no su texto
function rcMotivo(fila) {
  if (!fila) return "";
  const n = fila.notas && fila.notas[0];
  // Los textos de salida empiezan por "a {dominio}": "Salida a otra.com sin _gl"
  const sep = fila.plat === "salto" && !n ? " " : ". ";
  return (RC_PLAT[fila.plat] || fila.plat) + sep + (n ? rcTexto(n.code, n.p) : rcTexto(fila.code, fila.p));
}

function rcVeredicto(v, activo) {
  const p = v.p || {};
  let titulo = "", texto = "";
  if (v.code === "v-fallo") {
    const bien = (p.bien || []).filter((g) => p.fallan.indexOf(g) === -1 && p.revisar.indexOf(g) === -1);
    const fallos = p.fallan.length > 1
      ? t("{lista} con fallos", { lista: rcLista(p.fallan) })
      : t("{lista} con un fallo", { lista: rcLista(p.fallan) });
    titulo = bien.length ? t("{lista} bien", { lista: rcLista(bien) }) + ", " + fallos : fallos;
    texto = rcMotivo(v.fila);
  } else if (v.code === "v-revisa") {
    titulo = t("Revisa {lista}", { lista: rcLista(p.revisar) });
    texto = rcMotivo(v.fila);
  } else if (v.code === "v-grabando") {
    titulo = t("Grabando");
    texto = t("Haz la compra y vuelve a abrir esta ventana en la página de gracias.");
  } else if (v.code === "v-sin-compra") {
    titulo = t("Recorrido sin compra");
    texto = t("No se ha visto ninguna compra. Repítelo hasta la página de gracias.");
  } else {
    titulo = t("Todo bien en {lista}", { lista: rcLista(p.bien || []) });
    texto = p.mejorable ? t("Hay detalles mejorables abajo.") : t("Cada plataforma recibe lo necesario para atribuir la venta.");
  }
  if (v.code === "v-grabando" && !activo) titulo = t("Sin datos");
  const cls = { err: "rc-v-err", warn: "rc-v-warn" }[v.nivel] || (v.code === "v-ok" ? "rc-v-ok" : "rc-v-mut");
  return '<div class="rc-veredicto ' + cls + '"><strong>' + rcE(titulo) + "</strong>" + (texto ? "<span>" + texto + "</span>" : "") + "</div>";
}

function rcSubtitulo(tr) {
  if (tr.id === "aterrizaje") {
    const ps = tr.p.params || [];
    return ps.length ? t("{lista} en la URL", { lista: rcLista(ps) }) : t("sin parámetros de anuncio");
  }
  if (tr.id === "navegacion") {
    const pg = tr.p.paginas, d = tr.p.dominios;
    return (pg === 1 ? t("1 página") : t("{n} páginas", { n: pg })) + (d > 1 ? ", " + t("{n} dominios", { n: d }) : "");
  }
  if (!tr.p.ts) return t("sin compra todavía");
  let ruta = "";
  try { ruta = new URL(tr.p.url).pathname; } catch (e) {}
  const hora = new Date(tr.p.ts).toLocaleTimeString(AC_LOCALE, { hour: "2-digit", minute: "2-digit" });
  return (ruta && ruta !== "/" ? ruta + ", " : "") + hora;
}

const RC_TRAMO = { aterrizaje: t("1. Aterrizaje"), navegacion: t("2. Navegación"), compra: t("3. Compra") };

function rcFilaHtml(f, activo) {
  let desc = rcTexto(f.code, f.p);
  if (f.notas && f.notas.length) {
    desc += '<ul class="rc-notas">' + f.notas.map((n) => "<li>" + rcTexto(n.code, n.p) + "</li>").join("") + "</ul>";
  }
  if (activo && (f.code === "ads-sin-clic" || f.code === "meta-sin-clic")) {
    const param = f.code === "ads-sin-clic" ? "gclid" : "fbclid";
    desc += '<button type="button" class="rc-mini" data-rc-prueba="' + param + '">' + t("Entrar con {param} de prueba", { param: param }) + "</button>";
  }
  return '<div class="rc-fila">' +
    '<span class="rc-plat">' + rcE(RC_PLAT[f.plat] || f.plat) + "</span>" +
    '<span class="rc-desc">' + desc + "</span>" +
    '<span class="rc-nivel rc-n-' + f.nivel + '">' + RC_NIVEL[f.nivel] + "</span></div>";
}

function rcInformeHtml(r) {
  const activo = !!(r.info && r.info.activo);
  let html = rcVeredicto(r.veredicto, activo);
  for (const tr of r.tramos) {
    if (!tr.filas.length) continue;
    html += '<div class="rc-tramo"><div class="rc-tramo-cab">' + RC_TRAMO[tr.id] +
      " <small>" + rcE(rcSubtitulo(tr)) + "</small></div>" +
      tr.filas.map((f) => rcFilaHtml(f, activo)).join("") + "</div>";
  }
  return html;
}

// ---------- Estado y acciones ----------

function rcMostrarAviso(texto) {
  if (!texto) { rcAviso.classList.add("hidden"); rcAviso.textContent = ""; return; }
  rcAviso.textContent = texto;
  rcAviso.classList.remove("hidden");
}

function rcPintar(state, report) {
  if (!state) {
    rcActivo = false;
    rcPararPoll();
    rcInicio.classList.remove("hidden");
    rcGrabando.classList.add("hidden");
    return;
  }
  rcActivo = !!state.active;
  rcInicio.classList.add("hidden");
  rcGrabando.classList.remove("hidden");
  rcMostrarAviso("");

  const fin = state.endTime || Date.now();
  const min = Math.max(0, Math.round((fin - state.startTime) / 60000));
  const paginas = (report && report.info && report.info.paginas) || 1;
  const dur = (min < 1 ? t("menos de 1 min") : min + " min") + ", " + (paginas === 1 ? t("1 página") : t("{n} páginas", { n: paginas }));
  rcRecTexto.innerHTML = (rcActivo ? t("Grabando en {sitio}", { sitio: rcE(state.startHostname) }) : t("Recorrido en {sitio}", { sitio: rcE(state.startHostname) })) +
    " <em>" + (rcActivo ? "" : t("terminado") + ", ") + rcE(dur) + "</em>";
  rcPunto.classList.toggle("rc-punto-off", !rcActivo);
  rcTerminarBtn.classList.toggle("hidden", !rcActivo);
  rcNuevoBtn.classList.toggle("hidden", rcActivo);

  try {
    rcInforme.innerHTML = report ? rcInformeHtml(report) : "";
  } catch (e) {
    console.error("[Copilot] Error al pintar el recorrido:", e);
    rcInforme.innerHTML = '<div class="dl-empty">' + t("No se pudo pintar el informe: {msg}", { msg: rcE(e.message) }) + "</div>";
  }

  caInitialSnapshot = state.snapshot;
  caCurrentSnapshot = state.current || state.snapshot;
  caTimelineEvents = state.timeline || [];
  caETLDplus1 = state.eTLDplus1 || caGetETLDplus1(state.startHostname);
  caRenderDetalle();

  if (rcActivo) rcEmpezarPoll(); else rcPararPoll();
}

// Al entrar en la herramienta (navigateTo) y en cada refresco
async function caLoadState() {
  const tabId = await getActiveTabId();
  if (!tabId) return;
  chrome.runtime.sendMessage({ type: "audit-get-state", tabId }, (resp) => {
    if (chrome.runtime.lastError) return;
    rcPintar(resp && resp.state, resp && resp.report);
  });
}

// Foto nueva de cookies además del informe (más cara, cada 15 s)
async function rcComprobar() {
  const tabId = await getActiveTabId();
  if (!tabId) return;
  chrome.runtime.sendMessage({ type: "audit-check", tabId }, (resp) => {
    if (chrome.runtime.lastError || !resp || !resp.ok) return;
    rcPintar(resp.state, resp.report);
  });
}

// Un solo diálogo con todo lo necesario. Tiene que ser lo primero del clic:
// tras un await Chrome ya no lo considera gesto del usuario.
async function rcPedirPermisos() {
  const pedir = { permissions: ["cookies", "webRequest"], origins: HOST_ORIGINS };
  try { if (await chrome.permissions.request(pedir)) return true; } catch (e) {}
  try { return await chrome.permissions.contains(pedir); } catch (e) { return false; }
}

async function caStartAudit(prueba) {
  const permisos = await rcPedirPermisos();
  if (!permisos) {
    rcMostrarAviso(t("Sin permiso para leer cookies y peticiones no se puede grabar el recorrido."));
    return;
  }
  const tabId = await getActiveTabId();
  if (!tabId) return;
  rcEmpezarBtn.disabled = true;
  chrome.runtime.sendMessage({ type: "audit-start", tabId, prueba: typeof prueba === "string" ? prueba : null }, (resp) => {
    rcEmpezarBtn.disabled = false;
    if (chrome.runtime.lastError || !resp || !resp.ok) {
      rcMostrarAviso(t("No se pudo empezar. Abre la web que quieres probar y vuelve a intentarlo."));
      return;
    }
    caLoadState();
  });
}

async function rcEntrarConPrueba(param) {
  if (!rcActivo) return caStartAudit(param);
  const tabId = await getActiveTabId();
  if (!tabId) return;
  chrome.runtime.sendMessage({ type: "audit-prueba", tabId, param }, () => {
    if (chrome.runtime.lastError) return;
    setTimeout(caLoadState, 500);
  });
}

async function caStopAudit() {
  const tabId = await getActiveTabId();
  if (!tabId) return;
  chrome.runtime.sendMessage({ type: "audit-stop", tabId }, () => {
    if (chrome.runtime.lastError) return;
    caLoadState();
  });
}

async function rcNuevo() {
  const tabId = await getActiveTabId();
  if (!tabId) return;
  chrome.runtime.sendMessage({ type: "audit-reset", tabId }, () => {
    if (chrome.runtime.lastError) return;
    caLoadState();
  });
}

function rcVisible() {
  const tab = document.getElementById("tabCrossDomain");
  return !!(tab && !tab.classList.contains("hidden"));
}

function rcEmpezarPoll() {
  if (rcPollTimer) return;
  rcPollVueltas = 0;
  rcPollTimer = setInterval(() => {
    if (!rcVisible() || !rcActivo) return;
    rcPollVueltas++;
    if (rcPollVueltas % 5 === 0) rcComprobar(); else caLoadState();
  }, 3000);
}

function rcPararPoll() {
  if (rcPollTimer) { clearInterval(rcPollTimer); rcPollTimer = null; }
}

// Cookies y cronología, plegado bajo el informe
function caRenderDetalle() {
  if (!caInitialSnapshot) { caResults.innerHTML = ""; return; }
  const prevScroll = (caResults.querySelector(".ca-tl2-body") || {}).scrollTop || 0;
  const cookies = (caCurrentSnapshot && caCurrentSnapshot.cookies) || caInitialSnapshot.cookies || [];
  const tl = caTimelineEvents.filter((e) => !(e.type === "cookie" && e.name && /^_ga_/.test(e.name) && !e.removed && e.oldValue));
  const tabs = [["cookies", "Cookies"], ["timeline", t("Cronología ({n})", { n: tl.length })]];
  let html = '<div class="cm-tabs">' + tabs.map((tb) =>
    '<button type="button" class="cm-tab' + (caActiveSubTab === tb[0] ? " is-active" : "") + '" data-catab="' + tb[0] + '">' + tb[1] + "</button>"
  ).join("") + "</div>";
  html += caActiveSubTab === "cookies"
    ? caRenderCookies(caInitialSnapshot, cookies, caETLDplus1)
    : caRenderTimeline2(tl);
  caResults.innerHTML = html;
  const tb = caResults.querySelector(".ca-tl2-body");
  if (tb && prevScroll) tb.scrollTop = prevScroll;
}

// El background avisa de cada evento; se agrupan para no repintar a cada cookie
chrome.runtime.onMessage.addListener((msg) => {
  if (!rcActivo || !rcVisible()) return;
  if (msg.type !== "audit-navigation" && msg.type !== "audit-timeline-event") return;
  if (rcRefrescoPendiente) return;
  rcRefrescoPendiente = setTimeout(() => { rcRefrescoPendiente = null; caLoadState(); }, 400);
});

rcEmpezarBtn.addEventListener("click", () => caStartAudit());
rcGclidBtn.addEventListener("click", () => rcEntrarConPrueba("gclid"));
rcFbclidBtn.addEventListener("click", () => rcEntrarConPrueba("fbclid"));
rcTerminarBtn.addEventListener("click", caStopAudit);
rcNuevoBtn.addEventListener("click", rcNuevo);

rcInforme.addEventListener("click", (e) => {
  const b = e.target.closest("[data-rc-prueba]");
  if (b) rcEntrarConPrueba(b.dataset.rcPrueba);
});

caResults.addEventListener("click", (e) => {
  if (e.target.closest("[data-catoggle]")) {
    caShowAllCookies = !caShowAllCookies;
    caRenderDetalle();
    return;
  }
  const btn = e.target.closest("[data-catab]");
  if (!btn) return;
  caActiveSubTab = btn.dataset.catab;
  caRenderDetalle();
});

// ---------- Ayuda ----------
const CA_HELP_CONTENT = `
  <section>
    <h4>Qué comprueba</h4>
    <p>Que lo que hace falta para atribuir una venta llega del anuncio a la compra, en el mismo navegador.</p>
    <ul>
      <li><strong>Aterrizaje</strong>. Si entras con <code>gclid</code> o <code>fbclid</code>, que se guarde en su cookie (<code>_gcl_aw</code>, <code>_fbc</code>) y que ninguna redirección lo pierda.</li>
      <li><strong>Navegación</strong>. Que GA4 mantenga el mismo client_id y la misma sesión, que los saltos a otros dominios tuyos lleven <code>_gl</code> y que la vuelta desde la pasarela de pago no se lleve la venta.</li>
      <li><strong>Compra</strong>. Que el purchase de GA4, la conversión de Google Ads y el Purchase de Meta lleven importe, moneda, ID de transacción y el clic.</li>
    </ul>
  </section>
  <section>
    <h4>Cómo usarlo</h4>
    <ol>
      <li>Abre la web y pulsa <strong>Entrar con gclid de prueba</strong> (o con fbclid). Recarga la página como si vinieras de un anuncio.</li>
      <li>Navega y compra como un cliente. Puedes cerrar esta ventana: sigue grabando, también en la pasarela.</li>
      <li>En la página de gracias, vuelve a abrirla y mira el informe.</li>
    </ol>
  </section>
  <section>
    <h4>Qué significa cada estado</h4>
    <dl class="ca-help-dl">
      <dt>Fallo</dt><dd>La venta no se atribuye o llega sin importe.</dd>
      <dt>Revisa</dt><dd>Puede estar bien según tu configuración, pero merece un vistazo.</dd>
      <dt>Mejorable</dt><dd>Funciona, pero falta algo que mejora la medición (conversiones mejoradas, transaction_id).</dd>
      <dt>Info</dt><dd>No afecta o es lo esperado (sin consentimiento, pasarela sin GA4).</dd>
    </dl>
  </section>
  <section>
    <h4>Límites</h4>
    <ul>
      <li>Solo ve lo que envía el navegador. Lo que mandes desde servidor (CAPI, sGTM, importación de GA4 a Google Ads) no aparece.</li>
      <li>Con el consentimiento denegado no hay cookies que seguir. Acepta el banner para probar el recorrido completo.</li>
    </ul>
  </section>
  <section>
    <h4>Cookies que sigue</h4>
    <dl class="ca-help-dl">
      <dt><code>_ga</code>, <code>_ga_&lt;ID&gt;</code></dt>
      <dd>Usuario y sesión de GA4. Si cambian a mitad del recorrido, GA4 lo cuenta como otro usuario u otra sesión.</dd>
      <dt><code>_gcl_aw</code>, <code>_gcl_dc</code>, <code>_gcl_gb</code>, <code>_gcl_ag</code></dt>
      <dd>Clic de Google Ads (<code>gclid</code>, <code>dclid</code>, <code>wbraid</code>, <code>gbraid</code>). El prefijo se puede cambiar en el Conversion Linker y con GTM de servidor son <code>FPGCLAW</code> y similares.</dd>
      <dt><code>_fbc</code>, <code>_fbp</code></dt>
      <dd>Clic y navegador para Meta.</dd>
    </dl>
  </section>
`;

const CA_HELP_CONTENT_EN = `
  <section>
    <h4>What it checks</h4>
    <p>That everything needed to attribute a sale makes it from the ad to the purchase, in the same browser.</p>
    <ul>
      <li><strong>Landing</strong>. If you arrive with <code>gclid</code> or <code>fbclid</code>, it gets stored in its cookie (<code>_gcl_aw</code>, <code>_fbc</code>) and no redirect drops it.</li>
      <li><strong>Browsing</strong>. GA4 keeps the same client_id and session, jumps to your other domains carry <code>_gl</code>, and coming back from the payment gateway doesn't steal the sale.</li>
      <li><strong>Purchase</strong>. The GA4 purchase, the Google Ads conversion and the Meta Purchase carry value, currency, transaction ID and the click.</li>
    </ul>
  </section>
  <section>
    <h4>How to use it</h4>
    <ol>
      <li>Open the site and press <strong>Enter with test gclid</strong> (or fbclid). It reloads the page as if you came from an ad.</li>
      <li>Browse and buy like a customer. You can close this window, it keeps recording, also on the payment gateway.</li>
      <li>On the thank you page, open it again and read the report.</li>
    </ol>
  </section>
  <section>
    <h4>What each status means</h4>
    <dl class="ca-help-dl">
      <dt>Fail</dt><dd>The sale isn't attributed or arrives without a value.</dd>
      <dt>Check</dt><dd>It may be fine depending on your setup, but it's worth a look.</dd>
      <dt>Improvable</dt><dd>It works, but something that improves measurement is missing (enhanced conversions, transaction_id).</dd>
      <dt>Info</dt><dd>No impact or expected (no consent, gateway without GA4).</dd>
    </dl>
  </section>
  <section>
    <h4>Limits</h4>
    <ul>
      <li>It only sees what the browser sends. Anything you send from a server (CAPI, sGTM, GA4 import into Google Ads) doesn't show up.</li>
      <li>With consent denied there are no cookies to follow. Accept the banner to test the full journey.</li>
    </ul>
  </section>
  <section>
    <h4>Cookies it follows</h4>
    <dl class="ca-help-dl">
      <dt><code>_ga</code>, <code>_ga_&lt;ID&gt;</code></dt>
      <dd>GA4 user and session. If they change mid-journey, GA4 counts it as another user or session.</dd>
      <dt><code>_gcl_aw</code>, <code>_gcl_dc</code>, <code>_gcl_gb</code>, <code>_gcl_ag</code></dt>
      <dd>Google Ads click (<code>gclid</code>, <code>dclid</code>, <code>wbraid</code>, <code>gbraid</code>). The prefix can be changed in the Conversion Linker, and with server-side GTM they are <code>FPGCLAW</code> and similar.</dd>
      <dt><code>_fbc</code>, <code>_fbp</code></dt>
      <dd>Click and browser for Meta.</dd>
    </dl>
  </section>
`;

(function initCookieAuditHelp() {
  const popover = document.getElementById("caHelpPopover");
  const body = document.getElementById("caHelpBody");
  const closeBtn = document.getElementById("caHelpClose");
  const btns = Array.from(document.querySelectorAll("[data-rc-ayuda]"));
  if (!popover || !body || !btns.length) return;
  const close = () => popover.classList.add("hidden");
  btns.forEach((btn) => btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!body.innerHTML) body.innerHTML = AC_LANG === "en" ? CA_HELP_CONTENT_EN : CA_HELP_CONTENT;
    popover.classList.toggle("hidden");
  }));
  if (closeBtn) closeBtn.addEventListener("click", close);
  document.addEventListener("click", (e) => {
    if (popover.classList.contains("hidden")) return;
    if (popover.contains(e.target) || btns.some((b) => b.contains(e.target))) return;
    close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !popover.classList.contains("hidden")) close();
  });
})();


// =============================================
// TAB: Lab — Inject & Block
// =============================================

const labBlockUrl = document.getElementById("labBlockUrl");
const labBlockAddBtn = document.getElementById("labBlockAddBtn");
const labBlockList = document.getElementById("labBlockList");
const labGtmEnabled = document.getElementById("labGtmEnabled");
const labGtmId = document.getElementById("labGtmId");
const labDlEnabled = document.getElementById("labDlEnabled");
const labDlCode = document.getElementById("labDlCode");
const labDlPushBtn = document.getElementById("labDlPushBtn");
const labSaveBtn = document.getElementById("labSaveBtn");
const labClearBtn = document.getElementById("labClearBtn");
const labStatus = document.getElementById("labStatus");
const labBlocksBadge = document.getElementById("labBlocksBadge");

let labBlocks = []; // { id, pattern, enabled }
let labNextRuleId = 1000;
let labDomain = null; // eTLD+1 donde actúa el Lab (null = configuración antigua, todas las webs)

// eTLD+1 de la pestaña activa: es el dominio que toma el Lab al guardar
async function labDominioActual() {
  try {
    const tabId = await getActiveTabId();
    const tab = tabId && await chrome.tabs.get(tabId);
    if (!tab || !tab.url || !tab.url.startsWith("http")) return null;
    return caGetETLDplus1(new URL(tab.url).hostname);
  } catch (e) {
    return null;
  }
}

function labHayAlgoActivo() {
  return labBlocks.some(b => b.enabled) || !!(labGtmEnabled && labGtmEnabled.checked) || !!(labDlEnabled && labDlEnabled.checked);
}

// Línea que dice en qué web actúa el Lab
async function labPintarAmbito() {
  const el = document.getElementById("labScope");
  if (!el) return;
  const aqui = await labDominioActual();
  el.classList.remove("lab-scope-warn");
  if (labDomain && labHayAlgoActivo()) {
    el.textContent = labDomain === aqui || !aqui
      ? t("Activo solo en {dominio} y sus subdominios.", { dominio: labDomain })
      : t("Activo en {dominio}. Si guardas aquí, pasa a {aqui}.", { dominio: labDomain, aqui: aqui });
  } else if (labHayAlgoActivo()) {
    el.textContent = t("Activo en todas las webs. Guarda para limitarlo a {aqui}.", { aqui: aqui || t("esta web") });
    el.classList.add("lab-scope-warn");
  } else {
    el.textContent = t("Al guardar, solo actuará en {aqui} y sus subdominios.", { aqui: aqui || t("esta web") });
  }
}

// ---- Reflect feature state visually on cards ----
function updateLabCardStates() {
  const setActive = (feature, isActive) => {
    const card = document.querySelector(`.lab-card[data-lab-feature="${feature}"]`);
    if (card) card.classList.toggle("is-active", !!isActive);
  };
  setActive("gtm", labGtmEnabled && labGtmEnabled.checked);
  setActive("datalayer", labDlEnabled && labDlEnabled.checked);

  // Blocks card is active if any enabled block exists
  const activeBlocks = labBlocks.filter(b => b.enabled).length;
  setActive("blocks", activeBlocks > 0);

  // Update badge
  if (labBlocksBadge) {
    if (activeBlocks > 0) {
      labBlocksBadge.textContent = String(activeBlocks);
      labBlocksBadge.hidden = false;
    } else {
      labBlocksBadge.hidden = true;
    }
  }
  labPintarAmbito();
}

// ---- Load saved config ----
async function labLoadConfig() {
  const { labConfig } = await chrome.storage.local.get("labConfig");
  if (!labConfig) {
    renderLabBlocks();
    return;
  }

  labBlocks = labConfig.blocks || [];
  labNextRuleId = labConfig.nextRuleId || 1000;
  labDomain = labConfig.domain || null;

  if (labConfig.gtm) {
    labGtmEnabled.checked = labConfig.gtm.enabled || false;
    labGtmId.value = labConfig.gtm.containerId || "";
  }
  if (labConfig.dataLayer) {
    labDlEnabled.checked = labConfig.dataLayer.enabled || false;
    labDlCode.value = labConfig.dataLayer.code || "";
  }

  renderLabBlocks();
  updateLabCardStates();
}

// ---- Save config ----
async function labSaveConfig() {
  labDomain = (await labDominioActual()) || labDomain;
  const config = {
    domain: labDomain,
    blocks: labBlocks,
    nextRuleId: labNextRuleId,
    gtm: {
      enabled: labGtmEnabled.checked,
      containerId: labGtmId.value.trim(),
    },
    dataLayer: {
      enabled: labDlEnabled.checked,
      code: labDlCode.value.trim(),
    },
  };
  await chrome.storage.local.set({ labConfig: config });
  labPintarAmbito();
}

// ---- Block management ----
function labAddBlock(pattern) {
  // Don't add duplicates
  if (labBlocks.some(b => b.pattern === pattern)) return;
  const id = labNextRuleId++;
  labBlocks.push({ id, pattern, enabled: true });
  renderLabBlocks();
}

function labRemoveBlock(id) {
  labBlocks = labBlocks.filter(b => b.id !== id);
  renderLabBlocks();
}

function labToggleBlock(id) {
  const block = labBlocks.find(b => b.id === id);
  if (block) block.enabled = !block.enabled;
  renderLabBlocks();
}

function renderLabBlocks() {
  if (!labBlockList) return;
  updateLabCardStates();
  if (labBlocks.length === 0) {
    labBlockList.innerHTML = '<div class="lab-block-empty">' + t("Aún no hay reglas. Añade desde los atajos o escribe un patrón.") + '</div>';
    return;
  }
  labBlockList.innerHTML = labBlocks.map(b => `
    <div class="lab-block-item ${b.enabled ? "" : "lab-block-disabled"}">
      <label class="lab-block-toggle">
        <input type="checkbox" ${b.enabled ? "checked" : ""} data-block-id="${b.id}">
      </label>
      <span class="lab-block-pattern">${escapeHtml(b.pattern)}</span>
      <button class="lab-block-remove" data-block-id="${b.id}" title="${t("Eliminar")}"><svg class="icon icon-sm"><use href="#i-x"/></svg></button>
    </div>
  `).join("");

  labBlockList.querySelectorAll("input[data-block-id]").forEach(cb => {
    cb.addEventListener("change", () => labToggleBlock(parseInt(cb.dataset.blockId)));
  });
  labBlockList.querySelectorAll(".lab-block-remove").forEach(btn => {
    btn.addEventListener("click", () => labRemoveBlock(parseInt(btn.dataset.blockId)));
  });
}

// ---- Apply blocking rules via declarativeNetRequest ----
// En cola: dos llamadas solapadas leerían las mismas reglas y la segunda
// intentaría añadir IDs que la primera ya creó.
let labApplyQueue = Promise.resolve();
function labApplyBlockRules() {
  labApplyQueue = labApplyQueue.then(labApplyBlockRulesNow, labApplyBlockRulesNow);
  return labApplyQueue;
}

async function labApplyBlockRulesNow() {
  // Guard: declarativeNetRequest may not be available if extension wasn't reloaded after manifest change
  if (!chrome.declarativeNetRequest) {
    labShowStatus(t("Recarga la extensión en chrome://extensions para activar el bloqueo de requests"));
    return;
  }

  try {
    // Remove all existing lab rules (IDs >= 1000)
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const labRuleIds = existingRules.filter(r => r.id >= 1000).map(r => r.id);

    // Build new rules from enabled blocks
    const addRules = labBlocks.filter(b => b.enabled).map(b => ({
      id: b.id,
      priority: 1,
      action: { type: "block" },
      condition: {
        urlFilter: b.pattern,
        // Solo las peticiones que lanza la web del Lab (y sus subdominios)
        ...(labDomain ? { initiatorDomains: [labDomain] } : {}),
        resourceTypes: ["script", "xmlhttprequest", "sub_frame", "image", "stylesheet", "font", "media", "ping", "other"],
      },
    }));

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: labRuleIds,
      addRules: addRules,
    });
  } catch (err) {
    console.error("Lab — Error applying block rules:", err);
    labShowStatus(t("Error en bloqueo: {msg}", { msg: err.message }));
  }
}

// ---- Save & Reload ----
async function labSaveAndReload() {
  if (!await ensureHostPermissions()) {
    labShowStatus(t("Se necesitan permisos de acceso a páginas web"));
    return;
  }

  await labSaveConfig();
  await labApplyBlockRules();

  // Verify rules were applied
  if (chrome.declarativeNetRequest) {
    const applied = await chrome.declarativeNetRequest.getDynamicRules();
    const labRules = applied.filter(r => r.id >= 1000);
    console.log("[Lab] Reglas de bloqueo activas:", labRules);
    if (labRules.length > 0) {
      labShowStatus(`${labRules.length} regla${labRules.length > 1 ? "s" : ""} activa${labRules.length > 1 ? "s" : ""}. Recargando...`);
    } else {
      labShowStatus(t("Guardado. Recargando página..."));
    }
  } else {
    labShowStatus(t("Guardado. Recargando página..."));
  }

  const tabId = await getActiveTabId();
  if (tabId) {
    chrome.tabs.reload(tabId);
  }
}

// ---- Push dataLayer NOW (immediate, no reload needed) ----
async function labPushDataLayerNow() {
  const code = labDlCode.value.trim();
  if (!code) return;

  let parsed;
  try {
    parsed = JSON.parse(code);
  } catch (e) {
    labShowStatus(t("Solo JSON válido (comillas dobles), p. ej. {ejemplo}", { ejemplo: '{"event": "test"}' }));
    return;
  }

  const tabId = await getActiveTabId();
  if (!tabId) return;

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (data) => {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push(data);
        console.log("%c[Lab]%c dataLayer.push →", "background:#7c3aed;color:#fff;padding:2px 6px;border-radius:3px;font-weight:bold", "color:#a78bfa", data);
      },
      args: [parsed],
      world: "MAIN",
    });
    labShowStatus(t("Push al dataLayer ejecutado"));
  } catch (err) {
    labShowStatus("Error: " + err.message);
  }
}

// ---- Clear all ----
async function labClearAll() {
  labBlocks = [];
  labNextRuleId = 1000;
  labDomain = null;
  labGtmEnabled.checked = false;
  labGtmId.value = "";
  labDlEnabled.checked = false;
  labDlCode.value = "";
  renderLabBlocks();
  updateLabCardStates();
  await labSaveConfig();
  await labApplyBlockRules();
  labShowStatus(t("Todo limpiado"));
}

function labShowStatus(msg) {
  if (!labStatus) return;
  labStatus.textContent = msg;
  labStatus.classList.remove("hidden");
  setTimeout(() => labStatus.classList.add("hidden"), 3000);
}

// ---- Quick block buttons ----
document.querySelectorAll(".lab-quick-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    labAddBlock(btn.dataset.pattern);
  });
});

// ---- Event listeners ----
if (labBlockAddBtn) {
  labBlockAddBtn.addEventListener("click", () => {
    const pattern = labBlockUrl.value.trim();
    if (pattern) {
      labAddBlock(pattern);
      labBlockUrl.value = "";
    }
  });
}
if (labBlockUrl) {
  labBlockUrl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") labBlockAddBtn.click();
  });
}
if (labDlPushBtn) labDlPushBtn.addEventListener("click", labPushDataLayerNow);
if (labSaveBtn) labSaveBtn.addEventListener("click", labSaveAndReload);
if (labClearBtn) labClearBtn.addEventListener("click", labClearAll);

// Reflect toggle state on cards immediately
if (labGtmEnabled) labGtmEnabled.addEventListener("change", updateLabCardStates);
if (labDlEnabled) labDlEnabled.addEventListener("change", updateLabCardStates);

// El interruptor va dentro de la cabecera: su clic no debe plegar la tarjeta.
// (Antes era un onclick en el HTML, que la CSP de MV3 bloquea.)
document.querySelectorAll("#tabLab .lab-card-header .lab-switch").forEach((sw) => {
  sw.addEventListener("click", (e) => e.stopPropagation());
});

// Collapsible cards — click or Enter/Space on header toggles body; aria-expanded drives chevron
document.querySelectorAll("#tabLab .lab-card-header").forEach((header) => {
  const toggle = () => {
    const card = header.closest(".lab-card");
    if (!card) return;
    const willExpand = card.classList.contains("is-collapsed");
    card.classList.toggle("is-collapsed", !willExpand);
    header.setAttribute("aria-expanded", String(willExpand));
  };
  header.addEventListener("click", toggle);
  header.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  });
});

// ---- Sombra inferior: avisa de que hay más contenido debajo ----
// En el popup se desplaza el body; en el panel, la pestaña visible.
(function () {
  var sombra = document.createElement("div");
  sombra.className = "scroll-sombra";
  sombra.setAttribute("aria-hidden", "true");
  document.body.appendChild(sombra);
  var pendiente = false;
  function quedan(el) { return el ? el.scrollHeight - el.clientHeight - el.scrollTop : 0; }
  function medir() {
    pendiente = false;
    var resto = IS_PANEL
      ? quedan(document.querySelector(".tab-content:not(.hidden)"))
      : quedan(document.scrollingElement);
    var hayMas = resto > 4;
    if (sombra.classList.contains("is-visible") !== hayMas) sombra.classList.toggle("is-visible", hayMas);
  }
  function pedir() {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(medir);
  }
  document.addEventListener("scroll", pedir, true);
  window.addEventListener("resize", pedir);
  new MutationObserver(pedir).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "open"] });
  document.addEventListener("toggle", pedir, true);
  pedir();
})();
