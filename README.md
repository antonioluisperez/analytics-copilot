# Analytics Copilot

[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Añadir%20a%20Chrome-2563EB?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/analytics-copilot/icnecmnkghkklcjmolmmcljdodeglfpe)

Toda tu medición web en una extensión. **10 herramientas para QA de analítica web**: comprobar que GA4, Google Ads y Meta reciben cada venta del anuncio a la compra, auditar Consent Mode, generar eventos de dataLayer y más. Pensada para quien implementa y depura GA4, GTM, Google Ads y Meta a diario. En español e inglés.

Funciona como **popup** en la barra de Chrome y como **panel dentro de DevTools** (pestaña "Analytics Copilot"), con un widget flotante que avisa de las features activas en la página.

![Analytics Copilot](docs/screenshots/menu.jpg)

## Herramientas

| | Herramienta | Qué hace |
|---|---|---|
| 🏷 | **Tags** | Escanea la página y detecta 40+ herramientas de tracking (GTM, GA4, Meta, TikTok, Hotjar…) con sus IDs, y permite bloquearlas al vuelo. Avisa de las instalaciones de Google tag que Google dejará de admitir y de los emails que se cuelan en los hits de GA4 |
| 🔒 | **Consent** | Inspector de Consent Mode v2: señales default→update, GCS/GCD decodificados, modo Básico vs Avanzado, hits de Google con su estado de consentimiento al disparo, calculadora GCD, lectura de TCF, GPP y GPC, auditoría con 29 reglas y copia de informe |
| 🍪 | **Recorrido de compra** | Haz el camino de un cliente, del anuncio a la página de gracias. Comprueba que el clic se guarda (`_gcl_aw`, `_fbc`), que la sesión de GA4 no se corta entre dominios y que la compra llega a **GA4, Google Ads y Meta** con value, currency, transaction_id, conversiones mejoradas, `fbc` y `eventID` |
| 📡 | **Debug** | Graba cada `dataLayer.push` de la pestaña con todos sus datos, agrupado por página, y no lo pierde al cambiar de página o de dominio. Ideal para seguir una compra de prueba de principio a fin. Su pestaña **Lanzar un evento** genera el `dataLayer.push()` del funnel ecommerce completo y eventos recomendados, para copiarlo o lanzarlo en la página |
| ⏩ | **Time Travel** | Simula otra fecha/hora en el navegador (`Date` override) para probar configuraciones programadas |
| 🔄 | **Cache** | Limpia cookies, storage, cache y service workers del sitio actual y recarga |
| 🧪 | **Lab** | Inyecta un GTM de prueba, hace push al dataLayer (JSON) y bloquea requests por patrón |
| 📸 | **Captura** | Iconos en la cabecera: pantallazo de la **página completa** (hace scroll y cose los tramos), ocultando cabeceras fijas para que no se repitan. Guarda la última captura y la abre en un **editor** donde añadir flechas, cajas y texto —movibles después de crearlos— y **difuminar datos sensibles** antes de compartirla |
| 📄 | **HTML** | Copia o descarga el HTML renderizado (DOM en vivo) de la página |
| 📟 | **Consola** | Captura `console.*` y errores JS de la página (sobrevive a recargas) para copiarlos o descargarlos |

Se abre como ventana desde el icono o anclada a la derecha (panel lateral de Chrome), donde se queda abierta mientras usas la web. También está como pestaña en DevTools.

## Instalación

### ⭐ Desde la Chrome Web Store (recomendado)

**[➕ Añadir a Chrome](https://chromewebstore.google.com/detail/analytics-copilot/icnecmnkghkklcjmolmmcljdodeglfpe)** — instalación en un clic y actualizaciones automáticas.

### Alternativa: modo desarrollador (para trastear con el código)

1. **[⬇ Descarga el ZIP de la última versión](https://github.com/antonioluisperez/analytics-copilot/releases/latest)** y descomprímelo
2. Abre `chrome://extensions/` y activa el **Modo de desarrollador** (interruptor arriba a la derecha)
3. Pulsa **"Cargar descomprimida"** y selecciona la carpeta descomprimida

> ⚠ En modo desarrollador, no muevas ni borres la carpeta: Chrome carga la extensión desde ahí.

## Ejemplo: comprobar que una venta de anuncio se atribuye

1. Abre **Recorrido de compra** y entra en la web como desde un anuncio, con su `gclid` o `fbclid` (o con los botones de prueba)
2. Navega y paga, también en la pasarela. Puedes cerrar la ventana, sigue grabando
3. En la página de gracias vuelve a abrirla. El informe va por tramos (aterrizaje, navegación y compra) y dice qué recibió cada plataforma y qué falla

Todo sin abrir la pestaña Network. Lo que se manda desde servidor (CAPI, sGTM) no se ve desde el navegador, y el informe lo avisa.

| | |
|---|---|
| ![Consent Mode](docs/screenshots/consent-mode.jpg) | ![Recorrido de compra](docs/screenshots/cookies.jpg) |

Y para documentar lo que encuentres, captura de página completa con editor: flechas, cajas, texto y difuminado de datos sensibles.

![Editor de capturas](docs/screenshots/editor.jpg)

## Permisos y privacidad

- **Todo es local**: la extensión no envía ningún dato a ningún servidor. Solo lee lo que ya ocurre en las páginas que visitas.
- Permisos fijos mínimos (`storage`, `scripting`, `browsingData`, `webNavigation`, `declarativeNetRequest`, `activeTab`).
- Los permisos sensibles son **opcionales y se piden al usarlos**: `cookies` y `webRequest` (al empezar un recorrido de compra) y acceso a sitios (`http/https`, al usar cualquier herramienta que inspeccione la página).

## Estructura

```
manifest.json      Manifest V3
background.js      Service worker (inyecciones, Lab y estado del recorrido)
recorrido.js       Motor del recorrido de compra
_locales/          Nombre y descripción en español e inglés
ui/                Popup, panel DevTools, visor de capturas, lógica y estilos
content/           Content scripts dinámicos (Time Travel, widget, captura de consola, consentimiento en el icono)
icons/             Iconos y fuentes SVG
docs/              Capturas, notas de versión y material de publicación
```

Documentación técnica completa en [ARQUITECTURA.md](ARQUITECTURA.md).
