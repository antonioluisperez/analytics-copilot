# Analytics Copilot — Arquitectura y documentación técnica

---

## Archivos

```
manifest.json          Manifest V3. Permisos mínimos al instalar, opcionales bajo demanda
background.js          Service Worker. Hub central: mensajes, inyección, auditoría, Lab
recorrido.js           Motor del recorrido de compra (lo carga background.js)
_locales/              Nombre y descripción en español e inglés
icons/                 Iconos de la extensión (logo.svg fuente + PNG 16/32/48/128 + icons.svg sprite fuente)
ui/
  popup.html           UI del popup (Inicio + 10 herramientas, sprite SVG incrustado)
  panel.html           Panel DevTools (misma UI en modo panel)
                       El panel lateral de Chrome es popup.html?lateral (body.lateral-mode)
  popup.js             Lógica de todas las herramientas (popup y panel)
  i18n.js              Idiomas: t(), tDom() y setLang(). El texto en español es la clave
  en.js                Traducciones al inglés (I18N_EN)
  icono.js             Color del icono de la barra (también lo carga background.js)
  shot.html            Visor/editor de la última captura (pestaña propia)
  shot.js              Anotaciones sobre la captura (flechas, cajas, texto, difuminado)
  styles.css           Estilos del popup y panel
  fonts/               Instrument Sans (woff2, solo latin) con su licencia OFL
  devtools.html        Página DevTools que carga el panel
  devtools.js          Registra el panel en DevTools
content/
  time-travel-cs.js    CS dinámico — pide a background inyectar override de `Date`
  floating-widget.js   CS dinámico — widget flotante con features activas
  console-capture-cs.js CS dinámico (world MAIN) — captura console.* durante la captura
docs/                  Material de publicación (capturas finales, briefing de la landing,
                       notas de versión y ficha de la Store)
capturas/              Local, fuera de git: originales en bruto de las capturas
dist/                  Local, fuera de git: ZIPs de cada release
```

Convenciones del proyecto y reglas que no hay que repetir: `CLAUDE.md`.

---

## Herramientas (Inicio + 9 en el menú + Captura rápida en la cabecera)

### 1. Inicio (Home)
- Dashboard con estado de features activas (Lab, Time Travel)
- Acceso rápido a todas las herramientas
- Pie con el crédito del autor y el enlace "Proponer una mejora" (`#feedbackLink`), que abre
  las plantillas de issue del repo (`.github/ISSUE_TEMPLATE/`: idea y fallo). No envía nada

### 2. Tag Scanner
- Escanea la página para detectar herramientas de tracking instaladas
- Detecta: GTM, GA4, Google Ads, Meta Pixel, TikTok Pixel, Hotjar, Clarity, Segment, etc.
- Toggle de bloqueo inline por herramienta (con banner de recarga)
- Aviso de `page_view` de GA4 duplicado en la tarjeta de GA4 (`ga4DuplicatePageViews`): mismo ID
  y misma `dl` en hits distintos separados ≤ 3 s, leídos de las performance entries. Dos IDs
  distintos o la misma URL visitada otra vez más tarde (SPA) no avisan
- «Desde dónde se sirven las etiquetas de Google» al final de la sección Google
  (`googleTagRoutes`): mira los cargadores (`gtm.js`, `gtag/js` o un script con `?id=GTM-/G-/AW-…`)
  y los hits `/g/collect` de los scripts y las performance entries. Los que no van a un dominio de
  Google son una ruta propia: en la misma web (Google tag gateway o sGTM en una ruta), en un
  subdominio (lo típico de sGTM) o en otro dominio. Avisa si con ruta propia siguen saliendo hits
  de GA4 directos a Google

- Instalación que Google dejará de admitir (`googleTagNoSoportado`, answer/17231523): un ID G-/AW-/DC-
  cargado con `gtm.js`, o `gtag('config')` en una página que solo carga `gtm.js` (gtag.js servido
  desde una ruta propia con `?id=G-…` cuenta como gtag.js)
- Emails en los hits de GA4 (`ga4EmailsEnHits`): dl, dr, dt, uid, ep.*, up.* de la URL de los hits
  (performance entries; lo agrupado en el cuerpo de un POST no se ve). Se enseñan ocultos

### 3. Time Travel
- Sobreescribe `window.Date` con una fecha/hora personalizada
- Permite probar tracking con fechas pasadas/futuras
- Content script dinámico (`time-travel-cs.js`) registrado solo cuando está activo

### 4. Cache & Storage
- Borrar cookies, localStorage, cache, service workers por sitio

### 5. Consent Mode
- Escanea el estado del Consent Mode de Google, la versión v1/v2 y el modo Básico o Avanzado
- Detecta CMP (Cookiebot, OneTrust, etc.) y ajustes: wait_for_update, ads_data_redaction, url_passthrough, region
- Vista de un vistazo (`renderConsentVista`): un veredicto que sale de la auditoría ("Consent Mode
  funciona", "Default correcto, falta elegir" o "N fallos que revisar" con los fallos debajo) y una
  tabla compacta con las 7 señales, al cargar (default) y ahora (update), que cabe sin scroll. Si el
  update no toca una señal, sigue valiendo su default. Sin declarar va en ocre en las señales
  sensibles porque Google la trata como concedida
- Historial de hits de Google (GA4/Ads/DoubleClick) con GCS decodificado al momento del disparo
  (interceptor en vivo + performance entries para hits previos al escaneo)
- Calculadora GCD interactiva y botón "Copiar informe" para compartir
- Auditoría declarativa `CONSENT_AUDIT_RULES` (18 reglas basadas en documentación de Google)

### 6. Recorrido de compra
- Sustituye al Cookie Audit. Motor en `recorrido.js` (cargado con `importScripts`), sobre el
  estado de auditoría de `background.js` (snapshot, `chrome.cookies.onChanged`, timeline)
- Los hits de GA4, Google Ads y Meta llegan por `webRequest` (opcional, se pide al empezar),
  también los lotes de GA4 en el cuerpo del POST y los que salen justo antes de navegar
- `rcEvaluar()` devuelve códigos con parámetros, no frases. El popup los traduce
  (`RC_TEXTOS`), así la lógica no depende del idioma
- Tres tramos con una fila por plataforma: aterrizaje (clic en `_gcl_aw`/`_fbc`, client_id),
  navegación (sesión, saltos con o sin `_gl`, vuelta desde la pasarela) y compra (value,
  currency, transaction_id, conversiones mejoradas, `fbc`, `eventID`, envíos repetidos)
- Veredicto arriba y detalle de cookies y cronología plegado debajo
- Lo enviado desde servidor (CAPI, sGTM) no se ve y el informe lo dice

### 7. Lab (Inyectar & Bloquear)
- Inyectar contenedor GTM de prueba (por ID)
- Push personalizado al dataLayer (JSON estructurado — sin evaluación de código)
- Bloqueo de requests por URL pattern (declarativeNetRequest)
- Quick blocks: GTM, GA4, Ads, Meta, TikTok

### 8. Captura de página completa (iconos de la cabecera)

Sin tarjeta en el menú: tres iconos en la cabecera, disponibles en todas las pantallas —
📷 `#quickShotBtn` (capturar), 💾 `#shotDownloadBtn` y 👁 `#shotOpenBtn` (los dos últimos
aparecen solo cuando ya hay una captura guardada).

**Motor de captura** (`captureFullPage` y ayudantes `shot*` en `ui/popup.js`)
- `chrome.tabs.captureVisibleTab()` solo fotografía el viewport, así que se hace scroll
  por tramos, se captura cada uno y se cosen en un `<canvas>`
- `shotMeasure()` decide qué scrollea: el documento o un contenedor interno con
  `overflow-y: auto` (GA4, SPAs). En ese caso recorta al rectángulo del contenedor
- La escala se **deriva** de la imagen capturada (`img.width / innerWidth`), nunca se
  asume `devicePixelRatio`; el ancho se toma de `documentElement.clientWidth` para
  excluir la barra de scroll
- Orden por tramo: scroll → esperar asentamiento → ocultar fijos → capturar. Los
  elementos `fixed`/`sticky` se reescanean en **cada** tramo porque muchas webs vuelven
  sticky la cabecera solo al hacer scroll. En modo contenedor se respetan los sticky más
  altos que `cropH * 0.25` (columnas congeladas de tablas)
- `shotPrimeLazy()` recorre la página antes de capturar para disparar el lazy load
- Salvaguardas: máximo 60 tramos, escala 1x si el alto supera ~32.000 px (límite de
  canvas de Chrome), reintentos ante el límite de frecuencia de `captureVisibleTab`,
  y restauración del scroll original pase lo que pase
- No requiere permisos nuevos (usa `activeTab`); la imagen nunca sale del navegador

**Caché de la última captura**
- El PNG se guarda como `Blob` en IndexedDB (`ac-shots` / `shots` / clave `last`) junto a
  hostname, timestamp y nombre de fichero. Se usa IndexedDB y no `chrome.storage` porque
  este obligaría a base64 (+33 % de tamaño) sobre imágenes de decenas de MB

**Visor y editor** (`ui/shot.html` + `ui/shot.js`)
- Herramientas: Mover, Flecha, Cuadrado, Texto y Difuminar, con 4 colores, deshacer
  (Ctrl/⌘+Z), borrar elemento (Supr) y limpiar todo
- Los elementos son **objetos**, no píxeles: se guardan en coordenadas naturales de la
  imagen y se pueden seleccionar y arrastrar después de crearlos. Al insertar uno se
  activa Mover automáticamente y queda seleccionado. Doble clic sobre un texto lo reedita
  (dejarlo vacío lo borra). Detección de clic: rectángulo con tolerancia para cajas y
  texto, distancia punto-segmento para flechas; gana el de más arriba en la pila
- **Rendimiento — decisión clave**: no existe ningún canvas del tamaño de la imagen. Uno
  de 2880×18522 ocupa ~200 MB y su alto supera el límite de textura de la GPU (16.384 px),
  lo que fuerza a Chrome a rasterizar por CPU y hace inusable el editor. En su lugar el
  fondo es un `<img>` (lo compone el navegador) y las anotaciones se pintan en **una capa
  `position: fixed` del tamaño de lo visible** (~4 MP / 16 MB), con
  `ctx.setTransform(S·dpr, 0, 0, S·dpr, offsetX, offsetY)` para seguir dibujando en
  coordenadas naturales. Se redibuja con rAF al mover el ratón, al hacer scroll y al
  editar, descartando lo que cae fuera de pantalla: **coste constante** sea cual sea el
  alto de la captura
- El difuminado muestrea de la imagen original y la pixela, así que en el PNG exportado el
  dato es irrecuperable, no es un efecto visual reversible
- La imagen a tamaño completo solo se compone una vez, al copiar o al descargar
  (`componerBlob()`), y siempre **con** las anotaciones y **sin** el marco de selección
- **Copiar al portapapeles**: el "Copiar imagen" nativo de Chrome no sirve — el clic derecho
  cae sobre la capa de anotación, y aunque cayera sobre el `<img>` copiaría el fondo sin las
  flechas. Por eso el clic derecho abre un **menú propio** (copiar / descargar), hay botón
  "Copiar" en la barra y atajo Ctrl/⌘+C (que se aparta si hay texto seleccionado).
  Se usa `navigator.clipboard.write([new ClipboardItem({"image/png": componerBlob()}))])`
  pasando la **promesa**, no el blob resuelto: componer 50 MP tarda y Chrome daría por
  caducado el gesto del usuario. **No añadir el permiso `clipboardWrite`**: genera el aviso
  "Modificar los datos que copias y pegas", y un permiso nuevo desactiva la extensión a los
  usuarios ya instalados hasta que lo acepten. Con el gesto del usuario basta.
  El menú **no puede cerrarse en el `mousedown`**: si el botón se quita del DOM antes del
  `mouseup`, el navegador nunca emite su `click` y la opción no hace nada. Se cierra solo
  cuando la pulsación cae fuera (`alPulsarFuera`). El `contextmenu` se intercepta en
  **`document` y en fase de captura**: si algún punto de la imagen se escapa al menú nativo,
  Chrome copia la capa de anotación —transparente, solo las flechas— en vez de la captura.
- La barra muestra la **versión** (`chrome.runtime.getManifest().version`): recargar la
  extensión no recarga las pestañas del visor ya abiertas, así que sin ese sello es
  imposible saber si lo que falla es el código nuevo o una pestaña con el viejo.
- El campo de texto se enfoca en el siguiente frame y su `blur` se ignora durante 150 ms:
  la acción por defecto del `mousedown` del canvas le robaba el foco y lo cerraba al nacer

### 9. HTML Grabber
- Captura el HTML renderizado (DOM en vivo) de la página actual
- Copiar al portapapeles o descargar como `.html`
- Vista previa del código en un textarea

### 10. Eventos GA4 (generador dataLayer), ahora la pestaña "Lanzar un evento" de Debug
- Vive en `#dbgLanzar` dentro de `#tabDataLayer`; `navigateTo('events')` sigue funcionando y abre esa pestaña
- Generador de snippets `dataLayer.push()` para el funnel ecommerce GA4 completo
  (view_item_list → … → purchase/refund) y eventos recomendados (login, sign_up, search…)
- Esquemas declarativos en `DL_EVENT_SCHEMAS` (popup.js) — añadir un evento = añadir un objeto
- Convenio `ecommerce: null` antes de cada push (guía oficial GTM)
- Snippet editable, copiar al portapapeles o "Push a la página" (executeScript MAIN world)
- Esquemas basados en la documentación oficial de eventos ecommerce de GA4

### 11. Console Capture
- Captura `console.log/info/warn/error/debug` + errores JS de la página
- Content script dinámico (`console-capture-cs.js`, world MAIN) registrado solo durante la captura
- Los logs se guardan en `sessionStorage` de la página (sobreviven a recargas del mismo origen)
- Copiar al portapapeles o descargar como `.txt`

### 12. Debug (dataLayer en vivo)
- Graba cada `dataLayer.push` de una pestaña con todos sus datos, agrupado por página (un bloque por
  documento y otro por cada cambio de URL en una SPA), aunque se navegue a otra página o dominio
- `content/datalayer-hook.js` (world MAIN) lee los pushes y `content/datalayer-relay.js` (aislado) los
  manda al service worker por `chrome.runtime.sendMessage` (`dl-push`). Los dos se registran para
  todas las webs solo mientras alguna pestaña graba (`dlAjustarScripts`); el worker ignora el resto
- No basta con envolver `push`: GTM lo sustituye y hay webs que reasignan `window.dataLayer`. El hook
  convierte `window.dataLayer` en una propiedad con setter, lleva la cuenta de los elementos leídos
  y revisa el array tras cada push y cada 500 ms
- Los datos se limpian antes de enviarlos: funciones como `[función]`, nodos del DOM como
  `<tag#id.clase>`, sin referencias circulares y con un tope de 20 KB por push
- Estado en `dlState` (memoria) y `chrome.storage.session` (`dlTabs`), con tope de 1.500 pushes por
  pestaña. La vista pregunta cada 800 ms (`dl-get`) y solo repinta si cambió la versión (`v`)

---

## Panel lateral
- `popup.html?lateral`: el mismo popup en el panel lateral de Chrome (`sidePanel`). `IS_LATERAL` le pone
  `body.lateral-mode`, que quita el ancho fijo de 420 px y el alto máximo
- background.js fija la ruta con `sidePanel.setOptions` (el manifiesto no admite `?` en `default_path`)
- Se abre con `#lateralBtn` (`chrome.sidePanel.open` dentro del clic, que lo exige Chrome) o, si en Ajustes
  se elige "A la derecha" (`abrirEn`), al pulsar el icono: `setPanelBehavior` y `action.setPopup("")`,
  que background.js vuelve a aplicar al arrancar
- Sigue a la pestaña activa (`seguirPestanaActiva`): al cambiar de pestaña recarga la herramienta abierta
  y al cargar otra página repite los escaneos de Tags, Consent y Cache

## Widget Flotante
- Se inyecta dinámicamente en las páginas cuando hay features activas
- Muestra pills: Time Travel, Recorrido de compra, Lab (en el idioma elegido, leído de `chrome.storage.local.lang`)
- Se colapsa a un icono circular
- Se actualiza en tiempo real sin recargar la página

---

## Permisos

### Fijos (al instalar)
| Permiso | Uso |
|---|---|
| `activeTab` | Acceso a la pestaña activa por gesto del usuario |
| `storage` | Guardar configuración y estado UI |
| `scripting` | Inyectar scripts en páginas (tags scan, Lab, etc.) |
| `browsingData` | Borrar cookies/storage/cache por sitio |
| `webNavigation` | Detectar cargas de página para inyectar Lab |
| `declarativeNetRequest` | Bloquear requests de tracking |

### Opcionales (bajo demanda)
| Permiso | Cuándo se pide | Uso |
|---|---|---|
| `cookies` | Al empezar un recorrido | Leer metadatos de cookies (HttpOnly, domain, etc.) y escuchar cambios |
| `webRequest` | Al empezar un recorrido | Leer los hits a GA4, Google Ads y Meta de la pestaña grabada |
| `http://*/*`, `https://*/*` | Al usar cualquier herramienta que acceda a la página | Inyectar scripts, escanear tags, widget flotante |

---

## Arquitectura de inyección

```
Popup/Panel (popup.js)
    │
    ├── chrome.runtime.sendMessage ──→ Background (background.js)
    │                                      │
    │                                      ├── chrome.scripting.executeScript (inyección directa)
    │                                      ├── chrome.scripting.registerContentScripts (CS dinámicos)
    │                                      ├── chrome.declarativeNetRequest (bloqueo de red)
    │                                      └── chrome.tabs.sendMessage → floating-widget.js
    │
    └── chrome.scripting.executeScript (desde popup directamente)

Content Scripts:
    ├── content/time-travel-cs.js (dinámico, se registra al activar time-travel)
    ├── content/console-capture-cs.js (dinámico, world MAIN, registrado durante la captura de consola)
    ├── content/consent-estado.js (dinámico, world MAIN, lee Consent Mode y la CMP para el sello del icono)
    ├── content/consent-relay.js (dinámico, aislado, se lo pasa al service worker, que pinta el icono de la pestaña)
    └── content/floating-widget.js (dinámico, se inyecta al activar features)
```

---

## Chrome Web Store

### Infracciones resueltas (18 marzo 2026)
1. **Permiso `cookies` no usado** → movido a `optional_permissions`, se pide solo en Cookie Audit
2. **Permiso `declarativeNetRequestFeedback` no usado** → eliminado
3. **Host permissions amplios** → movidos a `optional_host_permissions`, se piden bajo demanda
4. **Content scripts en todas las URLs** → registrados dinámicamente via `chrome.scripting.registerContentScripts`
