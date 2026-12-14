import { api } from '/compartido/api.js';
import { h, peso, tabla } from '/compartido/ui.js';
export const titulo = 'Resumen';

export async function montar(el) {
  const r = await api('/reportes/resumen');
  const i = r.inventario;
  el.append(h('section', { class: 'panel' },
    h('h2', null, 'Resumen del negocio'),
    h('div', { class: 'tarjetas' },
      tarjeta(i.productos_activos, 'productos activos'),
      tarjeta(i.stock_bajo, 'con stock bajo', i.stock_bajo > 0),
      tarjeta(peso(i.valor_stock_costo), 'valor del stock a costo'),
      tarjeta(peso(r.ventas_hoy.monto), `ventas de hoy (${r.ventas_hoy.transacciones})`)),
    h('h3', null, 'Ventas de los últimos 7 días'),
    grafico(r.ventas_7_dias),
    h('h3', null, 'Productos más vendidos (7 días)'),
    tabla([
      { titulo: 'Producto', izq: true, celda: (p) => p.nombre },
      { titulo: 'Unidades', celda: (p) => p.unidades },
      { titulo: 'Monto', celda: (p) => peso(p.monto) }
    ], r.top_productos, { vacio: 'Aún no hay ventas.' }),
    h('h3', null, 'Productos con stock bajo'),
    tabla([
      { titulo: 'Producto', izq: true, celda: (p) => p.nombre },
      { titulo: 'Stock', celda: (p) => p.stock },
      { titulo: 'Mínimo', celda: (p) => p.stock_minimo }
    ], r.stock_bajo_lista, { vacio: 'Todo el stock está sobre el mínimo.' })));
}
const tarjeta = (valor, texto, alerta) => h('div', { class: 'tarjeta' + (alerta ? ' alerta' : '') }, h('b', null, valor), h('span', null, texto));

function grafico(dias) {
  if (!dias.length) return h('p', { class: 'aviso' }, 'Sin ventas en el período.');
  const max = Math.max(...dias.map((d) => d.monto), 1);
  return h('div', { class: 'barras', role: 'img', 'aria-label': 'Ventas por día' },
    dias.map((d) => h('div', { class: 'barra-dia', title: `${d.fecha}: ${peso(d.monto)}` },
      barra(Math.max(2, Math.round((d.monto / max) * 80))), d.fecha.slice(5))));
}

function barra(alto) { const i = h('i'); i.style.height = `${alto}px`; return i; } // CSSOM: permitido por la política CSP (a diferencia del atributo style)
