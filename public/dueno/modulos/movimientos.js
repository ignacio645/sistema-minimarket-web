import { api } from '/compartido/api.js';
import { h, tabla, limpiar, mensaje, fechaHora } from '/compartido/ui.js';
export const titulo = 'Movimientos';

export async function montar(el) {
  const msj = h('p', { class: 'mensaje', role: 'status' });
  const lista = h('div');
  const { productos } = await api('/productos');
  const sel = h('select', { required: true, 'aria-label': 'Producto' }, productos.map((p) => h('option', { value: String(p.id) }, `${p.nombre} (stock ${p.stock})`)));
  const tipo = h('select', { 'aria-label': 'Tipo' },
    h('option', { value: 'ENTRADA' }, 'Entrada (llegó mercadería)'), h('option', { value: 'MERMA' }, 'Merma (dañado o vencido)'), h('option', { value: 'VENTA' }, 'Venta'));
  const cant = h('input', { type: 'number', min: '1', value: '1', required: true, 'aria-label': 'Cantidad' });
  const nota = h('input', { maxlength: '200', 'aria-label': 'Nota' });
  const form = h('form', { class: 'rejilla' },
    h('label', null, 'Producto', sel), h('label', null, 'Tipo', tipo), h('label', null, 'Cantidad', cant), h('label', null, 'Nota (opcional)', nota),
    h('button', { class: 'primario', type: 'submit' }, 'Registrar'));

  async function cargar() {
    const { movimientos } = await api('/movimientos?limite=40');
    limpiar(lista).append(tabla([
      { titulo: 'Fecha', izq: true, celda: (m) => fechaHora(m.creado_en) },
      { titulo: 'Tipo', izq: true, celda: (m) => m.tipo },
      { titulo: 'Producto', izq: true, celda: (m) => m.producto },
      { titulo: 'Cant.', celda: (m) => m.cantidad },
      { titulo: 'Stock', celda: (m) => `${m.stock_antes} → ${m.stock_despues}` },
      { titulo: 'Usuario', izq: true, celda: (m) => m.usuario }
    ], movimientos));
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/movimientos', { metodo: 'POST', cuerpo: { producto_id: Number(sel.value), tipo: tipo.value, cantidad: Number(cant.value), nota: nota.value || undefined } });
      mensaje(msj, 'Movimiento registrado.', 'ok'); nota.value = ''; await cargar();
    } catch (err) { mensaje(msj, err.message, 'error'); }
  });
  el.append(h('section', { class: 'panel' }, h('h2', null, 'Registrar entrada, merma o venta'), form, msj, h('h2', null, 'Últimos movimientos'), lista));
  await cargar();
}
