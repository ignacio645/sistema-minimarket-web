// Utilidades de interfaz compartidas. Todo el contenido dinámico se inserta con textContent (nunca innerHTML)
// para que ningún dato (nombre de producto, nota, etc.) pueda ejecutar código en el navegador.
export function h(etiqueta, attrs, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const hijo of hijos.flat()) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
  return el;
}
export const peso = (n) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n || 0);
export const fechaHora = (iso) => new Date(iso).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
export const hora = (iso) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
export function limpiar(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
export function mensaje(el, texto, tipo) { el.textContent = texto || ''; el.className = 'mensaje' + (tipo ? ' ' + tipo : ''); }
export function tabla(columnas, filas, opciones = {}) {
  const thead = h('thead', null, h('tr', null, columnas.map((c) => h('th', { class: c.izq ? 'izq' : false }, c.titulo))));
  const tbody = h('tbody', null, filas.length
    ? filas.map((f) => h('tr', { class: opciones.claseFila ? opciones.claseFila(f) : false }, columnas.map((c) => h('td', { class: c.izq ? 'izq' : false }, c.celda(f)))))
    : h('tr', null, h('td', { colspan: columnas.length }, opciones.vacio || 'Sin datos.')));
  return h('div', { class: 'tabla-cont' }, h('table', null, thead, tbody));
}
