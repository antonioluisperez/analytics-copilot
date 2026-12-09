# Briefing — página del portfolio para Analytics Copilot

**Para**: el proyecto que gestiona antonioluisperez.com
**Objetivo**: crear la página `antonioluisperez.com/analytics-copilot` presentando la extensión, enlazada desde la sección de herramientas/proyectos del portfolio.

---

## Qué es el producto (elevator pitch)

Analytics Copilot es una extensión de Chrome (Manifest V3) con **11 herramientas de QA para analítica web**, creada por Antonio Luis Pérez. Comprueba que GA4, Google Ads y Meta reciben cada venta del anuncio a la compra, audita Consent Mode v2, genera eventos de dataLayer y documenta hallazgos con capturas de página completa anotadas. Todo desde el popup o el panel de DevTools, sin abrir la pestaña Network, en español e inglés. 100% local: no envía ningún dato a ningún servidor.

## Enlaces

| Qué | URL |
|---|---|
| Repositorio (código, MIT) | https://github.com/antonioluisperez/analytics-copilot |
| Descarga (ZIP, release) | https://github.com/antonioluisperez/analytics-copilot/releases/latest |
| Política de privacidad | https://github.com/antonioluisperez/analytics-copilot/blob/main/PRIVACY.md |
| Chrome Web Store | https://chromewebstore.google.com/detail/analytics-copilot/icnecmnkghkklcjmolmmcljdodeglfpe — **YA APROBADA**: el botón principal debe ser "Añadir a Chrome" apuntando aquí |
| LinkedIn del autor | https://www.linkedin.com/in/antonio-luis-perez-carmona/ |

## Imágenes (URLs públicas, listas para usar)

Base: `https://raw.githubusercontent.com/antonioluisperez/analytics-copilot/main/`

- `icons/logo.svg`, logo vectorial "Hojas en A" (dos hojas blancas que forman una A y un punto, sobre insignia negra `#1C1B19`). El usuario puede cambiar el color del icono en Ajustes
- `docs/screenshots/menu.jpg` — **hero/principal**: la parrilla de herramientas (1280×800)
- `docs/screenshots/editor.jpg` — editor de anotaciones sobre una captura de página completa (1280×800)
- `docs/screenshots/consent-mode.jpg` — inspector de Consent Mode
- `docs/screenshots/cookies.jpg`, del Cookie Audit antiguo. No usar hasta que haya captura del Recorrido de compra
- `docs/screenshots/push-event.jpg` — generador de eventos GA4
- `docs/screenshots/tags.jpg` — detector de tags
- `docs/screenshots/promo-marquee-1400x560.png` — banner horizontal (sirve como OG image / cabecera)
- `docs/screenshots/promo-small-440x280.png` — tile compacta

Todas las capturas van sobre fondo slate `#1F2937` — combinan bien sobre fondos oscuros o como tarjetas con sombra sobre claro.

## Estructura sugerida de la página

1. **Hero**: logo + "Analytics Copilot" + claim: *"Toda tu medición web en una extensión"* y debajo *"GA4, GTM, Consent Mode y la atribución de Google Ads y Meta en un clic. La única extensión que necesitas para auditar una web."* + 2 CTAs: "Descargar (GitHub)" y "Chrome Web Store (próximamente)" + captura `menu.jpg`
2. **Las 11 herramientas** (grid con iconos/emojis):
   - 🔒 **Consent** — Inspector de Consent Mode v2: señales default→update, GCS/GCD decodificado, modo Básico vs Avanzado, hits de Google con su estado de consentimiento al disparo, calculadora GCD, lectura de TCF, GPP y GPC y auditoría con 27 reglas
   - 🍪 **Recorrido de compra**. Haz el camino de un cliente, del anuncio a la compra, y te dice si GA4, Google Ads y Meta reciben lo necesario para atribuir la venta: el clic guardado en su cookie, la sesión sin cortes entre dominios y la compra con su importe, moneda e ID
   - 🏷 **Tags** — Detecta 40+ herramientas de tracking con sus IDs y permite bloquearlas para pruebas
   - 📡 **dataLayer en vivo**. Graba cada dataLayer.push de la pestaña, página a página, sin perderlo al cambiar de página o de dominio
   - 📈 **Eventos GA4** — Generador de dataLayer.push() del funnel ecommerce completo
   - ⏩ **Time Travel** — Simula otra fecha/hora en el navegador
   - 🔄 **Cache** — Limpia cookies/storage/cache del sitio y recarga
   - 🧪 **Lab** — Inyecta GTM de prueba, push al dataLayer (JSON) y bloqueo de requests
   - 📄 **HTML** — Copia o descarga el DOM renderizado
   - 📟 **Consola** — Captura console.* y errores JS (sobrevive a recargas)
   - 📸 **Captura** — Pantallazo de la página completa (scroll + cosido) con editor para anotar con flechas, cajas y texto y difuminar datos sensibles antes de compartir
3. **El flujo estrella** (diferencial del producto, sección "cómo se usa"): *entra como desde un anuncio con gclid o fbclid, navega y paga, y en la página de gracias mira qué recibió cada plataforma, tramo a tramo. Sin abrir el Network.*
4. **Capturas** (carrusel o grid con las 4 restantes)
5. **Privacidad**: "100% local. Sin cuentas, sin telemetría, sin servidores. Los permisos sensibles son opcionales y se piden al usarlos." + enlace a PRIVACY.md
6. **Instalación** (mientras no esté en la Store): 4 pasos — descargar ZIP de la release → descomprimir → chrome://extensions + Modo desarrollador → "Cargar descomprimida"
7. **Footer**: código abierto (MIT) en GitHub · hecho por Antonio Luis Pérez

## Branding

- Logo negro `#1C1B19` con hojas blancas. Fondo de las capturas slate `#1F2937`. Azul primario de la interfaz `#2563EB`
- Tipografía de sistema (system-ui) — la extensión no usa webfonts
- Tono: técnico-práctico, para gente de analítica y marketing. La extensión está en español e inglés

## SEO

- Title: `Analytics Copilot — extensión de Chrome para QA de analítica web | Antonio Luis Pérez`
- Meta description: `11 herramientas para auditar GA4, GTM, Google Ads y Consent Mode desde Chrome: sesión, atribución, conversiones, consentimiento y capturas anotadas. Gratis y open source.`
- OG image: `docs/screenshots/promo-marquee-1400x560.png`

## Actualización pendiente en la landing

La extensión **ya está aprobada en la Chrome Web Store**. Sustituir el botón placeholder "Chrome Web Store · próximamente" por el CTA principal:

**Añadir a Chrome** → https://chromewebstore.google.com/detail/analytics-copilot/icnecmnkghkklcjmolmmcljdodeglfpe

El botón de descarga desde GitHub pasa a ser secundario ("o instálala en modo desarrollador desde GitHub").
