import { api } from '/compartido/api.js';
import { h, peso, tabla, limpiar, mensaje, fechaHora } from '/compartido/ui.js';
export const titulo = 'Precios';

export async function montar(el) {
  const msj = h('p', { class: 'mensaje', role: 'status' });
  const hist = h('div');
  const sugerido = h('b', null, '$0');
  let productos = (await api('/productos')).productos;
  const sel = h('select', { 'aria-label': 'Producto' });
  const costo = h('input', { type: 'number', min: '1', required: true, 'aria-label': 'Costo' });
  const margen = h('input', { type: 'number', min: '0', max: '500', step: '0.5', required: true, 'aria-label': 'Margen' });
  const actual = h('p', { class: 'aviso' });
  const form = h('form', { class: 'rejilla' }, h('label', null, 'Producto', sel), h('label', null, 'Costo nuevo ($)', costo), h('label', null, 'Margen (%)', margen),
    h('button', { class: 'primario', type: 'submit' }, 'Aplicar precio'));

  const elegido = () => productos.find((p) => String(p.id) === sel.value);
  function llenarSelector(mantener) {
    limpiar(sel).append(...productos.map((p) => h('option', { value: String(p.id) }, p.nombre)));
    if (mantener) sel.value = mantener;
  }
  async function cargarProducto() {
    const p = elegido(); if (!p) return;
    costo.value = p.costo; margen.value = p.margen_pct;
    actual.textContent = `Precio actual: ${peso(p.precio_venta)}`;
    await Promise.all([previsualizar(), cargarHistorial(p)]);
  }
  async function previsualizar() {
    const c = Number(costo.value), m = Number(margen.value);
    if (!(c > 0) || !(m >= 0)) { sugerido.textContent = '$0'; return; }
    try { const r = await api(`/precios/sugerir?costo=${c}&margen_pct=${m}`); sugerido.textContent = peso(r.precio_sugerido); } catch { sugerido.textContent = '—'; }
  }
  async function cargarHistorial(p) {
    const { historial } = await api(`/precios/${p.id}/historial`);
    limpiar(hist).append(tabla([
      { titulo: 'Fecha', izq: true, celda: (x) => fechaHora(x.cambiado_en) },
      { titulo: 'Antes', celda: (x) => peso(x.precio_antes) },
      { titulo: 'Nuevo', celda: (x) => h('b', null, peso(x.precio_nuevo)) },
      { titulo: 'Costo', celda: (x) => peso(x.costo_nuevo) },
      { titulo: 'Margen', celda: (x) => `${x.margen_nuevo}%` },
      { titulo: 'Quién', izq: true, celda: (x) => x.usuario }
    ], historial, { vacio: 'Este producto aún no tiene cambios de precio.' }));
  }
  sel.addEventListener('change', cargarProducto);
  costo.addEventListener('input', previsualizar);
  margen.addEventListener('input', previsualizar);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const p = elegido();
    try {
      const r = await api(`/precios/${p.id}`, { metodo: 'PUT', cuerpo: { costo: Number(costo.value), margen_pct: Number(margen.value) } });
      mensaje(msj, r.sin_cambios ? 'No hay cambios: el costo y el margen son los mismos.' : `Precio actualizado a ${peso(r.producto.precio_venta)}. Quedó en el historial.`, 'ok');
      productos = (await api('/productos')).productos; llenarSelector(String(p.id)); await cargarProducto();
    } catch (err) { mensaje(msj, err.message, 'error'); }
  });
  el.append(h('section', { class: 'panel' }, h('h2', null, 'Cambiar precio con historial'), form, actual,
    h('div', { class: 'vista-precio' }, 'Precio sugerido (costo más margen, redondeado a $10): ', sugerido), msj,
    h('h2', null, 'Historial de cambios de precio'), hist));
  llenarSelector(); await cargarProducto();
}
