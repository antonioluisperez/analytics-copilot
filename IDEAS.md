# Ideas de mejora de Analytics Copilot

La lista viva del revisor semanal. Aquí se apunta TODO lo que podría mejorar la
extensión, venga de donde venga, con su puntuación. Cada lunes se añade lo nuevo,
se repuntúa lo que haya cambiado y se trabaja en la idea con más puntos, si llega al
mínimo. Las ideas no se borran: pasan a "Hechas" o a "Descartadas" con el motivo.

## Cómo se puntúa (de 0 a 3 cada una)

| Criterio | 0 | 3 |
|---|---|---|
| **Impacto** para un analista web | Curiosidad o noticia general | Cambia una tarea de QA que hace a menudo (Consent, GA4, GTM, Ads) en muchas webs |
| **Encaje** con la extensión | Pide permisos nuevos o algo que no se ve desde el navegador | Cabe en una herramienta que ya existe |
| **Prueba** | Rumor, beta solo en EE. UU. o un proveedor vendiendo | Documentación oficial o fallo reproducido |
| **Riesgo** (al revés) | Toca muchas piezas o el motor de captura | Cambio pequeño y cubierto por tests/qa.js |

Se trabaja una idea solo si suma **9 o más** y ninguna nota es 0. Si ninguna llega,
esa semana no hay PR.

## Pendientes

| Idea | De dónde sale | Impacto | Encaje | Prueba | Riesgo | Total |
|---|---|---|---|---|---|---|
| Tags: avisar si la web carga el código de un entorno de GTM que no es el publicado (gtm.js con gtm_auth y gtm_preview=env-…). Google dice que los entornos son para webs que no son producción: si sale en la web real, lo que se mide es la versión de pruebas o de staging, no la publicada. Hoy se ve a mano en el código fuente. Se lee de la URL del cargador, que el Tag Scanner ya mira. Sin permisos | Investigación 28-12 (GTM y server-side) + support.google.com/tagmanager/answer/6311518 | 2 | 3 | 3 | 3 | 11 |
| Debug: avisar (y más adelante grabar) cuando la web usa un dataLayer con otro nombre (gtm.js?…&l=miDataLayer o gtag/js?…&l=). Debug solo graba window.dataLayer, así que en esas webs sale vacío sin decir por qué. Google documenta cómo renombrarlo. Primer paso: solo el aviso con el nombre que se usa | Investigación 28-12 (GTM y server-side) + developers.google.com/tag-platform/tag-manager/datalayer (Rename the data layer) | 2 | 3 | 3 | 3 | 11 |
| Recorrido de compra: avisar si los productos de una compra no llevan ni item_id ni item_name. Google dice que uno de los dos es obligatorio: sin ellos el producto no sale en los informes de comercio electrónico. En el hit va en pr1, pr2… (id… ~nm…), que el Recorrido ya recibe. Sin permisos | Investigación 21-12 (GA4 y sus parámetros) + developers.google.com/analytics/devguides/collection/ga4/reference/events (purchase: «One of item_id or item_name is required») | 2 | 3 | 3 | 3 | 11 |
| Tags o Debug: avisar de eventos de GA4 que pasan los límites de recogida (propuesta 12: va en cuanto se fusione la mejora de cookies; 28-12 sin «no 12») : nombre de evento o de parámetro de más de 40 caracteres, valor de más de 100 o más de 25 parámetros por evento. GA4 los recorta o descarta sin avisar y hoy se cuenta a mano. Lo que se lee ya: los hits /g/collect y los pushes de Debug | Investigación 21-12 (GA4 y sus parámetros) + support.google.com/analytics/answer/9267744 | 2 | 3 | 3 | 3 | 11 |
| Debug: marcar los pushes de una página restaurada desde la caché de atrás/adelante (pageshow con persisted), porque desde el 9-11 GTM cuenta ahí un page_view nuevo en las etiquetas con «page view on history change». Así el analista no confunde ese page_view con uno duplicado | Investigación 14-12 + support.google.com/tagmanager/answer/4620708 (nota del 9-11) + noticia [Ext] 08-12 | 2 | 3 | 3 | 2 | 10 |
| Datos personales guardados en localStorage o sessionStorage por etiquetas de GTM (p. ej. gtm_user_data con email y teléfono para conversiones mejoradas): enseñarlo en el Recorrido de compra | Noticia [Ext] 04-12 (etiqueta de recogida de datos de usuario de un proveedor de sGTM) | 1 | 2 | 2 | 2 | 7 |
| «Desde dónde se sirven» (v1.7.0): cubrir también los hits de Google Ads (/pagead/conversion, /ccm/collect) además de los de GA4, para ver si la conversión de Ads pasa por el gateway | Investigación 23-11, sigue a v1.7.0 | 2 | 3 | 2 | 3 | 10 |
| GTM: avisar si el mismo contenedor GTM-XXXX se carga dos veces en la página (comprobar antes si el Tag Scanner ya lo hace) | Investigación 16-11 (GTM) | 2 | 3 | 2 | 3 | 10 |
| Tag Scanner: sacar también los IDs de GA4 (`tid`) de los hits /g/collect reales; hoy no salen si gtag se sirve desde un dominio propio o un sGTM con cargador personalizado | Investigación 09-11 (GA4) | 2 | 3 | 2 | 3 | 10 |
| GA4: avisar si los hits de producción llevan `_dbg=1` o `ep.debug_mode` (debug_mode olvidado: ensucia DebugView y lo quita el filtro de tráfico de desarrolladores) | Investigación 09-11 (GA4) | 2 | 3 | 2 | 3 | 10 |
| Consent + Tag Scanner: avisar si Clarity o Hotjar (session replay) cargan con analytics_storage denegado; la CNIL pide consentimiento previo y enmascarado | Noticia 09-11 (CNIL, session replay) | 2 | 2 | 3 | 2 | 9 |
| page_view duplicado: ver también los eventos que van agrupados en el cuerpo de un POST (interceptor), no solo los de la URL | Investigación 09-11 (GA4), sigue a v1.6.0 | 2 | 3 | 2 | 1 | 8 |
| Cookie Audit: "fuente al aterrizar" (utm_*, gclid, referrer) para ver de un vistazo cómo llega la sesión; útil ahora que Gemini quita utm_source. 28-12: un informe dice que casi todas las visitas desde Claude y Gemini llegan como directas (metodología floja, no sube la prueba) | Noticia 02-11 (Gemini sin UTM) + noticia 24-12 | 2 | 3 | 2 | 2 | 9 |
| El Lab de popup.html y panel.html se han separado (el panel no tiene tarjetas plegables ni aria) | Revisión 29-10 | 1 | 3 | 3 | 2 | 9 |
| La captura de consola se queda activa en todas las webs y entre reinicios del navegador; avisar más claro o limitarla a la pestaña | Revisión 29-10 | 2 | 3 | 3 | 2 | 10 |
| Detección de CMP: `window.CookieConsent` no es exclusivo de Cookiebot (lo usa también la librería cookieconsent) | Revisión 29-10 | 1 | 3 | 2 | 3 | 9 |
| El override de Time Travel llega después de los primeros scripts de la página: GTM puede leer la fecha real al cargar | Revisión 29-10 | 2 | 2 | 3 | 1 | 8 |

## Hechas

| Idea | Versión |
|---|---|
| Consent avisa de cookies de medición (_ga, _gcl_au, _fbp) creadas en esta carga con su consentimiento denegado y sin ningún update que lo permita — propuesta 10 | v1.14.0 (PR #16, abierta el 21-12; pasó de 1.13.0 a 1.14.0 el 28-12) |
| El icono de la barra dice si el consentimiento está aceptado, rechazado, a medias o sin elegir | v1.13.0 de Antonio (PR #17, fusionada 27-12, publicada el 28-12) |
| Tag Assistant: buscador de eventos y de etiquetas; GTM: lápiz para editar cada {{variable}} | v1.12.0 y v1.12.1 de Antonio (fusionadas 15-12 y 16-12) |
| Tag Scanner avisa de las instalaciones que Google dejará de admitir (ID G-/AW-/DC- con gtm.js o gtag config sin gtag.js) — propuesta 6 | v1.11.0 de Antonio (PR #13 abierta a 14-12, espera la aprobación de la Store de la 1.10.0) |
| Tag Scanner avisa de emails en los hits de GA4 (URL, título, user_id, parámetros), oculto — propuesta 8 | v1.11.0 de Antonio (PR #13) |
| Consent avisa de píxeles de Meta, TikTok, Pinterest, Snapchat, LinkedIn, X y Reddit con ad_storage denegado | v1.11.0 de Antonio (PR #13) |
| Debug: graba cada dataLayer.push página a página, aunque se cambie de dominio — propuesta 7 | v1.10.0 de Antonio (PR #12, fusionada 10-12) |
| Recorrido de compra: compra enviada varias veces (aviso «Enviada N veces») — cubre la idea del transaction_id repetido (30-11) | v1.8.0 de Antonio (comprobado en su código el 07-12) |
| Recorrido de compra: purchase sin currency («GA4 descarta el importe»), también en Ads y Meta | v1.8.0 de Antonio (comprobado el 07-12) |
| Consent lee la cola del gcd (Consent Mode activo, GPC, ads signals, defaults del contenedor), el estado efectivo de la etiqueta y avisa de hits antes del consentimiento — cubre las ideas de Pings con gcd (16-11), estado de ics (30-11) y hit antes del default (03-11) | v1.9.0 de Antonio (PR #11 abierta a 07-12, espera la aprobación de la Store de la 1.8.2) |
| Tag Scanner dice desde dónde se sirven las etiquetas de Google: ruta propia (gateway / server-side) o directo a Google, y avisa si hay hits de GA4 que se saltan la ruta propia (propuesta 5, «sí 5» del 16-11) | v1.7.0 (PR #4, fusionada 24-11) |
| Consent lee el gcd por bits: mayúsculas con declare y delegación, sin estados falsos (idea de Antonio, 12-11) | v1.6.1 (PR #3, fusionada 16-11) |
| Tag Scanner avisa del `page_view` de GA4 duplicado (mismo ID y URL, ≤ 3 s) | v1.6.0 (PR #2, fusionada 09-11) |
| Enlace "Proponer una mejora" en Inicio + plantillas de issue (idea / fallo) | v1.5.0 (PR #1, fusionada 05-11) |
| Consent lee el snippet estándar de gtag (`arguments`) | v1.4.2 |
| Tag Scanner sin IDs falsos; reglas de bloqueo sin duplicar | v1.4.2 |
| Cookie Audit no pierde eventos con el service worker dormido | v1.4.2 |
| Lab solo en su dominio; Time Travel `instanceof Date`; Cache Storage por sitio | v1.4.2 |

## Descartadas

| Idea | Motivo |
|---|---|
| Limitar Time Travel a un dominio | Antonio lo quiere para todo el navegador (29-10) |
| Shopify network_access: las apps declaran sus orígenes (05-11) | Afecta a apps de Shopify, no a lo que ve un analista en la web (09-11) |
| GA4 Data Manager, MCP de GA4, Looker Studio Union (semana 03-09/11) | No se ven desde el navegador (09-11) |
| sGTM pasa la IP completa a etiquetas de Ads (11-01-2027) | Ocurre en el servidor; no se ve desde el navegador (03-11) |
| Botón «Copiar informe de QA» en Inicio (propuesta 4) | «no 4» de Antonio (10-11). Además, Consent ya tenía «Copiar informe» |
| page_view al volver con bfcache en GTM (9-11) | Comportamiento buscado de GTM; el aviso de duplicado (≤ 3 s, misma URL) no salta al volver atrás (16-11) |
| Geolocalización de google_tag_data.xcd (Thyngster, 10-11) | No documentada por Google y no cambia una comprobación de QA hoy (16-11) |
| Conversion Lift, ValueTrack de AI Max, EDPB interés legítimo (semana 10-16/11) | No se ven desde el navegador (16-11) |
| Safari arregla los beacons de pagehide (Technology Preview 257, 20-11) | La extensión solo corre en Chrome: no se ve desde ella (23-11) |
| Cookie Audit > Conversiones avisa de las compras sin transaction_id, vacío o de relleno (PR #5) | Cerrada por Antonio el 05-12: Cookie Audit pasó a ser el Recorrido de compra en su v1.8.0, que ya avisa del transaction_id ausente; los valores de relleno los rehace él en la v1.8.1 |
| GPC en WebKit (18-11), Cloudflare Search for Agents, Meta Muse, ChatGPT Ads, informes de empleo (semana 24-30/11) | Safari no es Chrome; el resto no se ve desde el navegador o no cambia una comprobación de QA (30-11) |
| Search Journey Awareness, Ads Decoded A/B, Business Hub de ChatGPT, Shopify network_access y abandonedCheckoutUrl (semana 17-23/11) | No se ven desde el navegador o no cambian una comprobación de QA en la web (23-11) |
| GA4 reconcilia las compras del tag web con las importadas o del servidor por transaction_id (11-12) | La conciliación ocurre en GA4; desde el navegador solo se ve el transaction_id, que el Recorrido de compra ya revisa (14-12) |
| GTM: variables Visitor Country, Visitor Region y Geographic Match (08-12) | Las resuelve Google; la extensión no puede simular otro país (14-12) |
| Safari Technology Preview 258 quita unload y añade fetchLater (10-12); Shopify IDs opacos, sesiones solo de servidor y apps sin IP allowlist; dedup multi-fuente de GA4 (beta); SRM en A/B tests; Gemini Agent; Muse Interests (semana 15-21/12) | Safari no es Chrome; el resto no se ve desde el navegador o no cambia una comprobación de QA en la web (21-12) |
| Informe de páginas en AI Overviews, canal «unassigned imported», ChatGPT Ads, Meta Muse en la UE, Shopify custom apps (semana 08-14/12) | No se ven desde el navegador o no cambian una comprobación de QA en la web (14-12) |

| sGTM pasa la IP completa a las etiquetas de Ads (11-01-2027, otra vez en las noticias del 28-12); Safari 27.3 con GPC; MCP de Search Console; conector GA4 de BigQuery con null; Shopify REST y apps; DV360 sin agentes; IA y empleo (semana 22-28/12) | Ocurre en el servidor, en Safari o fuera de la web; no cambia una comprobación de QA en Chrome (28-12). Los fundamentos del Supremo alemán (I ZR 5/26) respaldan la mejora de cookies ya abierta |

## Texto original de las ideas pasadas a Hechas el 14-12 (para no perder historial)

| Idea | De dónde sale | Impacto | Encaje | Prueba | Riesgo | Total |
|---|---|---|---|---|---|---|
| GA4: avisar si un hit /g/collect lleva un email en claro o codificado (%40) en la URL (dl, dr), el título (dt) o un parámetro (ep.*, up.*). Google prohíbe mandar datos personales a Analytics y dice que suelen colarse por URLs, títulos y buscadores; hoy se busca a mano en la pestaña Red. Solo emails (teléfonos dan falsos avisos). Sin permisos: los hits ya se leen | Investigación 07-12 (flujos de trabajo de un analista) + support.google.com/analytics/answer/6366371 | 3 | 3 | 3 | 2 | 11 |
| Consent + Tag Scanner: avisar si píxeles que no son de Google (Meta, TikTok, Pinterest) envían antes de que el usuario responda al banner o después de rechazar. Su v1.9.0 avisa de los hits de Google antes del consentimiento, no de los demás. Sin señal estándar: se compara con la hora del update y con ad_storage | Noticia [Ext] 02-12 (demanda en EE. UU. por píxeles antes del banner; son alegaciones) + investigación 07-12 | 3 | 2 | 2 | 2 | 9 |
| Tag Scanner: avisar de «instalación no soportada»: un ID G-/AW-/DC- cargado por gtm.js (gtm.js?id=G-…) o gtag('config') sueltos junto a gtm.js. Google actualiza los snippets para que GTM deje de esperar esos config (anunciado 17-11 para enero de 2027, «pronto» en la ayuda) y avisó por correo a los contenedores afectados | Pista del 18-11 + noticia [Ext] del 18-11 (Antonio la marcó útil en la encuesta) + support.google.com/tagmanager/answer/17231523, confirmado el 23-11 | 3 | 3 | 3 | 2 | 11 |
| Visor del dataLayer: lista de cada push en orden (evento, claves, de qué dataLayer o contenedor), como dataslayer o el resumen de Tag Assistant. Hoy la extensión solo enseña el historial de consentimiento. Grande: herramienta nueva → propuesta 7 | Investigación 30-11 (otras herramientas de QA: dataslayer 2.0, Omnibug 2.1, Tag Assistant unificado) | 3 | 2 | 3 | 1 | 9 |

## Texto original de las ideas pasadas a Hechas el 07-12 (para no perder historial)

| Idea | De dónde sale | Impacto | Encaje | Prueba | Riesgo | Total |
|---|---|---|---|---|---|---|
| (05-12) OJO: las ideas de «Conversiones» y «Cookie Audit» de abajo se escribieron para el Cookie Audit antiguo. Desde la v1.8.0 es el Recorrido de compra (GA4, Ads y Meta): revisar en su código si ya lo hace antes de puntuarlas otra vez | — | | | | | |
| Conversiones: avisar si dos compras distintas (value u hora distintos) llevan el mismo transaction_id en la misma auditoría: ID fijo, Google las junta en una y se cuentan de menos. Sigue a v1.8.0 | Investigación 30-11 (otras herramientas de QA + ayuda de GA4 answer/12313109: «the same transaction ID shouldn't be used» / «undercount») | 2 | 3 | 3 | 3 | 11 |
| Conversiones GA4: avisar si un purchase lleva value pero no currency (GA4 no calcula ingresos sin currency). Hoy solo se omite la moneda | Investigación 30-11 (eventos ecommerce de GA4: currency obligatorio si hay value) | 2 | 3 | 3 | 3 | 11 |
| Consent: leer el estado que cree la propia etiqueta de Google (google_tag_data.ics.entries) y compararlo con lo que dice el dataLayer, para ver un update que no llega a la etiqueta. Estructura interna, no documentada | Noticia [Ext] 24-11 (Stape, CMP en Shopify) | 2 | 3 | 1 | 2 | 8 |
| Consent > Pings: mostrar el gcd decodificado de cada hit (al tocarlo) y avisar si un hit sale con Consent Mode inactivo (bandera de la posición 9 del gcd) o con GPC; sigue a v1.6.1. 30-11: la pista del 24-11 (TAGGRS) propone el mismo estado por hit en cinco clases (concedido, denegado activo, denegado por defecto, parcial, sin señal); el propio informe dice que Google no publica la tabla, así que la prueba sigue en 2 | Investigación 16-11 (Consent, librería consent-string) + pista 24-11 | 2 | 3 | 2 | 2 | 9 |
| Consent: aviso cuando un hit de Google (GA4/Ads) sale antes del `consent default` (sin gcs o con hora anterior). Google pide el default antes de cualquier config/event. (09-11: repuntuada, depende de leer `gcd`, cuyo formato Google no documenta → riesgo de avisos falsos) | Investigación 03-11 (Consent Mode) | 3 | 3 | 2 | 1 | 9 |

## Texto original de las ideas pasadas a Hechas el 21-12 (para no perder historial)

| Idea | De dónde sale | Impacto | Encaje | Prueba | Riesgo | Total |
|---|---|---|---|---|---|---|
| Consent: avisar si se crean cookies de medición con el consentimiento denegado: _ga nacida en esta carga con analytics_storage denegado, o _gcl_au / _fbp con ad_storage denegado, sin ningún «granted» antes. Google dice que con analytics_storage denegado las etiquetas «no leen ni escriben cookies de analítica» y con ad_storage denegado «no se escriben cookies nuevas de publicidad»: si aparecen, las escribe algo que se salta Consent Mode (gtag antiguo, etiqueta sin consentimiento, plantilla de terceros). Una regla más en CONSENT_AUDIT_RULES: el dato (visita.nuevas, con la hora de nacimiento de cada cookie) ya lo lee la v1.11.0. Sin permisos. Hacer cuando la v1.11.0 esté en main | Investigación 14-12 (Consent Mode) + developers.google.com/tag-platform/security/concepts/consent-mode + noticia 14-12 (el Supremo alemán, caso I ZR 5/26, falla el 17-12 sobre cookies de analítica sin consentimiento) | 3 | 3 | 3 | 3 | 12 |
