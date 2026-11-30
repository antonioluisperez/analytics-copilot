// =============================================
// Idiomas (español e inglés)
// =============================================
// El texto en español es la clave. En inglés se busca en I18N_EN (ui/en.js).
// Si falta una traducción se queda en español y se apunta en window.__i18nFaltan,
// que es lo que comprueba tests/qa.js.
//
// Idioma: el que elija el usuario en Ajustes y, si no ha elegido, el de Chrome
// (español si Chrome está en español, inglés en cualquier otro caso).

const AC_LANG = (() => {
  try {
    const v = localStorage.getItem("ac-lang");
    if (v === "es" || v === "en") return v;
  } catch (e) { /* sin localStorage: se usa el de Chrome */ }
  const ui = (chrome.i18n && chrome.i18n.getUILanguage && chrome.i18n.getUILanguage()) || navigator.language || "";
  return /^es\b/i.test(ui) ? "es" : "en";
})();
const AC_LOCALE = AC_LANG === "es" ? "es-ES" : "en-GB";
document.documentElement.lang = AC_LANG;
window.__i18nFaltan = [];

const I18N_ESPANOL = /[áéíóúñ¿¡]|\b(de|la|el|los|las|que|con|sin|para|una|del|esta|este|hay|tu|tus|página|pestaña)\b/i;

function i18nFalta(es) {
  if (AC_LANG === "en" && I18N_ESPANOL.test(es) && !window.__i18nFaltan.includes(es)) window.__i18nFaltan.push(es);
}

// t("Hola {nombre}", { nombre }) -> "Hello Ana"
function t(es, p) {
  let s = es;
  if (AC_LANG === "en") {
    if (Object.prototype.hasOwnProperty.call(I18N_EN, es)) s = I18N_EN[es];
    else i18nFalta(es);
  }
  if (p) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m));
  return s;
}

function i18nNorm(s) { return s.replace(/\s+/g, " ").trim(); }

// Traduce el HTML estático: nodos de texto, atributos visibles y, en elementos
// con data-i18n, el innerHTML entero (para frases con <strong>, <code>...).
const I18N_ATTRS = ["title", "placeholder", "aria-label", "alt"];
function tDom(root) {
  if (AC_LANG === "es" || !root) return;
  const conHtml = root.querySelectorAll ? root.querySelectorAll("[data-i18n]") : [];
  for (const el of conHtml) {
    const k = i18nNorm(el.innerHTML);
    if (Object.prototype.hasOwnProperty.call(I18N_EN, k)) el.innerHTML = I18N_EN[k];
    else i18nFalta(k);
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || p.closest("script,style,svg,code,pre,textarea,[data-i18n],[data-no-i18n]")) return NodeFilter.FILTER_REJECT;
      return /[A-Za-zÀ-ÿ]{2}/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  const nodos = [];
  while (w.nextNode()) nodos.push(w.currentNode);
  for (const n of nodos) {
    const k = i18nNorm(n.nodeValue);
    if (Object.prototype.hasOwnProperty.call(I18N_EN, k)) {
      const m = n.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/);
      n.nodeValue = m[1] + I18N_EN[k] + m[2];
    } else i18nFalta(k);
  }
  const conAttr = root.querySelectorAll ? root.querySelectorAll(I18N_ATTRS.map((a) => "[" + a + "]").join(",")) : [];
  for (const el of conAttr) {
    if (el.closest("[data-no-i18n]")) continue;
    for (const a of I18N_ATTRS) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const k = i18nNorm(v);
      if (Object.prototype.hasOwnProperty.call(I18N_EN, k)) el.setAttribute(a, I18N_EN[k]);
      else i18nFalta(k);
    }
  }
}

function setLang(lang) {
  try { localStorage.setItem("ac-lang", lang); } catch (e) { /* nada */ }
  try { chrome.storage.local.set({ lang }); } catch (e) { /* nada */ }
}

// Número con el formato del idioma elegido
function i18nNum(n, opts) { return Number(n).toLocaleString(AC_LANG === "es" ? "es-ES" : "en-GB", opts); }
