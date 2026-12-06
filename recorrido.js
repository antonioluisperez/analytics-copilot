// =====================================================================
// Recorrido de compra: captura de hits (GA4, Google Ads, Meta) y veredicto
// =====================================================================
// Lo carga background.js con importScripts y usa su estado (auditState,
// getETLDplus1, captureAuditSnapshot, addTimelineEvent, persistAuditState).
//
// Los hits llegan por webRequest (permiso opcional), así que se graban aunque
// el popup esté cerrado, aunque GA4 los mande en lote dentro del cuerpo del
// POST y aunque la página navegue justo después de enviarlos.
//
// rcEvaluar() no devuelve textos sino códigos con parámetros. El popup los
// convierte en frases (y así se pueden traducir sin tocar la lógica).

const RC_MAX_HITS = 400;
const RC_PARAMS_ADS = ["gclid", "wbraid", "gbraid", "dclid"];
const RC_PARAMS_CLIC = RC_PARAMS_ADS.concat(["fbclid"]);
const RC_ESPERA_COOKIES = 3000;   // margen para que gtag y el píxel escriban sus cookies
const RC_INACTIVIDAD = 30 * 60 * 1000;
const RC_SESION_MINIMA = 5 * 60 * 1000; // el tiempo de sesión más corto que deja GA4

// ---------------------------------------------------------------------
// Lectura de las peticiones
// ---------------------------------------------------------------------

function rcParams(qs) {
  const o = {};
  try { for (const [k, v] of new URLSearchParams(qs)) o[k] = v; } catch (e) {}
  return o;
}

function rcHost(url) {
  try { return new URL(url).hostname; } catch (e) { return ""; }
}

function rcEtld(url) {
  return getETLDplus1(rcHost(url));
}

function rcCuerpo(details) {
  const rb = details.requestBody;
  if (!rb) return "";
  if (rb.formData) {
    const sp = new URLSearchParams();
    for (const k of Object.keys(rb.formData)) for (const v of rb.formData[k]) sp.append(k, v);
    return sp.toString();
  }
  if (rb.raw) {
    try {
      const dec = new TextDecoder();
      return rb.raw.map((p) => (p.bytes ? dec.decode(p.bytes) : "")).join("");
    } catch (e) {}
  }
  return "";
}

// Una petición puede llevar varios eventos (GA4 en lote) o ninguno que interese
function rcLeerHits(details) {
  let u;
  try { u = new URL(details.url); } catch (e) { return []; }
  const host = u.hostname, path = u.pathname;
  const ts = Math.round(details.timeStamp || Date.now());
  const out = [];

  // GA4, también en dominio propio (sGTM). En lote: la URL lleva lo común y
  // cada línea del cuerpo es un evento.
  if (/\/g\/collect$/.test(path)) {
    const base = rcParams(u.search);
    if (!/^G-/i.test(base.tid || "")) return out;
    const lineas = rcCuerpo(details).split(/\r?\n/).filter((l) => l.trim());
    const eventos = [];
    if (!lineas.length) {
      eventos.push(base);
    } else {
      const comun = {};
      for (const k of Object.keys(base)) {
        if (!/^(en|_et|ep\..*|epn\..*|pr\d+)$/.test(k)) comun[k] = base[k];
      }
      if (base.en) eventos.push(base);
      for (const l of lineas) eventos.push(Object.assign({}, comun, rcParams(l)));
    }
    for (const p of eventos) {
      if (!p.en) continue;
      out.push({
        k: "ga4", ts, tid: p.tid.toUpperCase(), en: p.en,
        cid: p.cid || null, sid: p.sid || null,
        ss: "_ss" in p, dl: p.dl || "", dr: p.dr || "", ir: p.ir === "1",
        gcs: p.gcs || null,
        value: p["epn.value"] != null ? p["epn.value"] : (p["ep.value"] != null ? p["ep.value"] : null),
        cu: p.cu || p["ep.currency"] || null,
        txid: p["ep.transaction_id"] || null,
      });
    }
    return out;
  }

  // Google Ads: solo las conversiones de verdad, que llevan label. Los pings
  // sin label son remarketing.
  const mAds = path.match(/\/pagead\/(?:1p-)?(?:view.?through)?conversion\/(\d{6,})/);
  if (mAds && /(googleadservices\.com|doubleclick\.net|googlesyndication\.com|(^|\.)google\.[a-z.]{2,7})$/.test(host)) {
    const p = Object.assign(rcParams(u.search), rcParams(rcCuerpo(details)));
    if (!p.label) return out;
    const clic = ["gclaw", "gclid", "gclgb", "wbraid", "gbraid", "gcldc", "dclid"].find((k) => p[k]);
    out.push({
      k: "ads", ts, aw: "AW-" + mAds[1], label: p.label,
      value: p.value || null, cu: p.currency_code || null,
      oid: p.oid || p.transaction_id || null,
      clic: clic || null, em: (p.em || "").length > 8, dl: p.url || "",
    });
    return out;
  }

  // Píxel de Meta (GET de imagen o POST con formulario)
  if (/(^|\.)facebook\.com$/.test(host) && /^\/tr\/?$/.test(path)) {
    const p = Object.assign(rcParams(u.search), rcParams(rcCuerpo(details)));
    if (!p.ev) return out;
    out.push({
      k: "meta", ts, id: p.id || null, ev: p.ev,
      value: p["cd[value]"] || null, cu: p["cd[currency]"] || null,
      eid: p.eid || null, fbc: p.fbc || null, fbp: p.fbp || null, dl: p.dl || "",
    });
  }
  return out;
}

function rcEsCompra(h) {
  return (h.k === "ga4" && h.en === "purchase") || h.k === "ads" || (h.k === "meta" && h.ev === "Purchase");
}

function rcGuardarHits(state, hits) {
  if (!state.hits) state.hits = [];
  for (const h of hits) {
    state.hits.push(h);
    if (rcEsCompra(h)) {
      addTimelineEvent(state, { type: "hit", plat: h.k, nombre: h.en || h.ev || h.label, value: h.value, cu: h.cu });
    }
  }
  // Tope: se quitan hits corrientes del medio, nunca las compras ni el aterrizaje
  let i = 50;
  while (state.hits.length > RC_MAX_HITS && i < state.hits.length) {
    if (rcEsCompra(state.hits[i])) i++;
    else state.hits.splice(i, 1);
  }
}

function rcOnRequest(details) {
  if (details.tabId == null || details.tabId < 0) return;
  if (!/\/g\/collect|\/pagead\/|facebook\.com\/tr/.test(details.url)) return;
  auditListo.then(() => {
    const state = auditState.get(details.tabId);
    if (!state || !state.active) return;
    const hits = rcLeerHits(details);
    if (!hits.length) return;
    rcGuardarHits(state, hits);
    persistAuditState();
  });
}

// chrome.webRequest solo existe con el permiso concedido. Se registra en el
// nivel superior del worker para que un hit lo despierte si estaba dormido.
function rcRegistrarColector() {
  const ev = chrome.webRequest && chrome.webRequest.onBeforeRequest;
  if (!ev || ev.hasListener(rcOnRequest)) return;
  ev.addListener(rcOnRequest, {
    urls: ["*://*/*collect*", "*://*/pagead/*", "*://*.facebook.com/tr*"],
  }, ["requestBody"]);
}

// ---------------------------------------------------------------------
// Aterrizajes (URL con gclid, wbraid, gbraid, dclid o fbclid)
// ---------------------------------------------------------------------

const RC_COOKIE_RELEVANTE = /^(.+_(aw|dc|gb|ag|au)|FPGCL\w+|FPAU|_fbc|_fbp|_ga|_ga_\w+)$/;

function rcMapaCookies(snap) {
  const o = {};
  for (const c of (snap && (snap.allCookies || snap.cookies)) || []) {
    if (RC_COOKIE_RELEVANTE.test(c.name)) o[c.name] = c.value;
  }
  return o;
}

function rcRegistrarAterrizaje(state, tabId, url) {
  let u;
  try { u = new URL(url); } catch (e) { return; }
  const params = {};
  for (const k of RC_PARAMS_CLIC) {
    const v = u.searchParams.get(k);
    if (v) params[k] = v;
  }
  if (!Object.keys(params).length) return;
  if (!state.landings) state.landings = [];
  if (state.landings.some((l) => l.url === url)) return;
  const l = { ts: Date.now(), url, host: u.hostname, params, gclsrc: u.searchParams.get("gclsrc") || "", cookies: null };
  state.landings.push(l);
  if (state.landings.length > 10) state.landings = state.landings.slice(-10);
  setTimeout(() => rcComprobarAterrizaje(state, tabId, l), RC_ESPERA_COOKIES);
}

async function rcComprobarAterrizaje(state, tabId, l) {
  if (!state.active) return;
  const snap = await captureAuditSnapshot(tabId).catch(() => null);
  if (!snap) return;
  state.current = snap;
  l.cookies = rcMapaCookies(snap);
  persistAuditState();
}

// Botones "Entrar con gclid/fbclid de prueba": recarga la página con el
// parámetro y apunta qué se mandó, para detectar si una redirección lo pierde.
function rcEntrarConPrueba(state, tabId, param) {
  let u;
  try { u = new URL(state.current ? state.current.url : state.startUrl); } catch (e) { return false; }
  const valor = (param === "fbclid" ? "IwAR_ACTEST_" : "AC_TEST_") + Date.now();
  u.searchParams.set(param, valor);
  state.prueba = { param, valor, ts: Date.now() };
  chrome.tabs.update(tabId, { url: u.toString() }).catch(() => {});
  return true;
}

// ---------------------------------------------------------------------
// Veredicto
// ---------------------------------------------------------------------

const RC_PESO = { err: 5, warn: 4, mej: 3, wait: 2, info: 1, ok: 0 };
const RC_GRUPO = { ga4: "ga4", sesion: "ga4", salto: "ga4", vuelta: "ga4", ads: "ads", meta: "meta" };

function rcFila(plat, nivel, code, p, notas) {
  return { plat, nivel, code, p: p || {}, notas: notas || [] };
}

// transaction_id que no es un ID de pedido, como una variable de GTM sin resolver
// o un valor fijo. GA4 y Google Ads quitan duplicados por este ID, así que todas
// las compras que lo lleven se quedan en una y se pierden ventas.
// GA4: support.google.com/analytics/answer/12313109
// Google Ads: support.google.com/google-ads/answer/6386790
function rcTxidRelleno(v) {
  const s = String(v).trim();
  return /^(undefined|null|nan|\(not set\)|not set|none|false|true|0|-)$/i.test(s) || /\{\{|\}\}|\$\{/.test(s);
}

function rcPeor(niveles) {
  let peor = "ok";
  for (const n of niveles) if (RC_PESO[n] > RC_PESO[peor]) peor = n;
  return peor;
}

// Cookie del clic de Google Ads: <prefijo>_aw|dc|gb|ag o FPGCLAW... (sGTM).
// Con varios prefijos (dos contenedores) gana la que guarda el clic `id`
function rcCookieClic(cookies, suf, id) {
  for (const name of Object.keys(cookies)) {
    if (new RegExp("^FPGCL" + suf + "$", "i").test(name)) return { name, value: cookies[name], sgtm: true };
  }
  let primera = null;
  for (const name of Object.keys(cookies)) {
    if (new RegExp("^.+_" + suf + "$", "i").test(name) && /^(GCL\.\d+\.|2\.\d+\.)/.test(cookies[name] || "")) {
      const ck = { name, value: cookies[name], sgtm: false };
      if (id && ck.value.indexOf(id) !== -1) return ck;
      if (!primera) primera = ck;
    }
  }
  return primera;
}

function rcSufijoAds(param, gclsrc) {
  if (param === "gclid") return /^(ds|3p\.ds)$/.test(gclsrc || "") ? "dc" : "aw";
  return { dclid: "dc", wbraid: "gb", gbraid: "ag" }[param] || null;
}

// Cookies vistas tras el aterrizaje: la foto a los 3 s, la última foto y las
// cookies creadas en la cronología.
function rcCookiesTras(state, l) {
  const o = Object.assign({}, rcMapaCookies(state.current), l.cookies || {});
  for (const e of state.timeline || []) {
    if (e.type === "cookie" && !e.removed && e.ts >= l.ts && e.newValue) o[e.name] = e.newValue;
  }
  return o;
}

function rcModa(lista) {
  const n = {};
  let mejor = null;
  for (const x of lista) {
    n[x] = (n[x] || 0) + 1;
    if (mejor == null || n[x] > n[mejor]) mejor = x;
  }
  return mejor;
}

// La misma conversión de Ads va a varios endpoints a la vez: se agrupan por
// label, value y una ventana de 5 s
function rcAgruparAds(hits) {
  const grupos = [];
  for (const h of hits) {
    const g = grupos.find((x) => x.label === h.label && (x.value || "") === (h.value || "") && Math.abs(x.ts - h.ts) < 5000);
    if (!g) { grupos.push(Object.assign({}, h)); continue; }
    if (!g.clic && h.clic) g.clic = h.clic;
    if (!g.em && h.em) g.em = true;
    if (!g.oid && h.oid) g.oid = h.oid;
    if (!g.cu && h.cu) g.cu = h.cu;
  }
  return grupos;
}

function rcEvaluar(state, ahora) {
  ahora = ahora || Date.now();
  const sitio = state.eTLDplus1 || getETLDplus1(state.startHostname);
  const tl = state.timeline || [];
  const hits = (state.hits || []).slice().sort((a, b) => a.ts - b.ts);
  const ga = hits.filter((h) => h.k === "ga4");
  const adsHits = hits.filter((h) => h.k === "ads");
  const meta = hits.filter((h) => h.k === "meta");
  const landings = state.landings || [];
  const terminado = !state.active;
  const desde = (ts) => ahora - ts;
  const cookiesAhora = rcMapaCookies(state.current || state.snapshot);

  // Con analytics_storage denegado GA4 manda pings sin cookies, con un
  // client_id que cambia en cada página: no sirven para comparar sesiones
  const concedido = (h) => !(h.gcs && /^G1/.test(h.gcs) && h.gcs[3] === "0");
  const gaSitio = ga.filter((h) => !h.dl || rcEtld(h.dl) === sitio);
  const tid = rcModa(gaSitio.map((h) => h.tid));
  const gaP = gaSitio.filter((h) => h.tid === tid && concedido(h));
  const gcs = (ga.filter((h) => h.gcs).pop() || {}).gcs || "";
  const adsDenegado = /^G1/.test(gcs) && gcs[2] === "0";
  const anaDenegado = /^G1/.test(gcs) && gcs[3] === "0";
  const hayPixel = meta.length > 0 || !!cookiesAhora._fbp;

  // ---------- 1. Aterrizaje ----------
  const f1 = [];
  // El último clic: la cookie guarda siempre el más reciente, así que si se
  // entra dos veces (o con el botón de prueba) se compara con ese
  const aterAds = landings.filter((l) => RC_PARAMS_ADS.some((k) => l.params[k])).pop();
  const aterMeta = landings.filter((l) => l.params.fbclid).pop();
  const prueba = state.prueba;
  const pruebaPerdida = prueba && desde(prueba.ts) > 6000 &&
    !landings.some((l) => l.params[prueba.param] === prueba.valor);

  if (anaDenegado) {
    f1.push(rcFila("ga4", "info", "ga-sin-consent"));
  } else if (gaP.length && gaP[0].cid) {
    f1.push(rcFila("ga4", "ok", "ga-cid", { cid: gaP[0].cid, tid }));
  } else if (ga.length) {
    f1.push(rcFila("ga4", "ok", "ga-cid", { cid: ga[0].cid, tid: ga[0].tid }));
  } else {
    f1.push(rcFila("ga4", terminado || desde(state.startTime) > 10000 ? "warn" : "wait", "ga-no-visto"));
  }

  if (prueba && prueba.param !== "fbclid" && pruebaPerdida) {
    f1.push(rcFila("ads", "err", "clic-perdido", { param: prueba.param }));
  } else if (!aterAds) {
    f1.push(rcFila("ads", "info", "ads-sin-clic", { prueba: "gclid" }));
  } else {
    const param = RC_PARAMS_ADS.find((k) => aterAds.params[k]);
    const id = aterAds.params[param];
    const suf = rcSufijoAds(param, aterAds.gclsrc);
    const ck = rcCookieClic(rcCookiesTras(state, aterAds), suf, id);
    const esperado = "_gcl_" + suf;
    if (ck && (ck.sgtm || suf === "gb" || suf === "ag" || (ck.value || "").indexOf(id) !== -1)) {
      f1.push(rcFila("ads", "ok", "ads-guardado", { param, cookie: ck.name, sgtm: ck.sgtm }));
    } else if (!aterAds.cookies && desde(aterAds.ts) < RC_ESPERA_COOKIES + 5000) {
      f1.push(rcFila("ads", "wait", "comprobando"));
    } else if (adsDenegado) {
      f1.push(rcFila("ads", "info", "ads-sin-consent", { param, cookie: esperado }));
    } else if (ck) {
      f1.push(rcFila("ads", "err", "ads-otro-clic", { param, cookie: ck.name }));
    } else {
      f1.push(rcFila("ads", "err", "ads-no-guardado", { param, cookie: esperado }));
    }
  }

  if (prueba && prueba.param === "fbclid" && pruebaPerdida) {
    f1.push(rcFila("meta", "err", "clic-perdido", { param: "fbclid" }));
  } else if (!aterMeta) {
    if (hayPixel) f1.push(rcFila("meta", "info", "meta-sin-clic", { prueba: "fbclid" }));
  } else {
    const id = aterMeta.params.fbclid;
    const fbc = rcCookiesTras(state, aterMeta)._fbc;
    if (fbc && fbc.indexOf(id) !== -1) {
      f1.push(rcFila("meta", "ok", "meta-guardado"));
    } else if (!aterMeta.cookies && desde(aterMeta.ts) < RC_ESPERA_COOKIES + 5000) {
      f1.push(rcFila("meta", "wait", "comprobando"));
    } else if (fbc) {
      f1.push(rcFila("meta", "err", "meta-otro-clic"));
    } else if (!hayPixel) {
      f1.push(rcFila("meta", "info", "meta-sin-pixel"));
    } else {
      f1.push(rcFila("meta", "err", "meta-no-guardado"));
    }
  }

  // ---------- 2. Navegación ----------
  const f2 = [];
  const navs = tl.filter((e) => e.type === "nav");
  const dominios = new Set(navs.map((e) => getETLDplus1(e.hostname || rcHost(e.url))).filter(Boolean));
  const saltos = tl.filter((e) => e.type === "xdomain" && !e.adClick);

  if (anaDenegado) {
    f2.push(rcFila("sesion", "info", "ses-sin-consent"));
  } else if (gaP.length < 2) {
    if (!terminado) f2.push(rcFila("sesion", "wait", "ses-pocos-datos"));
  } else {
    const notas = [];
    for (let i = 1; i < gaP.length; i++) {
      const a = gaP[i - 1], b = gaP[i];
      if (a.cid && b.cid && a.cid !== b.cid) {
        notas.push({ nivel: "err", code: "ses-cid-cambia", p: { antes: a.cid, ahora: b.cid } });
        continue;
      }
      if (!a.sid || !b.sid || a.sid === b.sid) continue;
      const hueco = b.ts - a.ts;
      const porAnuncio = landings.some((l) => l.ts >= a.ts - 1000 && l.ts <= b.ts + 1000) ||
        /[?&](gclid|wbraid|gbraid|dclid|fbclid|utm_source)=/.test(b.dl);
      if (hueco >= RC_INACTIVIDAD) notas.push({ nivel: "info", code: "ses-caduca", p: { min: Math.round(hueco / 60000) } });
      else if (porAnuncio) notas.push({ nivel: "info", code: "ses-anuncio" });
      else if (hueco >= RC_SESION_MINIMA) notas.push({ nivel: "warn", code: "ses-reinicio-tiempo", p: { min: Math.round(hueco / 60000) } });
      else notas.push({ nivel: "err", code: "ses-reinicio" });
    }
    const unicas = [];
    for (const n of notas) if (!unicas.some((x) => x.code === n.code)) unicas.push(n);
    if (!unicas.length) {
      f2.push(rcFila("sesion", "ok", "ses-estable"));
    } else {
      unicas.sort((x, y) => RC_PESO[y.nivel] - RC_PESO[x.nivel]);
      f2.push(rcFila("sesion", rcPeor(unicas.map((n) => n.nivel)), unicas[0].code, unicas[0].p,
        unicas.slice(1).map((n) => ({ code: n.code, p: n.p || {} }))));
    }
  }

  const vistos = new Set();
  saltos.forEach((s, i) => {
    const clave = s.fromETLD + ">" + s.toETLD;
    if (vistos.has(clave)) return;
    vistos.add(clave);
    const fin = (saltos[i + 1] && saltos[i + 1].ts) || Infinity;

    if (s.toETLD === sitio) {
      // Vuelta al sitio (típico al volver de la pasarela de pago)
      const tras = gaP.filter((h) => h.ts >= s.ts - 500 && h.ts < fin);
      const h = tras.find((x) => x.en === "page_view") || tras[0];
      if (!h) {
        f2.push(rcFila("vuelta", terminado ? "info" : "wait", "vuelta-sin-hits", { de: s.fromETLD }));
        return;
      }
      const drEtld = h.dr ? rcEtld(h.dr) : "";
      if (drEtld && drEtld !== sitio) {
        if (h.ir) f2.push(rcFila("vuelta", "ok", "vuelta-ignorada", { de: rcHost(h.dr) }));
        else f2.push(rcFila("vuelta", "warn", "vuelta-referencia", { de: rcHost(h.dr) }));
      } else {
        f2.push(rcFila("vuelta", "ok", "vuelta-limpia", { de: s.fromETLD }));
      }
      return;
    }

    // Salida a otro dominio: solo importa si allí también hay GA4
    const dest = ga.filter((h) => h.ts >= s.ts - 500 && h.ts < fin && rcEtld(h.dl) === s.toETLD);
    if (!dest.length) {
      if (terminado || desde(s.ts) > 8000 || fin !== Infinity) f2.push(rcFila("salto", "info", "salto-sin-ga", { a: s.to }));
      else f2.push(rcFila("salto", "wait", "comprobando-salto", { a: s.to }));
      return;
    }
    if (!dest.some((h) => h.tid === tid)) {
      f2.push(rcFila("salto", "info", "salto-otra-prop", { a: s.to, tid: dest[0].tid }));
      return;
    }
    const mismo = dest.find((h) => h.tid === tid && concedido(h));
    const antes = gaP.filter((h) => h.ts < s.ts).pop();
    if (!mismo || !antes) f2.push(rcFila("salto", "info", "salto-sin-consent", { a: s.to }));
    else if (antes && antes.cid && antes.cid === mismo.cid) f2.push(rcFila("salto", "ok", "salto-ok", { a: s.to, gl: s.hasLinker }));
    else if (s.hasLinker) f2.push(rcFila("salto", "err", "salto-gl-ignorado", { a: s.to }));
    else f2.push(rcFila("salto", "err", "salto-sin-gl", { a: s.to }));
  });

  // ---------- 3. Compra ----------
  const f3 = [];
  const comprasGa = ga.filter((h) => h.en === "purchase");
  const grupos = rcAgruparAds(adsHits);
  const comprasMeta = meta.filter((h) => h.ev === "Purchase");
  const hayCompra = comprasGa.length > 0 || grupos.length > 0 || comprasMeta.length > 0;
  const sinCompra = (pend) => (terminado || hayCompra ? pend : "wait");

  if (!comprasGa.length) {
    if (ga.length || !anaDenegado) f3.push(rcFila("ga4", sinCompra("warn"), hayCompra || terminado ? "ga-sin-compra" : "esperando-compra"));
  } else {
    const tids = [];
    for (const h of comprasGa) if (tids.indexOf(h.tid) === -1) tids.push(h.tid);
    tids.sort((a, b) => (a === tid ? -1 : b === tid ? 1 : 0));
    for (const t of tids) {
      const delTid = comprasGa.filter((h) => h.tid === t);
      const c = delTid[delTid.length - 1];
      const notas = [];
      if (c.value == null || c.value === "") notas.push({ nivel: "err", code: "ga-compra-sin-valor" });
      else if (!c.cu) notas.push({ nivel: "err", code: "ga-compra-sin-moneda" });
      if (!c.txid) notas.push({ nivel: "mej", code: "ga-compra-sin-txid" });
      else if (rcTxidRelleno(c.txid)) notas.push({ nivel: "err", code: "ga-compra-txid-relleno", p: { v: c.txid } });
      const cidInicio = (gaP[0] || {}).cid;
      const mismoCid = !!(cidInicio && c.cid === cidInicio);
      if (cidInicio && c.cid && !mismoCid && concedido(c)) notas.push({ nivel: "err", code: "ga-compra-otro-cid" });
      const repes = c.txid ? delTid.filter((h) => h.txid === c.txid).length : delTid.length;
      if (repes > 1) notas.push({ nivel: "warn", code: "compra-repetida", p: { n: repes } });
      notas.sort((x, y) => RC_PESO[y.nivel] - RC_PESO[x.nivel]);
      f3.push(rcFila("ga4", rcPeor(notas.map((n) => n.nivel)), "ga-compra",
        { tid: t, value: c.value, cu: c.cu, txid: c.txid, mismoCid, varias: tids.length > 1 },
        notas.map((n) => ({ code: n.code, p: n.p || {} }))));
    }
  }

  if (!grupos.length) {
    if (aterAds) f3.push(rcFila("ads", sinCompra("warn"), hayCompra || terminado ? "ads-sin-conversion" : "esperando-compra"));
    else if (hayCompra || terminado) f3.push(rcFila("ads", "info", "ads-sin-conversion-ni-clic"));
  } else {
    const g = grupos[grupos.length - 1];
    const notas = [];
    if (!g.value) notas.push({ nivel: "err", code: "ads-conv-sin-valor" });
    else if (!g.cu) notas.push({ nivel: "mej", code: "ads-conv-sin-moneda" });
    if (aterAds && !g.clic) notas.push(adsDenegado
      ? { nivel: "info", code: "ads-conv-sin-clic-consent" }
      : { nivel: "err", code: "ads-conv-sin-clic" });
    if (!g.oid) notas.push({ nivel: "mej", code: "ads-conv-sin-oid" });
    else if (rcTxidRelleno(g.oid)) notas.push({ nivel: "err", code: "ads-conv-oid-relleno", p: { v: g.oid } });
    if (!g.em) notas.push({ nivel: "mej", code: "ads-conv-sin-em" });
    notas.sort((x, y) => RC_PESO[y.nivel] - RC_PESO[x.nivel]);
    f3.push(rcFila("ads", rcPeor(notas.map((n) => n.nivel)), "ads-conv",
      { value: g.value, cu: g.cu, clic: g.clic, aw: g.aw, label: g.label, oid: g.oid },
      notas.map((n) => ({ code: n.code, p: n.p || {} }))));
  }

  if (!comprasMeta.length) {
    if (hayPixel || aterMeta) f3.push(rcFila("meta", sinCompra("warn"), hayCompra || terminado ? "meta-sin-compra" : "esperando-compra"));
  } else {
    const c = comprasMeta[comprasMeta.length - 1];
    const notas = [];
    if (!c.value) notas.push({ nivel: "err", code: "meta-compra-sin-valor" });
    else if (!c.cu) notas.push({ nivel: "err", code: "meta-compra-sin-moneda" });
    if (aterMeta && !c.fbc) notas.push({ nivel: "err", code: "meta-compra-sin-fbc" });
    if (!c.eid) notas.push({ nivel: "warn", code: "meta-compra-sin-eid" });
    const repes = c.eid ? comprasMeta.filter((h) => h.eid === c.eid).length : comprasMeta.length;
    if (repes > 1) notas.push({ nivel: "warn", code: "compra-repetida", p: { n: repes } });
    notas.sort((x, y) => RC_PESO[y.nivel] - RC_PESO[x.nivel]);
    f3.push(rcFila("meta", rcPeor(notas.map((n) => n.nivel)), "meta-compra",
      { value: c.value, cu: c.cu, fbc: !!c.fbc, eid: c.eid },
      notas.map((n) => ({ code: n.code, p: n.p || {} }))));
  }

  // ---------- Veredicto ----------
  const todas = f1.concat(f2, f3);
  const nivel = rcPeor(todas.map((f) => f.nivel));
  const grupoDe = (n) => {
    const g = [];
    for (const f of todas) if (f.nivel === n && g.indexOf(RC_GRUPO[f.plat]) === -1) g.push(RC_GRUPO[f.plat]);
    return g;
  };
  const fallan = grupoDe("err");
  const revisar = grupoDe("warn").filter((g) => fallan.indexOf(g) === -1);
  const primera = todas.find((f) => f.nivel === "err") || todas.find((f) => f.nivel === "warn") || null;
  let code;
  if (fallan.length) code = "v-fallo";
  else if (revisar.length) code = "v-revisa";
  else if (!hayCompra) code = terminado ? "v-sin-compra" : "v-grabando";
  else code = "v-ok";
  const bien = ["ga4", "ads", "meta"].filter((g) => f3.some((f) => RC_GRUPO[f.plat] === g && f.code.indexOf("-sin-") === -1 && (f.nivel === "ok" || f.nivel === "mej")));

  const ultimaCompra = hits.filter(rcEsCompra).pop();
  return {
    veredicto: { nivel, code, p: { fallan, revisar, bien, mejorable: todas.some((f) => f.nivel === "mej") }, fila: primera },
    tramos: [
      { id: "aterrizaje", p: { params: Object.keys(Object.assign({}, ...landings.map((l) => l.params))) }, filas: f1 },
      { id: "navegacion", p: { paginas: navs.length, dominios: dominios.size }, filas: f2 },
      { id: "compra", p: { ts: ultimaCompra ? ultimaCompra.ts : null, url: ultimaCompra ? ultimaCompra.dl : "" }, filas: f3 },
    ],
    info: {
      host: state.startHostname, inicio: state.startTime, fin: state.endTime || null,
      activo: !!state.active, paginas: navs.length, hits: hits.length,
    },
  };
}
