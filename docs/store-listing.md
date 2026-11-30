# Material para la ficha de Chrome Web Store

## Propósito único (single purpose)

> ES: Analytics Copilot tiene un único propósito: **depurar y auditar la implementación de analítica web** (GA4, Google Tag Manager, Google Ads, Consent Mode) de las páginas que el usuario decide inspeccionar. Todas las funciones — inspección de consentimiento, auditoría de cookies y sesión, verificación de atribución y conversiones, generación de eventos de prueba, captura de logs y captura de pantalla para documentar hallazgos — sirven a ese único fin de QA de medición.

> EN: Analytics Copilot has a single purpose: **debugging and auditing the web-analytics implementation** (GA4, Google Tag Manager, Google Ads, Consent Mode) of pages the user chooses to inspect. Every feature — consent inspection, cookie/session auditing, attribution and conversion verification, test-event generation, console capture and screenshots to document findings — serves that single measurement-QA goal.

## Justificación de permisos (pestaña "Prácticas de privacidad")

| Permiso | Justificación (EN, para el formulario) |
|---|---|
| `activeTab` | Used to run one-off, user-initiated scans (tag detection, HTML capture, full-page screenshot) on the tab the user is currently inspecting. |
| `storage` | Stores only the user's own extension settings locally (Time Travel date, Lab blocking rules, UI state). No personal data, nothing is transmitted. |
| `scripting` | Injects read-only inspection snippets into the page the user chose to audit (read dataLayer/consent state, list cookies, capture console logs) and the small floating status widget. All injections are user-initiated. |
| `browsingData` | Powers the user-initiated "clear site data" tool (cookies/cache/storage of the current site) used to test tracking from a clean state. |
| `webNavigation` | Detects page loads during an active cookie/session audit so cross-domain hops and session breaks can be attributed to the right navigation. |
| `declarativeNetRequest` | Implements the user-configured request blocking (e.g. block GTM/GA4) used to test how the site behaves without a given tag. Rules are created only by the user. |
| `cookies` (opcional) | Requested only when the user starts a Cookie Audit; needed to read cookie metadata (HttpOnly, domain, expiry) and observe changes to diagnose GA4 session loss. |
| Host permissions `http/https` (opcional) | Requested on first use, because the user may need to audit analytics on any site they work on. The extension only ever reads; nothing is collected or transmitted. |

## Descripción para la ficha (ES)

**Analytics Copilot — QA de analítica web en un clic**

9 herramientas para implementadores y auditores de GA4 / GTM / Google Ads:

🔒 Consent Mode v2: señales default→update, GCS/GCD decodificado, modo Básico vs Avanzado, hits con su estado de consentimiento, calculadora GCD y auditoría con 18 reglas.
🍪 Cookie Audit: vigila la sesión de GA4 en vivo (client_id, countdown de inactividad), la atribución de Google Ads (gclid → _gcl_aw, Conversion Linker) y las conversiones (value, currency, label, enhanced conversions).
🏷 Tag Scanner: detecta 40+ herramientas de tracking con sus IDs y permite bloquearlas para pruebas.
📈 Eventos GA4: genera dataLayer.push() del funnel ecommerce completo.
📸 Captura de página completa: hace scroll y cose la página entera en una imagen, y la abre en un editor para señalar con flechas, cajas y texto y difuminar datos sensibles antes de compartirla.
⏩ Time Travel, 🔄 limpieza de caché por sitio, 📄 captura de HTML, 📟 captura de consola y 🧪 Lab de inyección/bloqueo.

Sin cuentas, sin telemetría: todo ocurre en tu navegador.

## Checklist de envío

1. ZIP del build (sin .git, sin docs/) — `manifest.json` en la raíz
2. Capturas 1280×800 (mínimo 1, ideal 4-5): home, Consent, Cookie Audit con conversión, Tags
3. Icono de ficha 128×128 ✓ (ya en el ZIP)
4. Categoría: **Developer Tools** · Idioma: Español
5. Privacy practices: propósito único + tabla de arriba + "no recoge datos" + URL de PRIVACY.md
6. URL de política de privacidad: enlace a PRIVACY.md del repo (público) o página en antonioluisperez.com

---

## Actualización v1.4.0 (agosto 2026)

**Novedad**: captura de página completa con editor de anotaciones.

- **No añade ningún permiso nuevo.** Usa `activeTab` + `scripting`, ya concedidos, y la API
  `chrome.tabs.captureVisibleTab`, que solo actúa sobre la pestaña activa por gesto del usuario.
- La imagen **nunca sale del navegador**: se compone en un `<canvas>` local y se guarda en
  IndexedDB del propio usuario. No hay subida, ni servidor, ni telemetría.
- El difuminado pixela la zona muestreando la imagen original, de forma que el dato queda
  irrecuperable en el PNG exportado (pensado para tapar client_id, emails o transaction_id
  antes de compartir una captura con un cliente o compañero).

**Qué contestar si preguntan por el cambio**: sustituye a las extensiones de captura de página
completa para el caso de uso de QA de analítica — documentar un hallazgo (un banner de consentimiento
mal configurado, un tag que no dispara) sin salir de la herramienta ni conceder permisos a un tercero.

**Texto para "Qué hay de nuevo"**:
> Nueva captura de página completa con editor: señala con flechas, cajas y texto, y difumina datos
> sensibles antes de compartir. Sin permisos nuevos y sin que la imagen salga de tu navegador.

---

## Actualización v1.4.1 (agosto 2026)

Corrección sobre la 1.4.0: el copiado al portapapeles de la captura anotada.

- **No añade permisos.** Se usa la Clipboard API estándar bajo gesto del usuario.
  **No se añade `clipboardWrite`** a propósito: generaría el aviso "Modificar los datos que
  copias y pegas" y Chrome desactivaría la extensión a los usuarios ya instalados hasta que
  aceptasen el permiso nuevo.
- La composición de la imagen sigue siendo local, en un `<canvas>`; no se sube nada.

**Texto para "Qué hay de nuevo"**:
> Corrige el copiado de la captura: el clic derecho ya ofrece "Copiar imagen con anotaciones",
> y lo copiado incluye las flechas, textos y difuminados. También con el botón Copiar y Ctrl/⌘+C.

---

## Actualización v1.4.2 (octubre 2026)

Versión de correcciones, sin permisos nuevos.

- El Lab limita sus reglas de bloqueo con `initiatorDomains` (parte de `declarativeNetRequest`,
  ya concedido): solo bloquea las peticiones que lanza la web donde el usuario guardó el Lab.
- No cambia nada de lo que se lee ni de lo que se guarda: todo sigue en el navegador.

**Texto para "Qué hay de nuevo"**:
> Corrige varios fallos: Consent Mode ya lee el snippet estándar de gtag (wait_for_update, region,
> url_passthrough y ads_data_redaction), el Tag Scanner deja de detectar IDs falsos y el Cookie Audit
> no pierde los saltos entre dominios. El Lab ahora solo actúa en la web donde lo guardas.

---

## Actualización v1.5.0 (noviembre 2026)

Enlace para proponer mejoras, sin permisos nuevos.

- El enlace "Proponer una mejora" de la pantalla de Inicio es un `<a>` normal que abre GitHub
  en una pestaña nueva. La extensión no envía ni recoge ningún dato.

**Texto para "Qué hay de nuevo"**:
> Nuevo enlace "Proponer una mejora" en Inicio: cuéntanos qué compruebas a mano y te gustaría ver
> en un clic, o avisa de un fallo, con un formulario corto en GitHub.

---

## Actualización v1.6.0 (noviembre 2026)

Aviso de page_view duplicado en el Tag Scanner, sin permisos nuevos.

- Lee las peticiones de GA4 que la página ya ha hecho (Performance API, en la pestaña activa y
  con los permisos de host ya concedidos). No envía ni guarda nada.

**Texto para "Qué hay de nuevo"**:
> El Tag Scanner avisa si GA4 manda el page_view dos veces para la misma página (GTM y gtag a la
> vez, dos configuraciones o un page_view manual sin send_page_view: false), con el ID que lo hace.

---

## Actualización v1.6.1 (noviembre 2026)

Arreglo en la lectura del gcd de Consent Mode, sin permisos nuevos.

- Solo cambia cómo se decodifica un texto (el parámetro gcd) que la extensión ya leía. No envía
  ni guarda nada.

**Texto para "Qué hay de nuevo"**:
> La calculadora GCD de Consent lee bien los códigos con mayúsculas: señales declaradas o delegadas
> en otra (por ejemplo ad_user_data que sigue a ad_storage) ya no salen con un estado falso ni como
> formato no reconocido.

---

## Actualización v1.7.0 (noviembre 2026)

El Tag Scanner dice desde dónde se sirven las etiquetas de Google, sin permisos nuevos.

- Lee las direcciones de los scripts de la página y de las peticiones que ya ha hecho
  (Performance API, en la pestaña activa y con los permisos de host ya concedidos). No envía
  ni guarda nada.

**Texto para "Qué hay de nuevo"**:
> El Tag Scanner dice si las etiquetas de Google se sirven desde el propio dominio (Google tag
> gateway o server-side) y por qué ruta, o si van directas a Google. También avisa si parte de
> los hits de GA4 se salta la ruta propia.

---

## Actualización v1.8.0 (noviembre 2026)

Aviso nuevo en las conversiones de Cookie Audit, sin permisos nuevos.

- Solo lee un parámetro más (el transaction_id) de los pings de conversión que la extensión ya
  capturaba. No envía ni guarda nada.

**Texto para "Qué hay de nuevo"**:
> Cookie Audit avisa cuando una compra de GA4 o de Google Ads sale sin transaction_id, con uno
> vacío o con un valor de relleno como «undefined»: sin él, la compra se cuenta dos veces al
> recargar la página de gracias, y con uno fijo se juntan todas en una.
