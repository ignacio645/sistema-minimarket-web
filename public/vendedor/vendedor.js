// Sesión de Vendedor (atención de mostrador): consultar stock y precio de venta, y registrar ventas.
// No muestra costos, márgenes, reportes ni administración: el servidor tampoco se los entrega.
import { api, salir } from '/compartido/api.js';
import { h, peso, hora, tabla, limpiar, mensaje } from '/compartido/ui.js';

const msj = document.getElementById('msj');
let temporizador;

async function cargarSesion() {
  const yo = await api('/auth/yo');
  if (yo.usuario.rol !== 'VENDEDOR') { window.location.href = '/'; return; }
  sessionStorage.setItem('csrf', yo.csrf);
  document.getElementById('negocio').textContent = yo.negocio.nombre;
  document.getElementById('usuario').textContent = `Vendedor: ${yo.usuario.nombre}`;
}

async function cargarProductos() {
  const q = document.getElementById('buscar').value.trim();
  const { productos } = await api('/productos' + (q ? `?q=${encodeURIComponent(q)}` : ''));
  const cont = limpiar(document.getElementById('productos'));
  cont.append(tabla([
    { titulo: 'Producto', izq: true, celda: (p) => [p.nombre, p.stock_bajo ? h('span', { class: 'etiqueta' }, 'Stock bajo') : null] },
    { titulo: 'Stock', celda: (p) => p.stock },
    { titulo: 'Precio', celda: (p) => h('b', null, peso(p.precio_venta)) },
    { titulo: 'Cantidad', celda: (p) => h('input', { type: 'number', min: '1', max: String(Math.max(p.stock, 1)), value: '1', id: `cant-${p.id}`, 'aria-label': `Cantidad de ${p.nombre}` }) },
    { titulo: '', celda: (p) => h('button', { class: 'primario', type: 'button', disabled: p.stock === 0, onclick: () => vender(p) }, 'Vender') }
  ], productos, { claseFila: (p) => (p.stock_bajo ? 'bajo' : false), vacio: 'No hay productos con ese nombre.' }));
}

async function vender(p) {
  mensaje(msj, '');
  const cantidad = Number(document.getElementById(`cant-${p.id}`).value);
  try {
    const r = await api('/movimientos', { metodo: 'POST', cuerpo: { producto_id: p.id, tipo: 'VENTA', cantidad } });
    mensaje(msj, `Venta registrada: ${cantidad} x ${p.nombre}. Stock restante: ${r.movimiento.stock_despues}.`, 'ok');
    await Promise.all([cargarProductos(), cargarVentas()]);
  } catch (e) { mensaje(msj, e.message, 'error'); }
}

async function cargarVentas() {
  const { movimientos } = await api('/movimientos');
  const total = movimientos.reduce((s, m) => s + m.cantidad * m.precio_unitario, 0);
  document.getElementById('total').textContent = `${movimientos.length} ventas, total ${peso(total)}`;
  const ul = limpiar(document.getElementById('ventas'));
  if (!movimientos.length) ul.append(h('li', null, h('small', null, 'Aún no registra ventas hoy.')));
  movimientos.slice(0, 15).forEach((m) =>
    ul.append(h('li', null, h('b', null, `${m.cantidad} x ${m.producto}`), ` · ${peso(m.cantidad * m.precio_unitario)}`, h('br'), h('small', null, hora(m.creado_en)))));
}

document.getElementById('salir').addEventListener('click', salir);
document.getElementById('buscar').addEventListener('input', () => { clearTimeout(temporizador); temporizador = setTimeout(() => cargarProductos().catch((e) => mensaje(msj, e.message, 'error')), 250); });

cargarSesion().then(() => Promise.all([cargarProductos(), cargarVentas()])).catch((e) => mensaje(msj, e.message, 'error'));
