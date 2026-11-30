// =============================================
// Color del icono de la barra de Chrome
// =============================================
// El logo es "Hojas en A": dos hojas que forman una A y un punto. El oficial es
// negro con hojas blancas (icons/icon*.png). Desde Ajustes se puede elegir otro
// par de colores; se pinta con OffscreenCanvas y chrome.action.setIcon.
// Lo usan el popup y el service worker (importScripts), por eso no toca el DOM.

const ICONO_COLORES = [
  { id: "negro",     nombre: "Negro",      fondo: "#1C1B19", tinta: "#FFFFFF" },
  { id: "terracota", nombre: "Terracota",  fondo: "#B4553A", tinta: "#F4EDE2" },
  { id: "salvia",    nombre: "Salvia",     fondo: "#A7B39A", tinta: "#26291F" },
  { id: "ciruela",   nombre: "Ciruela",    fondo: "#4A2C38", tinta: "#EADBC8" },
  { id: "ocre",      nombre: "Ocre",       fondo: "#D6A23E", tinta: "#2A2418" },
  { id: "noche",     nombre: "Azul noche", fondo: "#24324A", tinta: "#E9E1D3" },
];
const ICONO_OFICIAL = "negro";

// Geometría en un lienzo de 100x100
const ICONO_HOJA_IZQ = "M18 86C18 48 30 24 50 12C50 50 38 74 18 86Z";
const ICONO_HOJA_DER = "M82 86C82 48 70 24 50 12C50 50 62 74 82 86Z";

function iconoColor(id) {
  return ICONO_COLORES.find((c) => c.id === id) || ICONO_COLORES[0];
}

function iconoSvg(id) {
  const c = iconoColor(id);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    '<rect width="100" height="100" rx="22" fill="' + c.fondo + '"/>' +
    '<path d="' + ICONO_HOJA_DER + '" fill="' + c.tinta + '" opacity=".55"/>' +
    '<path d="' + ICONO_HOJA_IZQ + '" fill="' + c.tinta + '"/>' +
    '<circle cx="50" cy="70" r="7" fill="' + c.tinta + '"/></svg>';
}

function iconoDataUrl(id) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(iconoSvg(id));
}

function iconoImageData(id, size) {
  const c = iconoColor(id);
  const cv = new OffscreenCanvas(size, size);
  const g = cv.getContext("2d");
  g.scale(size / 100, size / 100);
  g.fillStyle = c.fondo;
  g.beginPath();
  g.roundRect(0, 0, 100, 100, 22);
  g.fill();
  g.fillStyle = c.tinta;
  g.globalAlpha = 0.55;
  g.fill(new Path2D(ICONO_HOJA_DER));
  g.globalAlpha = 1;
  g.fill(new Path2D(ICONO_HOJA_IZQ));
  g.beginPath();
  g.arc(50, 70, 7, 0, Math.PI * 2);
  g.fill();
  return g.getImageData(0, 0, size, size);
}

// El oficial vuelve a los PNG del manifest; los demás se pintan al vuelo
async function aplicarIcono(id) {
  if (!id || iconoColor(id).id === ICONO_OFICIAL) {
    await chrome.action.setIcon({ path: { 16: "/icons/icon16.png", 32: "/icons/icon32.png" } });
    return;
  }
  await chrome.action.setIcon({ imageData: { 16: iconoImageData(id, 16), 32: iconoImageData(id, 32) } });
}
