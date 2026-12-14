'use strict';
const v = require('../../core/validar');
const { calcularPrecio } = require('../../core/precio');
const { noEncontrado } = require('../../core/errores');
const { obtener } = require('../../db/conexion');
const productos = require('../productos/repo');
const repo = require('./repo');
const auditoria = require('../auditoria/repo');

function sugerir(query) {
  const costo = v.entero(query.costo, 'costo', { min: 1, max: 100000000 });
  const margen = v.decimal(query.margen_pct, 'margen_pct', { min: 0, max: 500 });
  return { costo, margen_pct: margen, precio_sugerido: calcularPrecio(costo, margen) };
}

function cambiarPrecio(auth, productoIdTexto, cuerpo, ctx) {
  const id = v.idDeRuta(productoIdTexto, 'producto');
  const d = v.soloCampos(cuerpo, ['costo', 'margen_pct']);
  const costo = v.entero(d.costo, 'costo', { min: 1, max: 100000000 });
  const margen = v.decimal(d.margen_pct, 'margen_pct', { min: 0, max: 500 });
  const nuevoPrecio = calcularPrecio(costo, margen);
  const db = obtener();
  const resultado = db.transaction(() => {
    const p = productos.obtenerUno(auth.negocioId, id);
    if (!p) throw noEncontrado('Producto no encontrado.');
    if (p.costo === costo && p.margen_pct === margen) return { sinCambios: true, producto: p };
    const ahora = new Date().toISOString();
    db.prepare('UPDATE productos SET costo = ?, margen_pct = ?, precio_venta = ?, actualizado_en = ? WHERE id = ? AND negocio_id = ?')
      .run(costo, margen, nuevoPrecio, ahora, id, auth.negocioId);
    db.prepare(
      `INSERT INTO historial_precios (negocio_id, producto_id, usuario_id, precio_antes, precio_nuevo, costo_nuevo, margen_nuevo, cambiado_en)
       VALUES (?,?,?,?,?,?,?,?)`
    ).run(auth.negocioId, id, auth.usuarioId, p.precio_venta, nuevoPrecio, costo, margen, ahora);
    return { sinCambios: false, producto: productos.obtenerUno(auth.negocioId, id), anterior: p.precio_venta };
  })();
  if (!resultado.sinCambios) {
    auditoria.registrar({ negocioId: auth.negocioId, usuarioId: auth.usuarioId, evento: 'precio_cambiado',
      detalle: `${resultado.producto.codigo}: ${resultado.anterior} -> ${nuevoPrecio}`, ip: ctx.ip });
  }
  return { sin_cambios: resultado.sinCambios, producto: { ...resultado.producto, activo: resultado.producto.activo === 1 } };
}

function verHistorial(auth, productoIdTexto) {
  const id = v.idDeRuta(productoIdTexto, 'producto');
  if (!productos.obtenerUno(auth.negocioId, id)) throw noEncontrado('Producto no encontrado.');
  return repo.historial(auth.negocioId, id);
}

module.exports = { sugerir, cambiarPrecio, verHistorial };
