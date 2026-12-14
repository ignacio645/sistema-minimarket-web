import { api } from '/compartido/api.js';
import { h, peso, tabla, limpiar, mensaje } from '/compartido/ui.js';
export const titulo = 'Productos';

export async function montar(el) {
  const msj = h('p', { class: 'mensaje', role: 'status' });
  const lista = h('div');
  const f = {
    codigo: h('input', { required: true, maxlength: '32', 'aria-label': 'Código' }),
    nombre: h('input', { required: true, maxlength: '120', 'aria-label': 'Nombre' }),
    categoria: h('input', { maxlength: '60', 'aria-label': 'Categoría' }),
    stock: h('input', { type: 'number', min: '0', value: '0', 'aria-label': 'Stock inicial' }),
    minimo: h('input', { type: 'number', min: '0', value: '5', 'aria-label': 'Stock mínimo' }),
    costo: h('input', { type: 'number', min: '1', required: true, 'aria-label': 'Costo' }),
    margen: h('input', { type: 'number', min: '0', max: '500', value: '30', 'aria-label': 'Margen' })
  };
  const campo = (txt, input) => h('label', null, txt, input);
  const form = h('form', { class: 'rejilla' },
    campo('Código', f.codigo), campo('Nombre', f.nombre), campo('Categoría', f.categoria), campo('Stock inicial', f.stock),
    campo('Stock mínimo', f.minimo), campo('Costo ($)', f.costo), campo('Margen (%)', f.margen),
    h('button', { class: 'primario', type: 'submit' }, 'Agregar producto'));

  async function cargar() {
    const { productos } = await api('/productos?inactivos=1');
    limpiar(lista).append(tabla([
      { titulo: 'Producto', izq: true, celda: (p) => [`${p.nombre} `, h('small', null, p.codigo), !p.activo ? h('span', { class: 'etiqueta gris' }, 'Inactivo') : (p.stock_bajo ? h('span', { class: 'etiqueta' }, 'Stock bajo') : null)] },
      { titulo: 'Stock', celda: (p) => p.stock },
      { titulo: 'Mín.', celda: (p) => p.stock_minimo },
      { titulo: 'Costo', celda: (p) => peso(p.costo) },
      { titulo: 'Margen', celda: (p) => `${p.margen_pct}%` },
      { titulo: 'Precio', celda: (p) => h('b', null, peso(p.precio_venta)) },
      { titulo: '', celda: (p) => h('button', { type: 'button', class: p.activo ? 'peligro' : '', onclick: () => alternar(p) }, p.activo ? 'Desactivar' : 'Activar') }
    ], productos, { claseFila: (p) => (p.activo && p.stock_bajo ? 'bajo' : false) }));
  }
  async function alternar(p) {
    try { await api(`/productos/${p.id}`, { metodo: 'PATCH', cuerpo: { activo: !p.activo } }); mensaje(msj, p.activo ? 'Producto desactivado.' : 'Producto activado.', 'ok'); await cargar(); }
    catch (e) { mensaje(msj, e.message, 'error'); }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/productos', { metodo: 'POST', cuerpo: {
        codigo: f.codigo.value, nombre: f.nombre.value, categoria: f.categoria.value || undefined,
        stock_inicial: Number(f.stock.value), stock_minimo: Number(f.minimo.value), costo: Number(f.costo.value), margen_pct: Number(f.margen.value) } });
      mensaje(msj, 'Producto agregado.', 'ok'); form.reset(); f.stock.value = 0; f.minimo.value = 5; f.margen.value = 30; await cargar();
    } catch (err) { mensaje(msj, err.message, 'error'); }
  });
  el.append(h('section', { class: 'panel' }, h('h2', null, 'Agregar producto'), form, msj, h('h2', null, 'Catálogo'), lista));
  await cargar();
}
