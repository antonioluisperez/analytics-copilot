# Material para la ficha de Chrome Web Store

## Propósito único (single purpose)

> ES: Analytics Copilot tiene un único propósito: **depurar y auditar la implementación de analítica web** (GA4, Google Tag Manager, Google Ads, Consent Mode) de las páginas que el usuario decide inspeccionar. Todas las funciones (inspección de consentimiento, recorrido de compra para verificar la atribución y las conversiones, generación de eventos de prueba, captura de logs y captura de pantalla para documentar hallazgos) sirven a ese único fin de QA de medición.

> EN: Analytics Copilot has a single purpose: **debugging and auditing the web-analytics implementation** (GA4, Google Tag Manager, Google Ads, Consent Mode) of pages the user chooses to inspect. Every feature (consent inspection, a purchase journey that verifies attribution and conversions, test-event generation, console capture and screenshots to document findings) serves that single measurement-QA goal.

## Justificación de permisos (pestaña "Prácticas de privacidad")

| Permiso | Justificación (EN, para el formulario) |
|---|---|
| `activeTab` | Used to run one-off, user-initiated scans (tag detection, HTML capture, full-page screenshot) on the tab the user is currently inspecting. |
| `storage` | Stores only the user's own extension settings locally (Time Travel date, Lab blocking rules, language, icon colour, UI state). No personal data, nothing is transmitted. |
| `scripting` | Injects read-only inspection snippets into the page the user chose to audit (read dataLayer/consent state, list cookies, capture console logs) and the small floating status widget. All injections are user-initiated. |
| `browsingData` | Powers the user-initiated "clear site data" tool (cookies/cache/storage of the current site) used to test tracking from a clean state. |
| `webNavigation` | Detects page loads during an active purchase journey so cross-domain hops and session breaks can be attributed to the right navigation. |
| `sidePanel` | Lets the user dock the extension to the right of the browser (Chrome's side panel) so it stays open while they use the page they are auditing. Opened only when the user clicks the dock button or chooses it in Settings. |
| `declarativeNetRequest` | Implements the user-configured request blocking (e.g. block GTM/GA4) used to test how the site behaves without a given tag. Rules are created only by the user. |
| `cookies` (opcional) | Requested only when the user starts a purchase journey; needed to read cookie metadata (HttpOnly, domain, expiry) and observe changes to diagnose GA4 session loss and lost ad clicks (_gcl_aw, _fbc). |
| `webRequest` (opcional) | Requested only when the user starts a purchase journey. Reads the URL and body of the requests the page sends to GA4, Google Ads and Meta, only on the tab being recorded, to check that each platform receives the click and the purchase. Read-only: nothing is blocked, modified, stored outside the browser or transmitted. |
| Host permissions `http/https` (opcional) | Requested on first use, because the user may need to audit analytics on any site they work on. The extension only ever reads; nothing is collected or transmitted. |

## Nombre y resumen (ES y EN)

| | ES | EN |
|---|---|---|
| Nombre (75 máx.) | Analytics Copilot - Toda tu medición web en una extensión | Analytics Copilot - All your web tracking in one extension |
| Resumen (132 máx.) | GA4, GTM, Consent Mode y la atribución de Google Ads y Meta en un clic. La única extensión que necesitas para auditar una web. | GA4, GTM, Consent Mode and Google Ads and Meta attribution in one click. The only extension you need to audit a website. |

El nombre y el resumen salen de `_locales/es` y `_locales/en`: la Store usa el que toca según el idioma del usuario.

## Descripción para la ficha (ES)

**Toda tu medición web en una extensión**

10 herramientas para quien implementa y audita GA4, GTM, Google Ads y Meta, en tu web o en la de un cliente:

🍪 Recorrido de compra: haz el camino de un cliente, del anuncio a la página de gracias, y te dice si GA4, Google Ads y Meta reciben lo necesario para atribuir la venta. El clic guardado en _gcl_aw y _fbc, la sesión sin cortes entre dominios y la compra con value, currency, transaction_id, conversiones mejoradas, fbc y eventID.
🔒 Consent Mode v2: señales default y update, GCS/GCD decodificado, modo Básico o Avanzado, hits con su estado de consentimiento, calculadora GCD, TCF, GPP y GPC, y auditoría con 30 reglas.
📡 Debug: graba cada dataLayer.push con todos sus datos, agrupado por página, aunque cambies de página o de dominio. Sigue una compra de prueba entera sin abrir la consola. Y lanza tus propios eventos: genera el dataLayer.push() del funnel ecommerce completo.
🏷 Tag Scanner: detecta 40+ herramientas de tracking con sus IDs y permite bloquearlas para pruebas.
📸 Captura de página completa con editor: flechas, cajas, texto y difuminado de datos sensibles antes de compartirla.
⏩ Time Travel, 🔄 limpieza de caché por sitio, 📄 captura de HTML, 📟 captura de consola y 🧪 Lab de inyección y bloqueo.

En español e inglés. Sin cuentas ni telemetría: todo ocurre en tu navegador.

## Descripción para la ficha (EN)

**All your web tracking in one extension**

10 tools for anyone who implements and audits GA4, GTM, Google Ads and Meta, on your own site or a client's:

🍪 Purchase journey: walk the customer's path, from the ad to the thank you page, and see whether GA4, Google Ads and Meta get what they need to attribute the sale. The click stored in _gcl_aw and _fbc, the session holding up across domains and the purchase with value, currency, transaction_id, enhanced conversions, fbc and eventID.
🔒 Consent Mode v2: default and update signals, decoded GCS/GCD, Basic or Advanced mode, hits with their consent state, GCD calculator, TCF, GPP and GPC, and an audit with 30 rules.
📡 Debug: records every dataLayer.push with all its data, grouped by page, even when you change page or domain. Follow a whole test purchase without opening the console. And send your own events: it builds dataLayer.push() for the whole ecommerce funnel.
🏷 Tag Scanner: detects 40+ tracking tools with their IDs and lets you block them for testing.
📸 Full page screenshot with an editor: arrows, boxes, text and blur for sensitive data before you share it.
⏩ Time Travel, 🔄 per-site cache clearing, 📄 HTML capture, 📟 console capture and 🧪 a Lab to inject and block.

In English and Spanish. No accounts, no telemetry: everything happens in your browser.

## Checklist de envío

1. ZIP del build (sin .git, sin docs/) — `manifest.json` en la raíz
2. Capturas 1280×800 (mínimo 1, ideal 4-5) en ES y EN: home, Consent, Recorrido de compra con compra, Tags
3. Icono de ficha 128×128 ✓ (ya en el ZIP)
4. Categoría **Developer Tools**. Idiomas español e inglés: la ficha en inglés se rellena aparte con la descripción EN y sus capturas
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

## Actualización v1.8.0 (diciembre 2026)

**Novedades**: el Cookie Audit pasa a ser el Recorrido de compra, la extensión está en inglés y tiene logo nuevo.

- **Permiso nuevo opcional `webRequest`.** No se pide al instalar ni al actualizar: se pide junto a `cookies` al empezar un recorrido, dentro del clic del usuario. Así Chrome no desactiva la extensión a los usuarios actuales.
- Solo lee las peticiones a GA4, Google Ads y Meta de la pestaña que se graba. No bloquea ni modifica nada y no sale nada del navegador.
- Idioma y color del icono se guardan en `chrome.storage.local`.
- Hay que rellenar la ficha en inglés (nombre, resumen y descripción EN de arriba).

**Qué contestar si preguntan por `webRequest`**: GA4 manda varios eventos en un solo POST y la página navega justo después de enviar la compra. La única forma fiable de ver qué recibió cada plataforma es leer la petición al salir. Es la función principal de la herramienta (verificar la atribución de una venta) y es solo lectura.

**Texto para "Qué hay de nuevo" (ES)**:
> Nuevo Recorrido de compra: haz el camino de un cliente del anuncio a la compra y comprueba si GA4, Google Ads y Meta reciben la venta. Consent rediseñado para ver el estado de un vistazo. Ahora en inglés, con logo nuevo y color del icono a elegir.

**Texto para "Qué hay de nuevo" (EN)**:
> New purchase journey: walk the customer's path from the ad to the purchase and check whether GA4, Google Ads and Meta receive the sale. Consent redesigned so you see the state at a glance. Now in English, with a new logo and a choice of icon colours.

---

## Actualización v1.14.0 (diciembre 2026)

Un aviso nuevo en la auditoría de Consent, sin permisos nuevos. Solo usa lo que la extensión ya leía de la página: el estado de consentimiento y la fecha de creación que llevan dentro las cookies _ga, _gcl_au y _fbp.

- Consent avisa si _ga nace en esta carga con analytics_storage denegado, o _gcl_au o _fbp con ad_storage denegado, sin ningún update que lo haya permitido. Google documenta que con esas señales denegadas sus etiquetas no escriben esas cookies.
- La auditoría pasa de 29 a 30 reglas.

**Texto para "Qué hay de nuevo" (ES)**:
> Consent avisa si se crean cookies de medición (_ga, _gcl_au, _fbp) con el consentimiento denegado: alguna etiqueta se está saltando Consent Mode. Antes había que buscarlas a mano en las cookies del navegador.

**Texto para "Qué hay de nuevo" (EN)**:
> Consent now warns when measurement cookies (_ga, _gcl_au, _fbp) are created with consent denied: some tag is bypassing Consent Mode. Before, you had to look for them by hand in the browser's cookies.

---

## Actualización v1.13.0 (diciembre 2026)

El icono de la barra dice si el consentimiento de la web está aceptado, rechazado, a medias o sin elegir, sin abrir la extensión. Sin permisos nuevos.

- Un sello en el icono de cada pestaña. Verde aceptado, rojo rechazado, mitad y mitad si es parcial y ámbar si nadie ha elegido. Cambia en el momento al pulsar el banner. Las webs sin Consent Mode dejan el icono como siempre.
- Al pasar el ratón dice cómo están la analítica y los anuncios, qué señales faltan si es parcial, y avisa si el usuario ya eligió pero a Google no le ha llegado el update.
- Funciona donde el usuario ya dio el permiso general sobre las webs (`optional_host_permissions`, que ya existía). Se desactiva en Ajustes.
- Consent ya no da por elegido el consentimiento cuando la CMP manda un update al cargar, antes de que nadie pulse el banner.

**Qué contestar si preguntan por el script que corre en todas las webs**: lee el estado de Consent Mode que la página ya tiene (google_tag_data, dataLayer y la API de la CMP) para pintar el icono de esa pestaña. Solo lee, no cambia la página, no guarda nada y no envía ningún dato fuera del navegador. El usuario lo puede apagar en Ajustes.

**Texto para "Qué hay de nuevo" (ES)**:
> El icono ahora te dice si el consentimiento está aceptado, rechazado, a medias o sin elegir. Pulsa el banner y míralo cambiar sin abrir la extensión.

**Texto para "Qué hay de nuevo" (EN)**:
> The icon now tells you whether consent is accepted, rejected, partial or still pending. Click the banner and watch it change without opening the extension.

---

## Actualización v1.12.1 (diciembre 2026)

Buscador de etiquetas en Tag Assistant y lápiz para editar variables en GTM, sin permisos nuevos en el manifiesto. Los dos permisos de web (tagassistant.google.com y tagmanager.google.com) salen de `optional_host_permissions`, que ya existía, y se piden desde Ajustes dentro del clic del usuario.

- En la pestaña Etiquetas de cada evento, una caja deja solo las etiquetas que coinciden con el nombre o el tipo, en su apartado (activadas, bloqueadas o no activadas).
- Solo cambia la visibilidad de las tarjetas y despliega la lista de no activadas si estaba plegada.
- En tagmanager.google.com, debajo de cada campo con `{{variable}}`, un enlace abre esa variable encima, con el mismo panel que usa GTM al crear una variable desde una etiqueta, sin cerrar lo que se está editando. Por eso ese script corre en el mundo de la página (world MAIN). Si GTM cambiara ese panel, la abre en un iframe de la propia GTM (mismo origen). Para saber su ID lee la lista de variables del espacio de trabajo de la misma API que usa la web de GTM, con la sesión del usuario. No modifica nada en GTM ni envía datos fuera.

**Qué contestar si preguntan por el script en tagmanager.google.com**: añade un enlace para abrir cada variable desde el campo donde se usa. Solo lee la lista de variables que la propia web de GTM ya carga y abre el panel de edición de la variable con el propio GTM. No cambia ni guarda nada en el contenedor por su cuenta; lo que se guarde lo guarda el usuario en el panel de GTM.

**Texto para "Qué hay de nuevo" (ES)**:
> Ahora también puedes buscar etiquetas en Tag Assistant y ver al momento si se activaron en cada evento. Y en GTM, cada {{variable}} lleva un enlace para abrirla y editarla sin ir a buscarla.

**Texto para "Qué hay de nuevo" (EN)**:
> You can now search tags in Tag Assistant too and see right away whether they fired on each event. And in GTM, every {{variable}} gets a link to open and edit it without hunting for it.

---

## Actualización v1.12.0 (diciembre 2026)

Buscador de eventos en Tag Assistant, sin permisos nuevos en el manifiesto.

- Pone una caja encima de la lista de eventos de tagassistant.google.com y deja a la vista solo los que se buscan. Varios nombres separados por comas (page_view, purchase).
- El permiso sobre tagassistant.google.com sale de `optional_host_permissions`, que ya existía. Se pide desde Ajustes dentro del clic del usuario, o vale el permiso general de webs si ya lo dio. Se puede desactivar en Ajustes.
- Solo esconde filas de la lista. No lee ni envía nada de la sesión de depuración.
- El filtro de Debug acepta también varios nombres separados por comas.

**Qué contestar si preguntan por el script en tagassistant.google.com**: añade un buscador a la lista de mensajes de Tag Assistant para filtrar eventos por nombre. Es una función que el usuario activa y puede quitar en Ajustes, y solo cambia la visibilidad de las filas.

**Texto para "Qué hay de nuevo" (ES)**:
> Nuevo buscador de eventos en Tag Assistant. Escribe page_view, purchase y la lista de la izquierda enseña solo esos eventos. El filtro de Debug también acepta varios nombres separados por comas.

**Texto para "Qué hay de nuevo" (EN)**:
> New event search in Tag Assistant. Type page_view, purchase and the list on the left shows only those events. The Debug filter also accepts several names separated by commas.

---

## Actualización v1.11.0 (diciembre 2026)

Cuatro avisos nuevos, sin permisos nuevos. Solo leen lo que la extensión ya leía de la página.

- Tag Scanner avisa de las instalaciones de Google tag que Google dejará de admitir (un G-, AW- o DC- cargado con gtm.js, o gtag('config') con solo gtm.js).
- Tag Scanner avisa si un hit de GA4 lleva un email en la URL, el título o un parámetro. El email se enseña oculto (a***@dominio.com).
- Consent avisa si píxeles que no son de Google (Meta, TikTok, Pinterest…) envían datos con ad_storage denegado.
- Consent avisa si la CMP da el consentimiento sola, sin que nadie toque la página ni haya una decisión guardada de otra visita.
- Los avisos de Tags y de la auditoría de Consent pasan a ser una línea con el porqué plegado.
- Consent cambia de diseño: marcas dibujadas para cada señal y sin cajas.

**Texto para "Qué hay de nuevo" (ES)**:
> Cuatro avisos nuevos: instalaciones de Google tag que Google dejará de admitir en enero, emails que se cuelan en los hits de GA4, píxeles de Meta, TikTok o Pinterest que envían datos sin consentimiento y CMPs que aceptan el consentimiento solas, sin que nadie pulse el banner.

**Texto para "Qué hay de nuevo" (EN)**:
> Four new warnings: Google tag installations Google will stop supporting in January, emails leaking into GA4 hits, Meta, TikTok or Pinterest pixels sending data without consent, and CMPs that grant consent on their own without anyone clicking the banner.

---

## Actualización v1.10.0 (diciembre 2026)

Herramienta nueva, Debug (el dataLayer en vivo, que absorbe a Eventos GA4 como pestaña), y panel lateral. Un permiso nuevo, `sidePanel`, que no muestra aviso al usuario.

- Mientras el usuario graba, registra dos content scripts dinámicos en las webs http/https: uno en el mundo de la página que lee cada `dataLayer.push` y otro aislado que lo pasa al service worker. Solo se guardan los pushes de la pestaña que el usuario está grabando, en `chrome.storage.session`. Se borran al cerrar la pestaña o el navegador y no salen del navegador.
- Al dejar de grabar, los dos scripts se quitan.
- `sidePanel`: la misma interfaz del popup se puede anclar a la derecha (panel lateral de Chrome) y se queda abierta mientras se usa la web. Se abre con el botón de la cabecera o, si el usuario lo elige en Ajustes, al pulsar el icono.

**Texto para "Qué hay de nuevo" (ES)**:
> Nueva herramienta, Debug. Graba cada dataLayer.push con todos sus datos, agrupado por página, y no lo pierde al cambiar de página o de dominio. Perfecta para seguir una compra de prueba de principio a fin. Y ahora puedes anclar la extensión a la derecha para que se quede abierta mientras usas la web.

**Texto para "Qué hay de nuevo" (EN)**:
> New tool, Debug. Records every dataLayer.push with all its data, grouped by page, and keeps it when you change page or domain. Perfect for following a test purchase from start to finish. And you can now dock the extension to the right so it stays open while you use the site.

---

## Actualización v1.9.0 (diciembre 2026)

Mejora de Consent, sin permisos nuevos.

- Decodifica el `gcd` completo de los hits que ya leía (GPC, Consent Mode activo, señales de anuncios y defaults del contenedor).
- Lee el estado de consentimiento que aplica la etiqueta de Google en la página (`google_tag_data.ics`), igual que ya leía sus valores de default y update. No sale nada del navegador.
- Lee lo que la CMP publica por las API estándar del IAB (`__tcfapi` para TCF y `__gpp` para GPP) y la señal `navigator.globalPrivacyControl`, en la pestaña que el usuario escanea. Solo lectura, con los permisos que ya tenía.

**Texto para "Qué hay de nuevo" (ES)**:
> Consent lee el gcd entero, TCF, GPP y GPC, y avisa de fallos que antes no se veían: cookies permitidas de forma implícita por el país del visitante, hits enviados antes del default, defaults del contenedor que pisan los de la página y una CMP que no da lo mismo a Google que al resto de proveedores.

**Texto para "Qué hay de nuevo" (EN)**:
> Consent now reads the whole gcd, TCF, GPP and GPC, and flags issues you could not see before: cookies implicitly granted by the visitor's country, hits sent before the default, container defaults that override the page's own, and a CMP that tells Google something different from the other vendors.

---

## Actualización v1.8.2 (diciembre 2026)

Versión de correcciones, sin permisos nuevos.

- El Recorrido de compra daba un falso fallo ("_gcl_aw guarda otro clic") cuando se entraba dos veces con un gclid o un fbclid distinto en la misma grabación. Ahora compara la cookie con el último clic.
- Con varias cookies de clic de Google Ads con prefijos distintos, busca la que lleva el gclid.

**Texto para "Qué hay de nuevo" (ES)**:
> Arreglado un falso fallo del Recorrido de compra cuando entrabas dos veces con un gclid o un fbclid distinto en la misma grabación.

**Texto para "Qué hay de nuevo" (EN)**:
> Fixed a false error in the purchase journey when you landed twice with a different gclid or fbclid in the same recording.

## Actualización v1.8.1 (diciembre 2026)

Versión de correcciones, sin permisos nuevos.

- El Recorrido de compra avisa cuando el transaction_id de la compra (GA4) o de la conversión (Google Ads) es un valor de relleno, como una variable de GTM sin resolver (`{{...}}`), `undefined`, `null` o `0`. Solo lee un parámetro más de los hits que ya leía.
- Tags decía "5 herramientas" en inglés en vez de traducirlo.

**Texto para "Qué hay de nuevo" (ES)**:
> El Recorrido de compra avisa si el transaction_id llega con un valor de relleno, como una variable de GTM sin resolver o "undefined". GA4 y Google Ads juntarían en una todas esas compras. Y una traducción que faltaba en Tags.

**Texto para "Qué hay de nuevo" (EN)**:
> The purchase journey now warns when the transaction_id carries a placeholder, such as an unresolved GTM variable or "undefined". GA4 and Google Ads would merge all those purchases into one. Plus a missing translation in Tags.
