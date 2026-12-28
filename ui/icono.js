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

// Sello del consentimiento en la esquina. Cada estado lleva color y marca, para que no
// dependa solo de distinguir el verde del rojo. "parcial" va mitad y mitad.
const ICONO_SELLOS = {
  si:      { color: "#1FA855", marca: "M-13 1L-4 11L14-10" },
  no:      { color: "#E5484D", marca: "M-10-10L10 10M10-10L-10 10" },
  espera:  { color: "#F0A020", marca: "M-11 0H11" },
  parcial: { color: "#1FA855", mitad: "#E5484D" },
};

function iconoSello(g, estado) {
  const s = ICONO_SELLOS[estado];
  if (!s) return;
  const x = 73, y = 73, r = 27;
  // Hueco alrededor: el sello se separa del logo sobre cualquier color de barra
  g.globalCompositeOperation = "destination-out";
  g.beginPath(); g.arc(x, y, r + 8, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = "source-over";
  g.fillStyle = s.color;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  if (s.mitad) {
    g.fillStyle = s.mitad;
    g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI / 2); g.fill();
    return;
  }
  g.save();
  g.translate(x, y); g.scale(1.05, 1.05);
  g.strokeStyle = "#FFFFFF"; g.lineWidth = 9; g.lineCap = "round"; g.lineJoin = "round";
  g.stroke(new Path2D(s.marca));
  g.restore();
}

function iconoImageData(id, size, estado) {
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
  iconoSello(g, estado);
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

// Icono de una pestaña con el sello de su consentimiento. Sin estado, el de siempre.
// 24 y 48 son los tamaños que pide Chrome con la pantalla al 150 %.
async function aplicarIconoPestana(tabId, id, estado) {
  const imageData = {};
  for (const px of [16, 24, 32, 48]) imageData[px] = iconoImageData(id, px, estado);
  await chrome.action.setIcon({ tabId, imageData });
}
