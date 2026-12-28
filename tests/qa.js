// Prueba de la extensión en un Chrome real, sin dependencias.
//
//   node tests/qa.js            (CHROME=ruta si Chrome no está en la ruta por defecto)
//   node tests/qa.js icono      solo los casos con ese texto en el nombre
//   PARTE=2/4 PUERTO=8802 node tests/qa.js   un trozo, para lanzar varios a la vez
//
// Carga una copia de la extensión con los permisos ya concedidos (los opcionales no
// se pueden aceptar sin un clic), abre tests/web/ en http://localhost:8799 y abre el
// popup como pestaña, con chrome.tabs.query apuntando a esa web. Cada caso de
// CASOS comprueba un fallo que ya pasó una vez. Sale con código 1 si alguno falla.
// Deja capturas del popup en tests/capturas/ (fuera de git).
//
// Chrome solo deja cargar extensiones sin firmar por CDP con --remote-debugging-pipe
// y --enable-unsafe-extension-debugging: por eso habla por pipe y no por WebSocket.
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const SALIDA = path.join(__dirname, 'capturas');
const PUERTO = Number(process.env.PUERTO) || 8799;
const WEB = `http://localhost:${PUERTO}/`;
const OTRA_WEB = `http://127.0.0.1:${PUERTO}/`;
const CHROME = process.env.CHROME || (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : '/usr/bin/google-chrome');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Copia de la extensión con permisos concedidos ----------
const ext = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-ext-'));
for (const f of ['manifest.json', 'background.js', 'recorrido.js', 'ui', 'content', 'icons', '_locales']) {
    fs.cpSync(path.join(RAIZ, f), path.join(ext, f), { recursive: true });
}
const manifest = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
manifest.host_permissions = manifest.optional_host_permissions;
delete manifest.optional_host_permissions;
manifest.permissions.push(...(manifest.optional_permissions || []));
delete manifest.optional_permissions;
fs.writeFileSync(path.join(ext, 'manifest.json'), JSON.stringify(manifest, null, 2));

// ---------- Web de prueba ----------
const srv = http.createServer((req, res) => {
    const f = path.join(__dirname, 'web', req.url.split('?')[0] === '/' ? 'index.html' : req.url.split('?')[0]);
    fs.readFile(f, (e, b) => {
        if (e) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(b);
    });
}).listen(PUERTO);

// ---------- Chrome por pipe ----------
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-perfil-'));
const args = ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
    `--user-data-dir=${perfil}`, '--no-first-run', '--hide-scrollbars', 'about:blank'];
if (process.platform === 'linux') args.push('--no-sandbox');
const chrome = spawn(CHROME, args, { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let id = 0, buf = '';
const pend = new Map();
const errores = [];
chrome.stdio[4].on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\0')) >= 0) {
        const m = JSON.parse(buf.slice(0, i));
        buf = buf.slice(i + 1);
        if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); continue; }
        // Google Ads y Meta no salen a internet: se contestan aquí con un 204
        if (m.method === 'Fetch.requestPaused') { cdp('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 204 }, m.sessionId); continue; }
        if (m.method === 'Runtime.exceptionThrown') errores.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errores.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200));
        if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && m.params.entry.source !== 'network') errores.push(m.params.entry.text.slice(0, 200));
    }
});
const cdp = (method, params = {}, sessionId) => new Promise((r) => {
    const n = ++id;
    pend.set(n, r);
    chrome.stdio[3].write(JSON.stringify({ id: n, method, params, sessionId }) + '\0');
});

const STUB_TABS = `if (window.chrome && chrome.tabs) { const q = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = () => q({ url: ['${WEB}*', '${OTRA_WEB}*'] }); }`;

let extId, web, popT, pop;
async function abrirPopup() {
    popT = (await cdp('Target.createTarget', { url: 'about:blank' })).result.targetId;
    pop = (await cdp('Target.attachToTarget', { targetId: popT, flatten: true })).result.sessionId;
    await cdp('Page.enable', {}, pop);
    await cdp('Runtime.enable', {}, pop);
    await cdp('Log.enable', {}, pop);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 420, height: 640, deviceScaleFactor: 1, mobile: false }, pop);
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: STUB_TABS }, pop);
    // Las comprobaciones leen textos en español: sin idioma elegido, español
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: "try { if (!localStorage.getItem('ac-lang')) localStorage.setItem('ac-lang', 'es'); } catch (e) {}" }, pop);
    await cdp('Page.navigate', { url: `chrome-extension://${extId}/ui/popup.html` }, pop);
    await espera(1500);
}
async function ev(expr, sess = pop) {
    const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, sess);
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'excepción');
    return r.result?.result?.value;
}
async function navegar(url) { await cdp('Page.navigate', { url }, web); await espera(3000); }
async function foto(nombre) {
    const r = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, pop);
    fs.writeFileSync(path.join(SALIDA, nombre + '.png'), Buffer.from(r.result.data, 'base64'));
}
const pestanaAuditada = `(async () => Number(Object.keys((await chrome.storage.session.get('auditTabs')).auditTabs || {})[0]))()`;

// Recorrido de compra: empieza a grabar en la tienda falsa y lee el informe
async function grabarEn(url) {
    await navegar(url);
    await ev("navigateTo('crossdomain'); caStartAudit(); 1"); await espera(2000);
}
async function informe() {
    return ev(`(async () => { const id = (await chrome.tabs.query({}))[0].id;
        return new Promise(r => chrome.runtime.sendMessage({ type: 'audit-check', tabId: id }, x => r(x && x.report))); })()`);
}
// "aterrizaje.ads" -> "ok ads-guardado"
function filas(r) {
    const o = {};
    for (const t of r.tramos) for (const f of t.filas) o[t.id + '.' + f.plat] = f.nivel + ' ' + f.code + (f.notas.length ? ' [' + f.notas.map((n) => n.code).join(',') + ']' : '');
    return o;
}
function comparar(o, esperado) {
    const mal = Object.keys(esperado).filter((k) => !(o[k] || '').startsWith(esperado[k]));
    return mal.length ? mal.map((k) => `${k}: "${o[k] || 'no está'}" en vez de "${esperado[k]}"`).join('; ') : null;
}

// ---------- Casos: cada uno devuelve null si pasa o el motivo si falla ----------
const CASOS = [
    ['Consent Mode lee el snippet estándar de gtag (arguments, no arrays)', async () => {
        await ev("navigateTo('consent'); 1"); await espera(2500); await foto('consent');
        const d = await ev('({ w: lastConsentData.waitForUpdate, r: lastConsentData.regions, p: lastConsentData.urlPassthrough, x: lastConsentData.adsDataRedaction, reglas: auditConsent(lastConsentData).map(f => f.ruleId) })');
        if (d.w !== 500) return 'wait_for_update = ' + d.w;
        if (d.r.join() !== 'ES,FR') return 'region = ' + d.r.join();
        if (d.p !== true || d.x !== true) return 'url_passthrough/ads_data_redaction no leídos';
        const falsos = d.reglas.filter((r) => ['wait-for-update-missing', 'url-passthrough-hint', 'ads-data-redaction-recommended'].includes(r));
        return falsos.length ? 'avisos falsos: ' + falsos.join(', ') : null;
    }],
    ['Consent da un veredicto y enseña las 7 señales al cargar y ahora', async () => {
        const r = await ev(`(() => {
            const d = JSON.parse(JSON.stringify(lastConsentData));
            const s = (def, upd) => ({ default: def, update: upd, current: upd || def });
            d.signals.analytics_storage = s('denied', 'granted');
            d.signals.ad_storage = s('denied', 'denied');
            d.signals.ad_user_data = s('denied', 'denied');
            d.signals.ad_personalization = s('denied', null);
            d.cmp = 'Cookiebot';
            d.detected = true; d.v2 = true;
            // Visita neutra: en el CI (EE. UU.) gtag crea _ga solo y saltaría la regla de la CMP que acepta sola
            d.visita = { interactuo: null, nuevas: [] };
            renderConsentResults(d);
            const tl = document.getElementById('consentTimeline');
            const celdas = (k) => [...tl.querySelector('[data-senal="' + k + '"]').querySelectorAll('.cmv-v')].map((c) => c.textContent).join('/');
            const ok = {
                titular: document.getElementById('consentBadge').textContent,
                tono: document.getElementById('consentBanner').dataset.tono,
                lead: document.getElementById('consentLead').textContent,
                oculto: tl.classList.contains('hidden'),
                filas: tl.querySelectorAll('.cmv-r[data-senal]').length,
                an: celdas('analytics_storage'),
                rmk: celdas('ad_personalization') };
            // Sin ad_user_data es un fallo de v2: el veredicto tiene que decirlo
            const m = JSON.parse(JSON.stringify(d));
            delete m.signals.ad_user_data;
            renderConsentResults(m);
            ok.malTitular = document.getElementById('consentBadge').textContent;
            ok.malTono = document.getElementById('consentBanner').dataset.tono;
            ok.malLista = document.querySelectorAll('#consentFallos li').length;
            renderConsentResults(d);
            return ok;
        })()`);
        await foto('consent-elegido');
        await ev('runConsentScan().then(() => 1)');
        if (r.titular !== 'Consent Mode funciona' || r.tono !== 'bien') return 'veredicto: ' + r.titular + ' ' + r.tono;
        if (!r.lead.includes('Cookiebot')) return 'frase: ' + r.lead;
        if (r.oculto || r.filas !== 7) return 'tabla: oculta=' + r.oculto + ' filas=' + r.filas;
        if (r.an !== 'denied/granted') return 'analítica: ' + r.an;
        // ad_personalization no viene en el update: sigue el default
        if (r.rmk !== 'denied/denied') return 'remarketing: ' + r.rmk;
        if (!/fallo/.test(r.malTitular) || r.malTono !== 'mal' || r.malLista < 1) return 'con fallo: ' + r.malTitular + ' ' + r.malTono + ' ' + r.malLista;
        return null;
    }],
    ['La sombra de abajo avisa de que hay más contenido y se va al llegar al final', async () => {
        const r = await ev(`(async () => {
            const f = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
            const extra = document.createElement('div');
            extra.style.height = '2000px';
            document.querySelector('.tab-content:not(.hidden)').appendChild(extra);
            const sc = document.scrollingElement;
            sc.scrollTop = 0; await f();
            const sombra = document.querySelector('.scroll-sombra');
            const arriba = sombra.classList.contains('is-visible');
            sc.scrollTop = sc.scrollHeight; await f();
            const abajo = sombra.classList.contains('is-visible');
            extra.remove(); sc.scrollTop = 0; await f();
            return { arriba, abajo };
        })()`);
        if (!r.arriba) return 'no sale la sombra con contenido debajo';
        return r.abajo ? 'la sombra sigue al llegar al final' : null;
    }],
    ['La Consola en vivo cuenta errores, avisos y logs y enseña los últimos mensajes', async () => {
        await ev("navigateTo('console'); 1"); await espera(1500);
        const r = await ev(`(() => {
            consoleHostname = 'tienda.test';
            consoleCapturing = true; consoleLiveSync(); clearInterval(consoleTimer); consoleTimer = 1;
            consoleStartTs = Date.now() - 83000;
            setConsoleToggleUI(true);
            const ahora = Date.now();
            const logs = [
                { level: 'log', ts: ahora - 9000, text: 'GTM cargado' },
                { level: 'warn', ts: ahora - 7000, text: 'gtag: consent default tardío' },
                { level: 'log', ts: ahora - 5000, text: 'dataLayer.push view_item' },
                { level: 'error', ts: ahora - 3000, text: 'Uncaught TypeError: fbq is not a function' },
                { level: 'info', ts: ahora - 1000, text: 'add_to_cart enviado' } ];
            renderConsoleLogs(logs);
            consoleTick();
            const q = (id) => document.getElementById(id);
            return {
                visible: !q('conLive').classList.contains('hidden'),
                vacio: !q('conEmpty').classList.contains('hidden'),
                nums: [q('conNumErr').textContent, q('conNumWarn').textContent, q('conNumLog').textContent].join('/'),
                host: q('conLiveHost').textContent,
                tiempo: q('conLiveTime').textContent,
                feed: [...q('conLiveFeed').children].map((li) => li.className.split(' ')[1]).join(' '),
                primero: q('conLiveFeed').firstElementChild.textContent };
        })()`);
        await foto('consola-en-vivo');
        await ev(`(() => { consoleTimer = null; setConsoleToggleUI(false); renderConsoleLogs([]); return 1; })()`);
        if (!r.visible || r.vacio) return 'vista: visible=' + r.visible + ' vacío=' + r.vacio;
        if (r.nums !== '1/1/3') return 'contadores: ' + r.nums;
        if (r.host !== 'Grabando en tienda.test') return 'host: ' + r.host;
        if (r.tiempo !== '01:23') return 'cronómetro: ' + r.tiempo;
        if (r.feed !== 'con-ev-log con-ev-error con-ev-log con-ev-warn') return 'últimos: ' + r.feed;
        return r.primero.includes('add_to_cart') ? null : 'el más reciente no va arriba: ' + r.primero;
    }],
    ['La calculadora gcd lee las mayúsculas (declare y delegación) sin inventar estados', async () => {
        // Ejemplos de la librería analytics-debugger/consent-string (Thyngster, nov 2026)
        const leer = (gcd) => ev(`(() => { navigateTo('consent'); consentGcdCalcInput.value = '${gcd}';
            consentGcdCalcInput.dispatchEvent(new Event('input'));
            return [...consentGcdCalcOut.querySelectorAll('.cm-gcd-meaning')].map(e => e.textContent); })()`);
        const clasico = await leer('13p3p3p3p5l1');
        if (clasico.length !== 4 || clasico.some((t) => t !== 'Denegado (default, sin update)')) return '13p3p3p3p5l1 cambia: ' + JSON.stringify(clasico);
        const declare = await leer('13l3l3R2l5l1');
        if (declare.length !== 4) return '13l3l3R2l5l1 no se decodifica';
        if (/Denegado/.test(declare[2]) || !/eclarado: permitido/.test(declare[2])) return 'ad_user_data con R: ' + declare[2];
        const conUpdate = await leer('13q3q3W2q5l1');
        if (!/Denegado → Denegado/.test(conUpdate[2]) || !/declarado: permitido/.test(conUpdate[2])) return 'ad_user_data con W: ' + conUpdate[2];
        const delegado = await leer('13p3lPR2l5l1');
        if (delegado.length !== 4) return '13p3lPR2l5l1 sale como formato no reconocido';
        const cortadas = await ev(`(() => { document.querySelector('details.cm-details').open = true; consentGcdCalcInput.scrollIntoView();
            return [...consentGcdCalcOut.querySelectorAll('.cm-gcd-meaning')].filter(e => e.scrollWidth > e.clientWidth + 1).length; })()`);
        await foto('consent-gcd');
        if (cortadas) return cortadas + ' etiquetas cortadas en la calculadora';
        return /ad_storage/.test(delegado[2]) && /denegado/i.test(delegado[2]) ? null : 'ad_user_data delegado: ' + delegado[2];
    }],
    ['El gcd enseña su cola (GPC, Consent Mode activo, defaults del contenedor) y la auditoría la usa', async () => {
        const r = await ev(`(() => {
            navigateTo('consent');
            const cola = (gcd) => { consentGcdCalcInput.value = gcd; consentGcdCalcInput.dispatchEvent(new Event('input'));
                return [...consentGcdCalcOut.querySelectorAll('.cm-gcd-nota')].map(e => e.textContent).join('|'); };
            const NUEVAS = ['implicit-granted', 'hits-before-consent', 'container-scoped-defaults', 'gpc-honoured', 'ads-signals-off'];
            const reglas = (d) => auditConsent(d).map(f => f.ruleId).filter(id => NUEVAS.includes(id)).sort().join(',');
            // Sin lo que dice el tag real: fuera de ES y FR (GitHub corre en EE. UU.) Google da
            // permitido implícito con razón, porque el default de la web lleva region
            const base = JSON.parse(JSON.stringify(lastConsentData));
            base.effective = null; base.gcdRaw = null; base.networkHits = [];
            const mal = JSON.parse(JSON.stringify(base));
            mal.effective = { ad_storage: 2, analytics_storage: 3 };
            mal.gcdRaw = '13p3p3p3pfG6';
            mal.networkHits = [{ gcs: 'G1--', gcd: '13l3l3l3l1l1', vendor: 'GA4', timestamp: 1 }, { gcs: 'G100', gcd: '13p3p3p3pfG6', vendor: 'GA4', timestamp: 2 }];
            const out = { normal: cola('13l3l3R2l5l1'), contenedor: cola('13p3p3p3p1G6'), base: reglas(base), mal: reglas(mal) };
            consentGcdCalcInput.value = ''; consentGcdCalcInput.dispatchEvent(new Event('input'));
            return out;
        })()`);
        if (r.normal !== 'Activo cuando salió el hit|No aplica|Sin fijar|No se usan') return '13l3l3R2l5l1: ' + r.normal;
        if (!/^Nada fijado/.test(r.contenedor) || !/Sí, pisan/.test(r.contenedor)) return '13p3p3p3p1G6: ' + r.contenedor;
        if (r.base) return 'avisos falsos en la web de prueba: ' + r.base;
        return r.mal === 'ads-signals-off,container-scoped-defaults,gpc-honoured,hits-before-consent,implicit-granted' ? null : 'reglas: ' + r.mal;
    }],
    ['Consent lee TCF, GPP y GPC de la CMP y avisa si no cuadran con Consent Mode', async () => {
        // CMP falsa en la web: TCF con el propósito 1 aceptado pero sin Google (755), GPP y GPC
        const fuente = await ev('scanPrivacyFrameworks.toString()');
        const fw = await ev(`(() => {
            window.__tcfapi = (cmd, v, cb) => setTimeout(() => cb({ gdprApplies: true, eventStatus: 'useractioncomplete', cmpId: 7, tcString: 'CPx',
                purpose: { consents: { 1: true, 2: true, 3: false, 4: false } }, vendor: { consents: { 755: false, 91: true } } }, true), 50);
            window.__gpp = (cmd, cb) => cb({ gppString: 'DBAB', applicableSections: [7], supportedAPIs: ['2:tcfeuv2'], signalStatus: 'ready' }, true);
            Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
            return (${fuente})();
        })()`, web);
        if (!fw || !fw.tcf || fw.tcf.purposes.join() !== '1,2' || fw.tcf.google !== false || fw.tcf.vendors !== 1) return 'TCF leído: ' + JSON.stringify(fw && fw.tcf);
        if (!fw.gpp || fw.gpp.applicable.join() !== '7' || fw.gpc !== true) return 'GPP/GPC leídos: ' + JSON.stringify(fw);
        const r = await ev(`(() => {
            const d = JSON.parse(JSON.stringify(lastConsentData));
            const s = (v) => ({ default: 'denied', update: v, current: v });
            d.signals.ad_storage = s('granted'); d.signals.ad_personalization = s('granted');
            d.frameworks = ${JSON.stringify(fw)};
            const ids = auditConsent(d).map(f => f.ruleId).filter(id => /^(tcf|gpc-ignored)/.test(id)).sort().join(',');
            renderConsentResults(d);
            const filas = [...document.querySelectorAll('#consentFwBody .cm-gcd-type')].map(e => e.textContent).join(',');
            const oculto = document.getElementById('consentFwSection').classList.contains('hidden');
            const base = JSON.parse(JSON.stringify(lastConsentData)); base.frameworks = null;
            const limpio = auditConsent(base).some(f => /^(tcf|gpc-ignored)/.test(f.ruleId || ''));
            return { ids, filas, oculto, limpio };
        })()`);
        await ev('runConsentScan().then(() => 1)');
        if (r.oculto || r.filas !== 'TCF v2,GPP,GPC') return 'filas: ' + r.filas + ' oculto=' + r.oculto;
        if (r.limpio) return 'avisos de TCF/GPC sin CMP';
        // ad_personalization granted contra 3 y 4 denegados; propósito 1 sí pero sin Google
        return r.ids === 'gpc-ignored,tcf-google-vendor-missing,tcf-vs-consent-mode' ? null : 'reglas: ' + r.ids;
    }],
    ['Debug guarda los pushes página a página aunque se cambie de página o de dominio', async () => {
        await navegar(WEB);
        await ev("navigateTo('datalayer'); 1"); await espera(800);
        await ev("dlvAlternar().then(() => 1)"); await espera(1200);
        // Pushes en la primera página, también si la web cambia push (como GTM) o reasigna el array
        await ev(`(() => {
            dataLayer.push({ event: 'view_item', ecommerce: { value: 10, currency: 'EUR', items: [{ item_id: 'A1' }] }, el: document.body, cb: function () {} });
            const orig = dataLayer.push; dataLayer.push = function () { return orig.apply(dataLayer, arguments); };
            dataLayer.push({ event: 'add_to_cart' });
            return 1; })()`, web);
        await espera(1200);
        await navegar(WEB + 'tienda.html');
        await ev("window.dataLayer = window.dataLayer || []; dataLayer.push({ event: 'begin_checkout' }); window.dataLayer = [{ event: 'reasignado' }]; 1", web);
        await espera(1200);
        await navegar(OTRA_WEB + 'tienda.html');
        await ev("window.dataLayer = window.dataLayer || []; dataLayer.push({ event: 'purchase', ecommerce: { transaction_id: 'T-1', value: 25, currency: 'EUR', items: [{ item_id: 'A1', price: 10 }, { item_id: 'B2', price: 15 }] } }); 1", web);
        await espera(2000);
        const r = await ev(`(async () => {
            await dlvLeer();
            const pags = dlvSt.paginas.map(p => p.pushes.map(ps => dlvNombre(ps.datos)).filter(n => !/^gtm\.|^gtag /.test(n)).join('+'));
            const vista = dlvPintar(), cabs = document.querySelectorAll('#dlvLista .dlv-paso').length;
            const compra = [...document.querySelectorAll('#dlvLista .dlv-push')].find(d => d.querySelector('.dlv-ev').textContent === 'purchase');
            // Al abrir la compra: claves con su ruta de GTM y los productos en tabla
            if (compra) compra.open = true;
            await new Promise(ok => setTimeout(ok, 50));
            const claves = compra ? [...compra.querySelectorAll('.dlv-kv dt')].map(e => e.textContent).join(',') : '';
            const filasItems = compra ? compra.querySelectorAll('.dlv-items tr').length : 0;
            // Como en GTM: la última página y el último push, arriba
            const primero = document.querySelector('#dlvLista .dlv-paso');
            const arriba = primero ? primero.querySelector('.rc-num').textContent + ' ' + primero.querySelector('.dlv-ev').textContent : '';
            const paso1 = [...document.querySelectorAll('#dlvLista .dlv-paso')].pop();
            const ordenPaso1 = paso1 ? [...paso1.querySelectorAll('.dlv-ev')].map(e => e.textContent).filter(n => !/^gtag /.test(n)).join('+') : '';
            const ruido = [...document.querySelectorAll('#dlvLista .dlv-push.dlv-ruido .dlv-ev')].map(e => e.textContent).filter(n => /^gtag /.test(n)).length;
            const vi = dlvSt.paginas[0].pushes.find(ps => ps.datos && ps.datos.event === 'view_item');
            return { pags, cabs, claves, filasItems, ruido, arriba, ordenPaso1, grabando: dlvSt.active, res: compra ? compra.querySelector('.dlv-res').textContent : null,
                el: vi && vi.datos.el, cb: vi && vi.datos.cb };
        })()`);
        await foto('datalayer-en-vivo');
        await ev("dlvAlternar().then(() => 1)");
        await navegar(WEB);
        const parado = await ev("(async () => { await dlvLeer(); return dlvSt.active; })()");
        if (!r.grabando || parado) return 'grabando=' + r.grabando + ' tras parar=' + parado;
        if (r.pags.join(' | ') !== 'view_item+add_to_cart | begin_checkout+reasignado | purchase') return 'páginas: ' + r.pags.join(' | ');
        if (r.cabs !== 3) return r.cabs + ' bloques de página';
        if (r.el !== '<body>' || r.cb !== '[función]') return 'nodo/función: ' + r.el + ' ' + r.cb;
        if (r.claves !== 'ecommerce.transaction_id,ecommerce.value,ecommerce.currency' || r.filasItems !== 3) return 'detalle: ' + r.claves + ' filas=' + r.filasItems;
        if (r.ruido < 1) return 'los comandos de gtag no salen atenuados';
        if (r.arriba !== '3 purchase' || r.ordenPaso1 !== 'add_to_cart+view_item') return 'orden: arriba "' + r.arriba + '", paso 1 ' + r.ordenPaso1;
        return r.res === '25 EUR, 2 productos, T-1' ? null : 'resumen: ' + r.res;
    }],
    ['El panel lateral usa el mismo popup a todo el ancho y Ajustes elige qué abre el icono', async () => {
        // Lo que deja preparado background.js al arrancar
        const ini = await ev(`(async () => ({ path: (await chrome.sidePanel.getOptions({})).path, popup: await chrome.action.getPopup({}) }))()`);
        if (!/popup\.html\?lateral/.test(ini.path || '')) return 'ruta del panel lateral: ' + ini.path;
        if (!/ui\/popup\.html$/.test(ini.popup)) return 'el icono no abre el popup: ' + ini.popup;
        // "A la derecha" en Ajustes: el icono pasa a abrir el panel
        await ev(`(() => { document.querySelector('[data-abrir="lateral"]').click(); return 1; })()`); await espera(800);
        const lat = await ev(`(async () => ({ popup: await chrome.action.getPopup({}), marcado: document.querySelector('[data-abrir="lateral"]').getAttribute('aria-checked') }))()`);
        await ev(`(() => { document.querySelector('[data-abrir="popup"]').click(); return 1; })()`); await espera(800);
        const vuelta = await ev('chrome.action.getPopup({})');
        if (lat.popup !== '' || lat.marcado !== 'true') return 'con "a la derecha": popup=' + lat.popup + ' marcado=' + lat.marcado;
        if (!/ui\/popup\.html$/.test(vuelta)) return 'al volver a "ventana": ' + vuelta;
        // El popup abierto como panel lateral, en un ancho de panel
        await cdp('Emulation.setDeviceMetricsOverride', { width: 340, height: 700, deviceScaleFactor: 1, mobile: false }, pop);
        await cdp('Page.navigate', { url: `chrome-extension://${extId}/ui/popup.html?lateral=1` }, pop);
        await espera(1500);
        await ev("navigateHome(); 1");
        const r = await ev(`(() => ({
            clase: document.body.classList.contains('lateral-mode'),
            ancho: document.body.getBoundingClientRect().width,
            desborda: document.scrollingElement.scrollWidth > innerWidth + 1,
            boton: getComputedStyle(document.getElementById('lateralBtn')).display,
            columnas: getComputedStyle(document.getElementById('homeGrid')).gridTemplateColumns.split(' ').length }))()`);
        await foto('panel-lateral');
        await cdp('Emulation.setDeviceMetricsOverride', { width: 420, height: 640, deviceScaleFactor: 1, mobile: false }, pop);
        await cdp('Page.navigate', { url: `chrome-extension://${extId}/ui/popup.html` }, pop);
        await espera(1500);
        if (!r.clase || r.ancho < 330) return 'no ocupa el panel: clase=' + r.clase + ' ancho=' + r.ancho;
        if (r.desborda) return 'desborda en horizontal a 340 px';
        if (r.boton !== 'none') return 'el botón de anclar sigue a la vista en el panel';
        return r.columnas >= 2 ? null : 'Inicio en ' + r.columnas + ' columna';
    }],
    ['Inicio cuadra en 3 por 3 y Eventos GA4 vive como pestaña de Debug', async () => {
        const r = await ev(`(async () => {
            navigateHome();
            const cards = [...document.querySelectorAll('#homeGrid .home-card')];
            const colores = cards.map(c => getComputedStyle(c).color);
            navigateTo('events');
            await new Promise(ok => setTimeout(ok, 400));
            const lanzar = !document.getElementById('dbgLanzar').classList.contains('hidden') && document.getElementById('evSelect').options.length > 0;
            const titulo = document.querySelector('#tabDataLayer .tool-back-title').textContent;
            document.querySelector('[data-dbgtab="vivo"]').click();
            const vivo = !document.getElementById('dbgVivo').classList.contains('hidden') && document.getElementById('dbgLanzar').classList.contains('hidden');
            // Las pestañas de Debug no pueden tocar las de Consent (comparten clase)
            const consentIntacto = document.querySelector('[data-cmtab="estado"]').classList.contains('is-active') && !document.getElementById('cmTabEstado').classList.contains('hidden');
            navigateHome();
            const botones = [...document.querySelectorAll('.header-actions .shot-icon-btn:not(.hidden)')].map(b => getComputedStyle(b).borderColor);
            return { n: cards.length, distintos: new Set(colores).size, lanzar, vivo, titulo, consentIntacto, azules: botones.filter(c => c === 'rgb(37, 99, 235)').length };
        })()`);
        await foto('inicio');
        await ev("navigateTo('events'); shotShowResult(true); 1"); await espera(500);
        await foto('debug-lanzar');
        await ev("shotShowResult(false); navigateHome(); 1");
        if (r.n !== 9 || r.distintos !== 9) return r.n + ' tarjetas con ' + r.distintos + ' colores distintos';
        if (!r.lanzar || r.titulo !== 'Debug') return 'Eventos GA4 no abre "Lanzar un evento" en Debug: ' + JSON.stringify(r);
        if (!r.vivo) return 'la pestaña "Pushes en vivo" no vuelve';
        if (!r.consentIntacto) return 'pulsar las pestañas de Debug deja Consent sin su pestaña Estado';
        return r.azules ? r.azules + ' botones de la cabecera en azul sin usarlos' : null;
    }],
    ['Avisos de instalación no soportada, emails en GA4 y píxeles con la publicidad denegada', async () => {
        // 1. Instalación que Google dejará de admitir (answer/17231523)
        const ns = await ev(`(() => {
            const gtm = 'https://www.googletagmanager.com/gtm.js?id=';
            const a = googleTagNoSoportado({ scripts: [gtm + 'G-NOSOP1'], dataLayerConfigs: [] });
            const b = googleTagNoSoportado({ scripts: [gtm + 'GTM-ABC1'], dataLayerConfigs: ['G-CFG1', 'AW-123'] });
            const c = googleTagNoSoportado({ scripts: [gtm + 'GTM-ABC1', 'https://www.googletagmanager.com/gtag/js?id=G-CFG1'], dataLayerConfigs: ['G-CFG1'] });
            const d = googleTagNoSoportado({ scripts: [gtm + 'GTM-ABC1', 'https://tienda.es/metrics/?id=G-CFG1'], dataLayerConfigs: ['G-CFG1'] });
            // El gtag.js que carga GTM por su cuenta (cx=c) no cuenta como snippet de la web
            const e = googleTagNoSoportado({ scripts: [gtm + 'GTM-ABC1', 'https://www.googletagmanager.com/gtag/js?id=G-CFG1&cx=c&gtm=4e'], dataLayerConfigs: ['G-CFG1'] });
            return [a.gtmConId.join(), b.configSueltos.join(), c.configSueltos.length + c.gtmConId.length, d.configSueltos.length, e.configSueltos.join()].join(' | ');
        })()`);
        if (ns !== 'G-NOSOP1 | G-CFG1,AW-123 | 0 | 0 | G-CFG1') return 'no soportado: ' + ns;
        // 2. Emails en los hits de GA4, ocultos al enseñarlos; un @ suelto no cuenta
        const em = await ev(`(() => ga4EmailsEnHits([
            'https://region1.google-analytics.com/g/collect?v=2&tid=G-A1&en=page_view&dl=' + encodeURIComponent('https://tienda.es/gracias?email=ana.perez%40gmail.com'),
            'https://region1.google-analytics.com/g/collect?v=2&tid=G-A1&en=login&ep.user_email=luis%40empresa.es',
            'https://region1.google-analytics.com/g/collect?v=2&tid=G-A1&en=page_view&dl=https%3A%2F%2Ftienda.es%2F%40marca&dt=Hola',
        ]).map(m => m.param + ':' + m.ejemplo).join(' | '))()`);
        if (em !== 'dl:a***@gmail.com | ep.user_email:l***@empresa.es') return 'emails: ' + em;
        // La web de prueba (gtag.js con su config) no da avisos falsos
        await navegar(WEB);
        await ev("navigateTo('tags'); runTagScan().then(() => 1)"); await espera(1500);
        const tags = await ev("document.getElementById('tagsResults').textContent");
        if (/dejará de admitir|Email en los hits/.test(tags)) return 'avisos falsos en Tag Scanner';
        // 3. Un píxel de Meta que sale en la página se cuenta y avisa solo con ad_storage denegado
        await ev("new Image().src = 'https://www.facebook.com/tr?id=123&ev=PageView&noscript=1'; 1", web);
        await espera(800);
        const fuente = await ev('scanConsentMode.toString()');
        const px = await ev(`(${fuente})().otherPixels`, web);
        if (!px || !(px.Meta >= 1)) return 'píxel de Meta no contado: ' + JSON.stringify(px);
        await ev("navigateTo('consent'); runConsentScan().then(() => 1)"); await espera(1500);
        const r = await ev(`(() => {
            const d = JSON.parse(JSON.stringify(lastConsentData));
            d.otherPixels = ${JSON.stringify(px)};
            const tiene = (x) => auditConsent(x).some(f => f.ruleId === 'non-google-pixels-denied');
            const den = JSON.parse(JSON.stringify(d)); den.effective = { ad_storage: 2 };
            const ok = JSON.parse(JSON.stringify(d)); ok.effective = { ad_storage: 1 };
            const sin = JSON.parse(JSON.stringify(den)); sin.otherPixels = {};
            return [tiene(den), tiene(ok), tiene(sin)].join();
        })()`);
        if (r !== 'true,false,false') return 'regla de píxeles (denegado, permitido, sin píxeles): ' + r;
        // 4. La página de prueba tests/web/avisos.html dispara los tres de verdad
        await navegar(WEB + 'avisos.html');
        await ev("navigateTo('tags'); runTagScan().then(() => 1)"); await espera(1500);
        const txt = await ev("document.getElementById('tagsResults').textContent");
        const dbgScripts = await ev("[...document.scripts].map(s => s.src).filter(Boolean).concat(performance.getEntriesByType('resource').filter(e => /id=/.test(e.name)).map(e => e.initiatorType + ' ' + e.name.slice(0, 110)))", web);
        await ev("(() => { const a = document.querySelectorAll('#tagsResults .tags-aviso')[1]; if (a) a.open = true; return 1; })()");
        await foto('avisos-tags');
        await ev("navigateTo('consent'); runConsentScan().then(() => 1)"); await espera(1500);
        const reglas = await ev("auditConsent(lastConsentData).map(f => f.ruleId).join()");
        // En Consent cada regla es una línea con su dato y el porqué plegado
        const pix = await ev(`(() => {
            const d = document.querySelector('#consentAuditBody .cm-aviso[data-regla="non-google-pixels-denied"]');
            if (!d) return null;
            document.getElementById('consentAuditDetails').open = true;
            d.open = true; d.scrollIntoView();
            return { dato: d.querySelector('.cm-aviso-txt span')?.textContent, cerrado: getComputedStyle(d.querySelector('.cm-aviso-cuerpo')).display,
                fallo: document.querySelector('#consentFallos li')?.textContent };
        })()`);
        await ev("document.body.style.maxHeight = 'none'; 1");
        await foto('avisos-consent');
        await ev("document.body.style.maxHeight = ''; 1");
        await navegar(WEB);
        if ((txt.match(/dejará de admitir/g) || []).length !== 2) return 'avisos.html: faltan avisos de instalación no soportada. Scripts: ' + JSON.stringify(dbgScripts);
        if (!/Email en los hits de GA4/.test(txt) || !/a\*\*\*@gmail\.com/.test(txt)) return 'avisos.html: falta el aviso del email';
        if (!/non-google-pixels-denied/.test(reglas)) return 'avisos.html: falta el aviso del píxel de Meta (' + reglas + ')';
        if (!pix || !/^Meta \(\d+\)/.test(pix.dato || '')) return 'Consent: el aviso del píxel no enseña su dato: ' + JSON.stringify(pix);
        return /Píxeles que no son de Google/.test(pix.fallo || '') ? null : 'Consent: el veredicto no usa el título corto: ' + pix.fallo;
    }],
    ['Consentimiento que la CMP acepta sola, sin que nadie toque la página', async () => {
        // 1. El escaneo ve qué cookies de medición nacen en esta carga y si hubo gesto
        await navegar(WEB);
        const ahora = Math.floor(Date.now() / 1000);
        await ev(`document.cookie = '_ga=GA1.1.123.${ahora}; path=/'; document.cookie = '_gcl_au=1.1.456.1600000000; path=/'; 1`, web);
        // El píxel de medición de Quantcast no es una CMP
        await ev("window.quantserve = function () {}; window.CookieScript = { instance: {} }; 1", web);
        // El escaneo de verdad (executeScript desde el popup) no cuenta como gesto
        await ev("navigateTo('consent'); runConsentScan().then(() => 1)"); await espera(1500);
        const real = await ev('({ v: lastConsentData.visita, cmp: lastConsentData.cmp })');
        if (!real.v || real.v.interactuo !== false || real.v.nuevas.join() !== '_ga') return 'escaneo del popup: ' + JSON.stringify(real);
        if (real.cmp !== 'Cookie Script') return 'CMP detectada: ' + real.cmp;
        const fuente = await ev('scanConsentMode.toString()');
        const antes = await ev(`(${fuente})().visita`, web);
        await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: 5, y: 5, button: 'left', clickCount: 1 }, web);
        await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 5, y: 5, button: 'left', clickCount: 1 }, web);
        const despues = await ev(`(${fuente})().visita`, web);
        await ev("document.cookie = '_ga=; max-age=0; path=/'; document.cookie = '_gcl_au=; max-age=0; path=/'; 1", web);
        await navegar(WEB);
        if (!antes || antes.interactuo !== false || antes.nuevas.join() !== '_ga') return 'sin tocar la página: ' + JSON.stringify(antes);
        if (!despues || despues.interactuo !== true) return 'tras un clic no cuenta como interacción: ' + JSON.stringify(despues);
        // 2. La regla salta solo con update permitido, sin gesto y con cookies nuevas
        await ev("navigateTo('consent'); runConsentScan().then(() => 1)"); await espera(1500);
        const r = await ev(`(() => {
            const base = JSON.parse(JSON.stringify(lastConsentData));
            base.signals = Object.assign({}, base.signals, { ad_storage: { default: 'denied', update: 'granted', current: 'granted' } });
            base.visita = { interactuo: false, nuevas: ['_ga', '_fbp'] };
            base.otherPixels = { Meta: 2 };
            const tiene = (cambio) => { const d = JSON.parse(JSON.stringify(base)); cambio(d); return auditConsent(d).some(f => f.ruleId === 'consent-without-interaction'); };
            const f = auditConsent(base).find(f => f.ruleId === 'consent-without-interaction');
            return { msg: f && f.message, res: f && f.resumen, sev: f && f.severity,
                otras: [tiene(d => d.visita.interactuo = true), tiene(d => d.visita.nuevas = []),
                    tiene(d => d.signals.ad_storage = { default: 'granted', update: null, current: 'granted' }),
                    tiene(d => d.signals.ad_storage = { default: 'denied', update: 'denied', current: 'denied' })].join() };
        })()`);
        if (!r.msg || r.sev !== 'error') return 'no salta con update permitido sin gesto: ' + JSON.stringify(r);
        if (!/ad_storage/.test(r.msg) || !/Meta/.test(r.msg) || r.res !== '_ga, _fbp') return 'mensaje o dato incompletos: ' + JSON.stringify(r);
        return r.otras === 'false,false,false,false' ? null : 'salta donde no debe (clic, sin cookies nuevas, solo default, update denegado): ' + r.otras;
    }],
    ['Consent avisa de cookies de medición creadas con el consentimiento denegado', async () => {
        // 1. La página de prueba crea _ga con la analítica denegada (y un _gcl_au de otra visita)
        await navegar(WEB + 'cookies-denegadas.html');
        await ev("navigateTo('consent'); runConsentScan().then(() => 1)"); await espera(1500);
        const real = await ev(`(() => { const f = auditConsent(lastConsentData).find(f => f.ruleId === 'cookies-born-denied');
            return { nuevas: lastConsentData.visita.nuevas.join(), msg: f && f.message, res: f && f.resumen, sev: f && f.severity }; })()`);
        const aviso = await ev(`(() => {
            const d = document.querySelector('#consentAuditBody .cm-aviso[data-regla="cookies-born-denied"]');
            if (!d) return null;
            document.getElementById('consentAuditDetails').open = true;
            d.open = true; d.scrollIntoView();
            return d.querySelector('.cm-aviso-txt span')?.textContent;
        })()`);
        await ev("document.body.style.maxHeight = 'none'; 1");
        await foto('cookies-denegadas');
        await ev("document.body.style.maxHeight = ''; 1");
        await ev("document.cookie = '_ga=; max-age=0; path=/'; document.cookie = '_gcl_au=; max-age=0; path=/'; 1", web);
        await navegar(WEB);
        if (!real.msg || real.sev !== 'error') return 'no salta con _ga creada y la analítica denegada: ' + JSON.stringify(real);
        if (real.res !== '_ga' || !/analytics_storage/.test(real.msg)) return 'dato o mensaje: ' + JSON.stringify(real);
        if (aviso !== '_ga') return 'el aviso no enseña su dato: ' + aviso;
        // 2. No salta si se permitió en algún momento, si la etiqueta la tiene permitida
        //    (región) o si la cookie es de otra visita; con _fbp habla del píxel de Meta
        const r = await ev(`(() => {
            const base = JSON.parse(JSON.stringify(lastConsentData));
            const s = (def, upd) => ({ default: def, update: upd, current: upd || def });
            base.signals = Object.assign({}, base.signals, { analytics_storage: s('denied', null), ad_storage: s('denied', null) });
            base.consentHistory = [{ action: 'default', config: { analytics_storage: 'denied', ad_storage: 'denied' }, index: 0 }];
            base.effective = null;
            base.visita = { interactuo: false, nuevas: ['_ga'] };
            const reg = (d) => auditConsent(d).find(f => f.ruleId === 'cookies-born-denied');
            const con = (cambio) => { const d = JSON.parse(JSON.stringify(base)); cambio(d); return !!reg(d); };
            const fbp = reg(Object.assign(JSON.parse(JSON.stringify(base)), { visita: { interactuo: false, nuevas: ['_fbp'] } }));
            return { base: !!reg(base), fbp: fbp && fbp.message,
                otras: [con(d => d.signals.analytics_storage = s('denied', 'granted')),
                    con(d => d.consentHistory.push({ action: 'update', config: { analytics_storage: 'granted' } }, { action: 'update', config: { analytics_storage: 'denied' } })),
                    con(d => d.effective = { analytics_storage: 1 }),
                    con(d => d.visita.nuevas = []),
                    con(d => { d.visita.nuevas = ['_gcl_au']; d.signals.ad_storage = s('denied', 'granted'); })].join() };
        })()`);
        if (!r.base) return 'no salta con los datos de base';
        if (!/Meta/.test(r.fbp || '')) return 'con _fbp no habla del píxel de Meta: ' + r.fbp;
        return r.otras === 'false,false,false,false,false' ? null : 'salta donde no debe (update permitido, permitido y luego rechazado, permitido por región, sin cookies nuevas, _gcl_au con publicidad permitida): ' + r.otras;
    }],
    ['Buscador de eventos en Tag Assistant y en Debug, con varios nombres separados por comas', async () => {
        // 1. El buscador sobre una copia de la lista de Tag Assistant
        await navegar(WEB + 'tag-assistant.html');
        await ev(fs.readFileSync(path.join(RAIZ, 'content', 'tag-assistant-filtro.js'), 'utf8') + '; 1', web);
        // En una pestaña de fondo Chrome espacia los temporizadores hasta 1 s
        await espera(1500);
        // Una segunda copia de la extensión (otro mundo aislado) no pone otra caja
        await ev('delete window.__AC_TA_FILTRO; ' + fs.readFileSync(path.join(RAIZ, 'content', 'tag-assistant-filtro.js'), 'utf8') + '; 1', web);
        await espera(1500);
        const cajas = await ev("document.querySelectorAll('.ac-ta-caja').length", web);
        if (cajas !== 2) return 'con dos copias de la extensión salen ' + cajas + ' cajas en vez de 2 (eventos y etiquetas)';
        const ta = await ev(`(async () => {
            const vis = () => [...document.querySelectorAll('.message-list__row--indented:not(.ac-ta-oculto)')].map(f => f.textContent.replace(/\\s+/g, ' ').trim()).join('|');
            const inp = document.querySelector('.message-list__scrollpane > .ac-ta-caja input');
            if (!inp) return { error: 'no pone la caja dentro de la lista' };
            const r = { todos: vis() };
            inp.value = 'PAGE_VIEW, scroll'; inp.dispatchEvent(new Event('input'));
            r.filtrado = vis(); r.cuenta = document.querySelector('.ac-ta-cuenta').textContent;
            inp.value = 'add_to'; inp.dispatchEvent(new Event('input'));
            r.grupoOculto = document.querySelectorAll('.message-list__group')[1].classList.contains('ac-ta-oculto');
            // Tag Assistant añade mensajes nuevos: el filtro les llega solo
            const g = document.querySelector('.message-list__group');
            const fila = g.children[1].cloneNode(true);
            fila.querySelector('[title]').setAttribute('title', 'purchase'); fila.querySelector('[title]').textContent = 'purchase';
            g.insertBefore(fila, g.children[1]);
            await new Promise(x => setTimeout(x, 1500));
            r.nuevoOculto = fila.classList.contains('ac-ta-oculto');
            // y si repinta la lista entera, la caja vuelve con su búsqueda
            const panel = document.querySelector('.message-list__scrollpane');
            panel.replaceWith(panel.cloneNode(true));
            await new Promise(x => setTimeout(x, 1500));
            const caja = document.querySelector('.message-list__scrollpane > .ac-ta-caja input');
            r.vuelve = caja ? caja.value : null;
            return r;
        })()`, web);
        await navegar(WEB);
        if (ta.error) return ta.error;
        if (ta.todos.split('|').length !== 6) return 'sin búsqueda no enseña todo: ' + ta.todos;
        if (ta.filtrado !== '3 page_view|6 scroll' || ta.cuenta !== '2 de 6') return 'búsqueda con comas: ' + ta.filtrado + ' (' + ta.cuenta + ')';
        if (!ta.grupoOculto) return 'no esconde la página sin coincidencias';
        if (!ta.nuevoOculto) return 'un mensaje nuevo que no coincide se queda a la vista';
        if (ta.vuelve !== 'add_to') return 'tras repintar la lista, la caja no vuelve: ' + ta.vuelve;
        // 2. background.js lo registra solo en tagassistant.google.com y lo quita al desactivarlo
        const reg = await ev(`(async () => {
            const leer = async () => (await chrome.scripting.getRegisteredContentScripts({ ids: ['tag-assistant-filtro', 'gtm-variables'] })).map(s => s.matches.join() + (s.world === 'MAIN' ? ' MAIN' : '')).sort();
            await chrome.storage.local.set({ taFiltro: true }); await new Promise(x => setTimeout(x, 500));
            const a = await leer();
            await chrome.storage.local.set({ taFiltro: false }); await new Promise(x => setTimeout(x, 500));
            const b = await leer();
            await chrome.storage.local.remove('taFiltro'); await new Promise(x => setTimeout(x, 500));
            return [a.join(), b.length, (await leer()).join()].join(' | ');
        })()`);
        const ambos = 'https://tagassistant.google.com/*,https://tagmanager.google.com/* MAIN';
        const esperado = ambos + ' | 0 | ' + ambos;
        if (reg !== esperado) return 'registro del script: ' + reg;
        // 3. Debug acepta los mismos términos separados por comas
        const dbg = await ev(`(() => {
            const datos = (ev) => ({ event: ev });
            dlvSt = { active: false, paginas: [{ id: 'p', url: '${WEB}', ts: Date.now(), pushes: ['page_view', 'purchase', 'scroll'].map((e, i) => ({ n: i + 1, ts: Date.now(), datos: datos(e) })) }] };
            dlvFiltro.value = 'purchase, page_view'; dlvPintar();
            const r = [...dlvLista.querySelectorAll('.dlv-push .dlv-ev')].map(e => e.textContent).sort().join();
            dlvFiltro.value = ''; dlvSt = null; dlvPintar();
            return r;
        })()`);
        return dbg === 'page_view,purchase' ? null : 'Debug con comas: ' + dbg;
    }],
    ['GTM: lápiz para editar cada {{variable}} desde el campo donde se usa', async () => {
        // Copia de la pantalla de una etiqueta y de la API de variables de GTM (tests/web/api/...)
        await navegar(WEB + 'gtm.html#/container/accounts/1/containers/2/workspaces/3/tags/8');
        await ev(fs.readFileSync(path.join(RAIZ, 'content', 'gtm-variables.js'), 'utf8') + '; 1', web);
        await espera(2000);
        // Con el servicio de GTM a mano, la variable se abre como panel nativo, sin iframe
        const nativo = await ev(`(() => {
            const llamadas = [];
            window.angular = { element: () => ({ injector: () => ({ has: () => true, get: (n) => n === 'variableEditorDialogService' ? { show: (o) => llamadas.push(o) } : { $applyAsync() {} } }) }) };
            document.querySelector('#editando .ac-gtm-vars button').click();
            delete window.angular;
            return JSON.stringify({ n: llamadas.length, key: llamadas[0] && llamadas[0].variableKey, crear: llamadas[0] && llamadas[0].inCreateMode, iframe: !!document.querySelector('.ac-gtm-encima') });
        })()`, web);
        if (nativo !== JSON.stringify({ n: 1, key: { accountId: '1', containerId: '2', macroId: 7, containerDraftId: 3 }, crear: false, iframe: false })) return 'panel nativo de GTM: ' + nativo;
        // Si al guardar la variable cambia de nombre, la etiqueta abierta lo recoge
        const renombre = await ev(`(async () => {
            const espera = (ms) => new Promise(x => setTimeout(x, ms));
            const fetchReal = window.fetch;
            window.fetch = (u, o) => /variables$/.test(String(u))
                ? Promise.resolve(new Response(")]}',\\n" + JSON.stringify({ default: { variable: [{ key: { macroId: 7 }, data: { name: window.__ren ? 'GA4 ID nuevo' : 'GA4 ID' } }, { key: { macroId: 12 }, data: { name: 'DLV - value' } }] } })))
                : fetchReal(u, o);
            window.angular = { element: (el) => ({
                injector: () => ({ has: () => true, get: (n) => n === 'variableEditorDialogService' ? { show: () => { window.__ren = true; return Promise.resolve({}); } } : { $applyAsync() {} } }),
                controller: () => { const inp = el.querySelector ? el.querySelector('input') : el; return { $viewValue: inp.value, $setViewValue(v) { inp.value = v; }, $render() {} }; },
            }) };
            const r = {};
            // a) editando: se cambia en el campo
            document.querySelector('#editando .ac-gtm-vars button').click();
            await espera(1500);
            r.campo = document.querySelector('#editando input').value;
            // b) solo viendo: se vuelve a abrir la etiqueta (la ruta va a la lista y vuelve)
            const ed = document.querySelector('#editando');
            ed.querySelector('input').value = '{{GA4 ID}}';
            ed.querySelector('ctui-text-input').style.display = 'none';
            ed.querySelector('.show-read-only').style.display = '';
            // otra vez con el nombre antiguo en GTM; la caché se renueva al no encontrarlo
            window.__ren = false;
            await espera(3500);
            ed.querySelector('input').dispatchEvent(new Event('input', { bubbles: true }));
            await espera(1500);
            const rutas = []; const oir = () => rutas.push(location.hash.split('/').pop()); window.addEventListener('hashchange', oir);
            document.querySelector('#editando .ac-gtm-vars button').click();
            await espera(2500);
            window.removeEventListener('hashchange', oir);
            r.rutas = rutas.join(',');
            r.campoVista = ed.querySelector('input').value;
            ed.querySelector('ctui-text-input').style.display = '';
            ed.querySelector('.show-read-only').style.display = 'none';
            window.fetch = fetchReal; delete window.angular;
            return JSON.stringify(r);
        })()`, web);
        if (renombre !== JSON.stringify({ campo: '{{GA4 ID nuevo}}', rutas: 'tags,8', campoVista: '{{GA4 ID}}' })) return 'variable renombrada (editando / viendo): ' + renombre;
        await navegar(WEB + 'gtm.html#/container/accounts/1/containers/2/workspaces/3/tags/8');
        await ev(fs.readFileSync(path.join(RAIZ, 'content', 'gtm-variables.js'), 'utf8') + '; 1', web);
        await espera(2000);
        // Sin él, el respaldo con iframe
        const r = await ev(`(async () => {
            const capa = (id) => { const c = document.querySelector('#' + id + ' > .ac-gtm-vars'); return c ? [...c.children].map(x => x.textContent.trim()).join('|') : ''; };
            const r = { editando: capa('editando'), vista: capa('vista'), sin: capa('sinvars') };
            // Abre la variable encima, en un iframe de la propia GTM, sin salir de la etiqueta
            document.querySelector('#editando .ac-gtm-vars button').click();
            const marco = document.querySelector('.ac-gtm-encima iframe');
            r.abierto = marco ? marco.src.replace(location.origin, '') : '';
            r.sigue = location.hash;
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            r.cerrado = !document.querySelector('.ac-gtm-encima');
            // Al cambiar el campo, el enlace cambia con él
            const inp = document.querySelector('#editando input');
            inp.value = '{{DLV - value}}'; inp.dispatchEvent(new Event('input', { bubbles: true }));
            await new Promise(x => setTimeout(x, 2000));
            r.tecleado = capa('editando');
            inp.value = 'G-SIN'; inp.dispatchEvent(new Event('input', { bubbles: true }));
            await new Promise(x => setTimeout(x, 2000));
            r.borrado = capa('editando');
            return r;
        })()`, web);
        await navegar(WEB);
        if (r.editando !== 'Editar GA4 ID') return 'campo en edición: "' + r.editando + '"';
        if (r.vista !== 'Editar DLV - value|{{No existe}} no existe en este espacio de trabajo') return 'campo en vista (integrada sin lápiz, la que falta avisada): "' + r.vista + '"';
        if (r.sin !== '') return 'un campo sin variables lleva enlace: ' + r.sin;
        if (r.abierto !== '/#/container/accounts/1/containers/2/workspaces/3/variables/7') return 'abre: ' + r.abierto;
        if (r.sigue !== '#/container/accounts/1/containers/2/workspaces/3/tags/8') return 'sale de la etiqueta: ' + r.sigue;
        if (!r.cerrado) return 'Esc no cierra la variable abierta encima';
        if (r.tecleado !== 'Editar DLV - value') return 'tras teclear: "' + r.tecleado + '"';
        return r.borrado === '' ? null : 'tras quitar la variable sigue el enlace: ' + r.borrado;
    }],
    ['Buscador de etiquetas en Tag Assistant: dice si una etiqueta se activó o no', async () => {
        await navegar(WEB + 'tag-assistant.html');
        await ev(fs.readFileSync(path.join(RAIZ, 'content', 'tag-assistant-filtro.js'), 'utf8') + '; 1', web);
        await espera(1500);
        const r = await ev(`(async () => {
            const espera = (ms) => new Promise(x => setTimeout(x, ms));
            const inp = document.querySelector('tags-tab > .ac-ta-caja--etiquetas input');
            if (!inp) return { error: 'no pone la caja encima de las etiquetas' };
            const vis = (sel) => [...document.querySelectorAll(sel + ' .tags-tab__tag:not(.ac-ta-oculto) .gtm-debug-card__title')].map(e => e.textContent.trim()).join('|');
            const buscar = async (v) => { inp.value = v; inp.dispatchEvent(new Event('input')); await espera(1500); };
            const r = {};
            // purchase no está activada: las no activadas, plegadas, se despliegan solas
            await buscar('purchase');
            r.activadas = vis('.tags-tab__fired-tags'); r.no = vis('.tags-tab__blocked-tags');
            r.nota = (document.querySelector('.tags-tab__fired-tags .ac-ta-nada') || {}).textContent || '';
            r.cuenta = document.querySelector('.ac-ta-caja--etiquetas .ac-ta-cuenta').textContent;
            // por tipo de etiqueta y con comas
            await buscar('google ads, meta');
            r.tipo = vis('tags-tab');
            r.notaFuera = !document.querySelector('.tags-tab__fired-tags .ac-ta-nada');
            // Tag Assistant repinta la pestaña al cambiar de evento: la búsqueda sigue
            const tab = document.querySelector('tags-tab');
            const copia = tab.cloneNode(true); copia.querySelector('.ac-ta-caja').remove();
            tab.replaceWith(copia);
            await espera(1500);
            const nueva = document.querySelector('tags-tab > .ac-ta-caja--etiquetas input');
            r.sigue = nueva ? nueva.value + ' ' + vis('tags-tab') : null;
            return r;
        })()`, web);
        await navegar(WEB);
        if (r.error) return r.error;
        if (r.activadas !== '' || r.no !== 'GA4 - purchase') return 'purchase (activadas / no activadas): "' + r.activadas + '" / "' + r.no + '"';
        if (!/Ninguna coincide/.test(r.nota) || r.cuenta !== '1 de 4') return 'nota o cuenta: ' + r.nota + ' (' + r.cuenta + ')';
        if (r.tipo !== 'Meta - PageView|Google Ads - Compra' || !r.notaFuera) return 'por tipo y con comas: ' + r.tipo;
        return r.sigue === 'google ads, meta Meta - PageView|Google Ads - Compra' ? null : 'tras repintar: ' + r.sigue;
    }],
    ['Tag Scanner no saca IDs de textos como IMG-12345 o DRAW-99999', async () => {
        await ev("navigateTo('tags'); 1");
        const leer = () => ev("[...document.querySelectorAll('#tagsResults .tags-id')].map(e => e.textContent)");
        let ids = [];
        // Con varias pruebas a la vez el primer escaneo tarda más: se espera al resultado
        for (let i = 0; i < 20 && !ids.includes('G-QATEST1234'); i++) { await espera(500); ids = await leer(); if (i === 8) await ev("runTagScan().then(() => 1)"); }
        await foto('tags');
        if (!ids.includes('G-QATEST1234')) return 'no detecta G-QATEST1234';
        const malos = ids.filter((i) => ['G-12345', 'AW-99999'].includes(i));
        return malos.length ? 'falsos positivos: ' + malos.join(', ') : null;
    }],
    ['Bloquear desde Tags tras varios escaneos no duplica reglas', async () => {
        const antes = errores.length;
        await ev('(async () => { for (let i = 0; i < 3; i++) await runTagScan(); })()');
        const r = await ev(`(async () => { const cb = document.querySelector('#tagsResults input[data-block-pattern]');
            cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true }));
            await new Promise(r => setTimeout(r, 1500));
            return (await chrome.declarativeNetRequest.getDynamicRules()).length; })()`);
        const nuevos = errores.slice(antes).filter((e) => /unique ID/.test(e));
        await ev("(async () => { labBlocks = []; await chrome.storage.local.remove('labConfig'); await labApplyBlockRules(); })()");
        return nuevos.length ? nuevos[0] : r !== 1 ? r + ' reglas en vez de 1' : null;
    }],
    ['Time Travel cambia la fecha y new Date() sigue siendo instanceof Date', async () => {
        await ev('chrome.storage.local.set({ timeTravelEnabled: true, timeTravelTarget: Date.UTC(2025, 0, 1, 12) })');
        await cdp('Page.reload', {}, web); await espera(2500);
        const d = await ev('({ anyo: new Date().getFullYear(), esDate: new Date() instanceof Date, texto: typeof Date() })', web);
        await ev("navigateTo('timetravel'); 1"); await espera(600); await foto('timetravel');
        await ev('chrome.storage.local.set({ timeTravelEnabled: false, timeTravelTarget: null })');
        await cdp('Page.reload', {}, web); await espera(1500);
        if (d.anyo !== 2025) return 'año ' + d.anyo;
        if (!d.esDate) return 'instanceof Date = false';
        return d.texto !== 'string' ? 'Date() sin new no devuelve texto' : null;
    }],
    ['El Lab solo actúa en el dominio donde se guarda', async () => {
        await ev("navigateTo('lab'); 1"); await espera(800);
        const r = await ev(`(async () => { labGtmEnabled.checked = true; labGtmId.value = 'GTM-QA12345';
            labAddBlock('googletagmanager.com/gtag'); await labSaveAndReload();
            await new Promise(r => setTimeout(r, 2500));
            const t = async (initiator) => (await chrome.declarativeNetRequest.testMatchOutcome({ url: 'https://www.googletagmanager.com/gtag/js?id=G-X', type: 'script', initiator, tabId: -1 })).matchedRules.length;
            return { dominio: (await chrome.storage.local.get('labConfig')).labConfig.domain, aqui: await t('${WEB.slice(0, -1)}'), fuera: await t('${OTRA_WEB.slice(0, -1)}') }; })()`);
        await foto('lab');
        const gtmAqui = await ev(`!!document.querySelector('script[src*="GTM-QA12345"]')`, web);
        await navegar(OTRA_WEB);
        const gtmFuera = await ev(`!!document.querySelector('script[src*="GTM-QA12345"]')`, web);
        await navegar(WEB);
        await ev('(async () => { await labClearAll(); })()');
        if (r.dominio !== 'localhost') return 'dominio guardado: ' + r.dominio;
        if (r.aqui !== 1 || r.fuera !== 0) return `bloqueo aquí=${r.aqui} fuera=${r.fuera}`;
        if (!gtmAqui) return 'no inyecta el GTM en su dominio';
        return gtmFuera ? 'inyecta el GTM en otra web' : null;
    }],
    ['Recorrido de compra: del anuncio a la compra pasando por la pasarela', async () => {
        await grabarEn(WEB + 'tienda.html');
        await navegar(WEB + 'tienda.html?gclid=QAgclid1&fbclid=QAfbclid1');
        await navegar(WEB + 'tienda.html?paso=carrito');
        await navegar(OTRA_WEB + 'pasarela.html');
        await cdp('Page.navigate', { url: WEB + 'tienda.html?paso=gracias', referrer: OTRA_WEB + 'pasarela.html' }, web);
        await espera(3000);
        const r = await informe();
        await ev("navigateTo('crossdomain'); 1"); await espera(800); await foto('recorrido');
        if (!r) return 'sin informe';
        return comparar(filas(r), {
            'aterrizaje.ga4': 'ok ga-cid', 'aterrizaje.ads': 'ok ads-guardado', 'aterrizaje.meta': 'ok meta-guardado',
            'navegacion.sesion': 'ok ses-estable', 'navegacion.salto': 'info salto-sin-ga', 'navegacion.vuelta': 'warn vuelta-referencia',
            'compra.ga4': 'ok ga-compra', 'compra.ads': 'mej ads-conv [ads-conv-sin-em]', 'compra.meta': 'warn meta-compra [meta-compra-sin-eid]',
        }) || (r.veredicto.code !== 'v-revisa' ? 'veredicto ' + r.veredicto.code : null);
    }],
    ['Recorrido de compra: sesión reiniciada y salto a otro dominio con GA4 sin _gl', async () => {
        await ev(`(async () => { const id = (await chrome.tabs.query({}))[0].id;
            return new Promise(r => chrome.runtime.sendMessage({ type: 'audit-reset', tabId: id }, r)); })()`);
        await grabarEn(WEB + 'tienda.html');
        await navegar(WEB + 'tienda.html?paso=carrito');
        await navegar(WEB + 'tienda.html?sid=1700000001');
        await navegar(WEB + 'tienda.html?gclid=QAgclid2&sid=1700000002');
        await navegar(OTRA_WEB + 'tienda.html');
        const r = await informe();
        await ev(`(async () => { const id = (await chrome.tabs.query({}))[0].id;
            return new Promise(r => chrome.runtime.sendMessage({ type: 'audit-reset', tabId: id }, r)); })()`);
        if (!r) return 'sin informe';
        return comparar(filas(r), {
            'navegacion.sesion': 'err ses-reinicio [ses-anuncio]', 'navegacion.salto': 'err salto-sin-gl',
        }) || (r.veredicto.code !== 'v-fallo' ? 'veredicto ' + r.veredicto.code : null);
    }],
    ['Recorrido de compra: avisa del transaction_id de relleno en GA4 y Google Ads', async () => {
        const reset = `(async () => { const id = (await chrome.tabs.query({}))[0].id;
            return new Promise(r => chrome.runtime.sendMessage({ type: 'audit-reset', tabId: id }, r)); })()`;
        await ev(reset);
        await grabarEn(WEB + 'tienda.html');
        await navegar(WEB + 'tienda.html?gclid=QAgclid3');
        await navegar(WEB + 'tienda.html?paso=gracias&txid=' + encodeURIComponent('{{DLV - transaction_id}}'));
        await espera(3000);
        const r = await informe();
        await ev(reset);
        if (!r) return 'sin informe';
        return comparar(filas(r), {
            'compra.ga4': 'err ga-compra [ga-compra-txid-relleno]', 'compra.ads': 'err ads-conv [ads-conv-oid-relleno',
        });
    }],
    ['Recorrido de compra: con dos clics de anuncio compara la cookie con el último', async () => {
        const reset = `(async () => { const id = (await chrome.tabs.query({}))[0].id;
            return new Promise(r => chrome.runtime.sendMessage({ type: 'audit-reset', tabId: id }, r)); })()`;
        await ev(reset);
        await grabarEn(WEB + 'tienda.html');
        await navegar(WEB + 'tienda.html?gclid=QAgclidA&fbclid=QAfbclidA');
        await navegar(WEB + 'tienda.html?gclid=QAgclidB&fbclid=QAfbclidB');
        await espera(2000);
        const r = await informe();
        await ev(reset);
        if (!r) return 'sin informe';
        return comparar(filas(r), { 'aterrizaje.ads': 'ok ads-guardado', 'aterrizaje.meta': 'ok meta-guardado' });
    }],
    ['Inicio enlaza a "Proponer una mejora" con plantillas de issue en el repo', async () => {
        const url = 'https://github.com/antonioluisperez/analytics-copilot/issues/new/choose';
        const enlaces = ['popup.html', 'panel.html'].map((f) => {
            const a = fs.readFileSync(path.join(RAIZ, 'ui', f), 'utf8').match(/<a id="feedbackLink"[^>]*>/);
            return a && a[0].includes(`href="${url}"`) && a[0].includes('target="_blank"');
        });
        if (!enlaces[0] || !enlaces[1]) return 'falta el enlace en ' + ['popup.html', 'panel.html'].filter((f, i) => !enlaces[i]).join(' y ');
        const visible = await ev("navigateHome(); (() => { const a = document.getElementById('feedbackLink'); return !!a && a.offsetWidth > 0 && a.textContent.trim(); })()");
        if (!visible) return 'el enlace no se ve en Inicio';
        const faltan = ['idea.yml', 'fallo.yml'].filter((f) => !fs.existsSync(path.join(RAIZ, '.github', 'ISSUE_TEMPLATE', f)));
        return faltan.length ? 'faltan plantillas: ' + faltan.join(', ') : null;
    }],
    ['Tag Scanner avisa del page_view de GA4 duplicado (y solo de ese ID)', async () => {
        await navegar(WEB + 'pageview-doble.html');
        await ev("navigateTo('tags'); runTagScan()"); await espera(1000); await foto('tags-pageview-doble');
        const avisos = await ev("[...document.querySelectorAll('#tagsResults .tags-warn')].map(e => e.textContent)");
        await navegar(WEB);
        if (!avisos.some((a) => a.includes('G-DUPLI1234') && a.includes('2 veces'))) return 'sin aviso para G-DUPLI1234: ' + JSON.stringify(avisos);
        return avisos.some((a) => a.includes('G-UNICO5678')) ? 'aviso falso para G-UNICO5678' : null;
    }],
    ['Tag Scanner dice si las etiquetas de Google salen por una ruta propia (gateway) o directas a Google', async () => {
        await navegar(WEB + 'gateway.html');
        await ev("navigateTo('tags'); runTagScan()"); await espera(1000);
        await ev("document.querySelector('#tagsResults .tags-route')?.scrollIntoView(); 1");
        await foto('tags-gateway');
        const propia = await ev("document.querySelector('#tagsResults .tags-route')?.textContent || ''");
        const cortado = await ev("[...document.querySelectorAll('#tagsResults .tags-route *')].some(e => e.scrollWidth > e.clientWidth + 1)");
        await navegar(WEB);
        await ev("runTagScan()"); await espera(1000);
        const directa = await ev("document.querySelector('#tagsResults .tags-route')?.textContent || ''");
        if (!/localhost\/metrics\//.test(propia) || !/carga la etiqueta y recibe los hits/.test(propia)) return 'sin ruta propia: ' + JSON.stringify(propia);
        if (!/GTM-QAGATE1/.test(propia) || !/G-QAGATE1234/.test(propia) || !/propia web/.test(propia)) return 'ruta sin IDs o sin tipo: ' + propia;
        if (/Directo a Google/.test(propia)) return 'dice «directo» con gateway';
        if (cortado) return 'texto cortado en la caja de la ruta';
        return /Directo a Google/.test(directa) && !/🛡/.test(directa) ? null : 'la web normal no sale como directa: ' + JSON.stringify(directa);
    }],
    ['El recorrido registra el salto cross-domain aunque Chrome duerma el worker', async () => {
        await navegar(WEB);
        await ev("navigateTo('crossdomain'); caStartAudit(); 1"); await espera(2500);
        await cdp('Target.closeTarget', { targetId: popT }); await espera(1500);
        const workers = (await cdp('Target.getTargets')).result.targetInfos.filter((t) => t.type === 'service_worker' && t.url.includes(extId));
        for (const w of workers) await cdp('Target.closeTarget', { targetId: w.targetId });
        await espera(1500);
        await navegar(OTRA_WEB);
        await abrirPopup();
        const tl = await ev(`(async () => { const id = await ${pestanaAuditada};
            return new Promise(r => chrome.runtime.sendMessage({ type: 'audit-get-timeline', tabId: id, since: 0 }, x => r(x && x.ok ? x.items.map(e => e.type) : [x && x.error]))); })()`);
        await ev("navigateTo('crossdomain'); 1"); await espera(1000); await foto('recorrido-worker');
        return tl.includes('xdomain') ? null : 'timeline: ' + tl.join(', ');
    }],
    ['El color del icono elegido en Ajustes se aplica y se guarda', async () => {
        await ev("document.getElementById('ajustesBtn').click(); document.querySelector('[data-color-icono=terracota]').click(); 1");
        await espera(800);
        await foto('ajustes-color');
        const r = await ev(`(async () => {
            const px = iconoImageData('terracota', 16).data;
            let err = null;
            try { await aplicarIcono('terracota'); } catch (e) { err = e.message; }
            return {
                guardado: (await chrome.storage.local.get('iconColor')).iconColor,
                cabecera: document.querySelector('.header-logo').src.slice(0, 40),
                marcado: document.querySelector('[aria-checked=true][data-color-icono]')?.dataset.colorIcono,
                fondo: [px[(8 * 16 + 2) * 4], px[(8 * 16 + 2) * 4 + 1], px[(8 * 16 + 2) * 4 + 2]].join(','),
                err };
        })()`);
        await ev("document.querySelector('[data-color-icono=negro]').click(); document.getElementById('ajustesBtn').click(); 1");
        await espera(500);
        if (r.err) return 'setIcon falla: ' + r.err;
        if (r.guardado !== 'terracota') return 'no se guarda: ' + r.guardado;
        if (r.marcado !== 'terracota') return 'la muestra no queda marcada';
        if (!r.cabecera.startsWith('data:image/svg+xml')) return 'la cabecera no cambia: ' + r.cabecera;
        if (r.fondo !== '180,85,58') return 'el icono no sale terracota: ' + r.fondo;
        const vuelta = await ev("(async () => (await chrome.storage.local.get('iconColor')).iconColor)()");
        return vuelta === 'negro' ? null : 'no vuelve al oficial: ' + vuelta;
    }],
    ['El icono de la barra dice si el consentimiento está aceptado, rechazado, a medias o sin elegir', async () => {
        // El icono pintado no se puede leer: se mira el texto que lleva la pestaña y, aparte, el dibujo
        const titulo = async (quiero) => {
            let t = '';
            for (let i = 0; i < 24; i++) {
                t = await ev("(async () => { const id = (await chrome.tabs.query({}))[0].id; return chrome.action.getTitle({ tabId: id }); })()");
                if (t.includes(quiero)) return null;
                await espera(250);
            }
            return '"' + t.replace(/\n/g, ' / ') + '" en vez de "' + quiero + '"';
        };
        const pulsar = (id) => ev(`document.getElementById('${id}').click(); 1`, web);
        let mal;
        try {
            await ev("chrome.storage.local.set({ consentIcono: true, lang: 'es' }).then(() => 1)"); await espera(600);
            await navegar(WEB + 'consent-icono.html');
            // Un update al cargar no es una decisión: la CMP dice que nadie ha elegido
            if (mal = await titulo('Consentimiento pendiente')) return 'antes de elegir: ' + mal;
            await ev("navigateTo('consent'); runConsentScan().then(() => 1)"); await espera(600);
            const v = await ev("document.getElementById('consentBadge').textContent");
            if (v !== 'Default correcto, falta elegir') return 'la herramienta Consent no dice lo mismo que el icono: ' + v;
            await pulsar('aceptar');
            if (mal = await titulo('Consentimiento aceptado\nAnalítica permitida\nAnuncios permitidos')) return 'al aceptar: ' + mal;
            await pulsar('parte');
            if (mal = await titulo('Consentimiento parcial\nAnalítica permitida\nAnuncios denegados\nSin conceder ad_storage, ad_user_data, ad_personalization')) return 'al aceptar solo analítica: ' + mal;
            await pulsar('rechazar');
            if (mal = await titulo('Consentimiento rechazado')) return 'al rechazar: ' + mal;
            // Desactivarlo en Ajustes lo quita y volver a activarlo lo pone sin recargar la web
            await ev("document.querySelector('[data-ci=no]').click(); 1"); await espera(800);
            const fuera = await ev("(async () => [(await chrome.scripting.getRegisteredContentScripts({ ids: ['consent-relay', 'consent-estado'] })).length, await chrome.action.getTitle({ tabId: (await chrome.tabs.query({}))[0].id })].join('|'))()");
            if (/Consentimiento/.test(fuera) || !fuera.startsWith('0|')) return 'desactivado sigue saliendo: ' + fuera;
            await ev("chrome.storage.local.set({ consentIcono: true }).then(() => 1)");
            if (mal = await titulo('Consentimiento rechazado')) return 'al volver a activarlo: ' + mal;
            // El usuario acepta y la web no se lo dice a Google: ni verde ni "rechazado"
            await navegar(WEB + 'consent-icono.html?callada'); await pulsar('aceptar');
            if (mal = await titulo('ya ha elegido, pero a Google no le ha llegado el update\nAnalítica denegada')) return 'aceptar sin update: ' + mal;
            // Una web sin Consent Mode deja el icono como siempre
            await navegar(WEB + 'pasarela.html');
            const sin = await ev("(async () => chrome.action.getTitle({ tabId: (await chrome.tabs.query({}))[0].id }))()");
            if (/Consentimiento/.test(sin)) return 'sin Consent Mode enseña: ' + sin;
        } finally {
            await ev("chrome.storage.local.remove('consentIcono').then(() => 1)");
            await navegar(WEB);
        }
        // El dibujo: color del sello en su borde izquierdo y derecho, y hueco alrededor
        const px = await ev(`(() => { const n = 96, r = {};
            for (const e of ['', 'si', 'no', 'espera', 'parcial']) { const d = iconoImageData('negro', n, e).data;
                const en = (x, y) => { const i = (Math.round(y * n / 100) * n + Math.round(x * n / 100)) * 4; return d[i + 3] < 40 ? 'hueco' : [d[i], d[i + 1], d[i + 2]].join(); };
                r[e || 'nada'] = [en(73, 42), en(73 - 14, 73 + 16), en(73 + 14, 73 + 16)].join(' '); }
            return r; })()`);
        const V = '31,168,85', R = '229,72,77', A = '240,160,32';
        const quiero = { nada: null, si: `hueco ${V} ${V}`, no: `hueco ${R} ${R}`, espera: `hueco ${A} ${A}`, parcial: `hueco ${V} ${R}` };
        const m = Object.keys(quiero).filter((k) => quiero[k] ? px[k] !== quiero[k] : /hueco/.test(px[k]));
        return m.length ? 'dibujo del sello: ' + m.map((k) => k + ' = ' + px[k]).join('; ') : null;
    }],
    ['En inglés no queda ningún texto sin traducir', async () => {
        // 1. Estática: toda clave t("...") del código tiene su traducción en en.js
        const sinClave = await ev(`(async () => {
            const falta = [];
            for (const f of ['popup.js', 'shot.js']) {
                const src = await (await fetch(f)).text();
                for (const m of src.matchAll(/\\bt\\(("(?:[^"\\\\]|\\\\.)*")/g)) {
                    const k = JSON.parse(m[1]);
                    if (!Object.prototype.hasOwnProperty.call(I18N_EN, k)) falta.push(k);
                }
            }
            return falta; })()`);
        if (sinClave.length) return 'sin traducción en en.js: ' + sinClave.slice(0, 5).join(' | ');
        // 2. En vivo: popup en inglés, cada herramienta abierta y un recorrido con informe
        await ev("localStorage.setItem('ac-lang', 'en'); 1");
        await cdp('Page.reload', {}, pop); await espera(1500);
        try {
            await ev(`(async () => { const id = (await chrome.tabs.query({}))[0].id;
                return new Promise(r => chrome.runtime.sendMessage({ type: 'audit-reset', tabId: id }, r)); })()`);
            for (const k of ['timetravel', 'cache', 'consent', 'lab', 'html', 'console', 'events', 'datalayer']) {
                await ev(`navigateTo('${k}'); 1`); await espera(700);
            }
            await navegar(WEB); await ev("navigateTo('tags'); runTagScan()"); await espera(1000);
            await grabarEn(WEB + 'tienda.html');
            await navegar(WEB + 'tienda.html?gclid=QAgclid3&fbclid=QAfbclid3');
            await navegar(OTRA_WEB + 'tienda.html');
            await ev("navigateTo('crossdomain'); 1"); await espera(2000);
            await ev("document.querySelectorAll('#tabCrossDomain details').forEach(d => d.open = true); 1");
            await foto('ingles-recorrido');
            const r = await ev(`(() => {
                const sospechosos = [];
                const ES = /[áéíóúñ¿¡]|\\b(de|la|el|los|las|que|con|sin|para|una|del|esta|este|hay|tu|tus|en|por|y|al|su|sus|desde|hasta|inicio|ver|abrir|cerrar|grabando|copiar|borrar|limpiar|guardar|ajustes|idioma|herramientas?)\\b/i;
                const claves = new Set(Object.keys(I18N_EN).filter(k => I18N_EN[k] !== k));
                const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
                while (w.nextNode()) {
                    const n = w.currentNode, p = n.parentElement;
                    if (!p || p.closest('script,style,svg,code,pre,textarea,[data-no-i18n]')) continue;
                    const s = n.nodeValue.replace(/\\s+/g, ' ').trim();
                    if (/[A-Za-zÀ-ÿ]{2}/.test(s) && (ES.test(s) || claves.has(s))) sospechosos.push(s);
                }
                return { lang: AC_LANG, faltan: window.__i18nFaltan, sospechosos: [...new Set(sospechosos)] }; })()`);
            await ev(`(async () => { const id = (await chrome.tabs.query({}))[0].id;
                return new Promise(r => chrome.runtime.sendMessage({ type: 'audit-reset', tabId: id }, r)); })()`);
            if (r.lang !== 'en') return 'el popup no cambió a inglés';
            const mal = [...r.faltan, ...r.sospechosos];
            return mal.length ? 'en español: ' + mal.slice(0, 6).join(' | ') : null;
        } finally {
            await ev("localStorage.setItem('ac-lang', 'es'); 1");
            await cdp('Page.reload', {}, pop); await espera(1500);
        }
    }],
];

(async () => {
    fs.mkdirSync(SALIDA, { recursive: true });
    const carga = await cdp('Extensions.loadUnpacked', { path: ext });
    if (!carga.result) throw new Error('No carga la extensión: ' + JSON.stringify(carga.error));
    extId = carga.result.id;
    const webT = (await cdp('Target.createTarget', { url: WEB })).result.targetId;
    web = (await cdp('Target.attachToTarget', { targetId: webT, flatten: true })).result.sessionId;
    await cdp('Page.enable', {}, web);
    await cdp('Runtime.enable', {}, web);
    await cdp('Fetch.enable', { patterns: [{ urlPattern: '*googleadservices.com*' }, { urlPattern: '*facebook.com/tr*' }] }, web);
    await espera(3500);
    await abrirPopup();
    await foto('inicio');

    let fallos = 0;
    const filtro = (process.argv[2] || '').toLowerCase();
    const [parte, partes] = (process.env.PARTE || '1/1').split('/').map(Number);
    const lista = CASOS.filter(([n]) => n.toLowerCase().includes(filtro)).filter((_, i, l) => Math.floor(i * partes / l.length) === parte - 1);
    for (const [nombre, caso] of lista) {
        let motivo;
        try { motivo = await caso(); } catch (e) { motivo = 'excepción: ' + e.message.split('\n')[0]; }
        console.log((motivo ? '✗ ' : '✓ ') + nombre + (motivo ? '\n    ' + motivo : ''));
        if (motivo) fallos++;
    }
    // Los errores de bloqueo provocados a propósito ya se comprueban en su caso
    const sueltos = errores.filter((e) => !/unique ID/.test(e));
    console.log((sueltos.length ? '✗ ' : '✓ ') + 'Sin errores en la consola del popup' + (sueltos.length ? '\n    ' + sueltos.slice(0, 5).join('\n    ') : ''));
    if (sueltos.length) fallos++;
    const total = lista.length + 1;
    console.log(`\n${total - fallos} de ${total} bien · capturas en tests/capturas/`);
    chrome.kill(); srv.close();
    process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); chrome.kill(); srv.close(); process.exit(1); });
