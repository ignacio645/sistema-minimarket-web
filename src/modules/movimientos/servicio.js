'use strict';
const v = require('../../core/validar');
const { noEncontrado, conflicto, prohibido } = require('../../core/errores');
const { obtener } = require('../../db/conexion');
const repo = require('./repo');
const auditoria = require('../auditoria/repo');

const TIPOS_POR_ROL = { VENDEDOR: ['VENTA'], DUENO: ['ENTRADA', 'VENTA', 'MERMA'] };

// Registra el movimiento y actualiza el stock. Debe llamarse dentro de una transacción.
// La salida de stock usa una condición (stock >= cantidad) en el propio UPDATE: aunque dos personas vendan
// al mismo tiempo, el stock jamás queda negativo.
function registrarDentro(db, { negocioId, usuarioId, productoId, tipo, cantidad, nota = null, ahora }) {
  const p = db.prepare('SELECT id, stock, precio_venta, activo FROM productos WHERE id = ? AND negocio_id = ?').get(productoId, negocioId);
  if (!p) throw noEncontrado('Producto no encontrado.');
  if (p.activo !== 1 && tipo !== 'ENTRADA') throw noEncontrado('Producto no encontrado.');
  let despues;
  if (tipo === 'ENTRADA') {
    db.prepare('UPDATE productos SET stock = stock + ?, actualizado_en = ? WHERE id = ? AND negocio_id = ?').run(cantidad, ahora, productoId, negocioId);
  } else {
    const r = db.prepare('UPDATE productos SET stock = stock - ?, actualizado_en = ? WHERE id = ? AND negocio_id = ? AND stock >= ?')
      .run(cantidad, ahora, productoId, negocioId, cantidad);
    if (r.changes === 0) {
      const actual = db.prepare('SELECT stock FROM productos WHERE id = ? AND negocio_id = ?').get(productoId, negocioId);
      throw conflicto(`Stock insuficiente: solo quedan ${actual ? actual.stock : 0} unidades.`, 'stock_insuficiente');
    }
  }
  despues = db.prepare('SELECT stock FROM productos WHERE id = ? AND negocio_id = ?').get(productoId, negocioId).stock;
  const antes = tipo === 'ENTRADA' ? despues - cantidad : despues + cantidad;
  const precioUnit = tipo === 'VENTA' ? p.precio_venta : null;
  const r = db.prepare(
    `INSERT INTO movimientos (negocio_id, producto_id, usuario_id, tipo, cantidad, stock_antes, stock_despues, precio_unitario, nota, creado_en)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  ).run(negocioId, productoId, usuarioId, tipo, cantidad, antes, despues, precioUnit, nota, ahora);
  return { id: Number(r.lastInsertRowid), stock_antes: antes, stock_despues: despues, precio_unitario: precioUnit };
}

function registrar(auth, cuerpo, ctx) {
  const d = v.soloCampos(cuerpo, ['producto_id', 'tipo', 'cantidad', 'nota']);
  const tipo = v.enumerado(d.tipo, 'tipo', ['ENTRADA', 'VENTA', 'MERMA']);
  if (!TIPOS_POR_ROL[auth.rol].includes(tipo)) throw prohibido('Su rol no puede registrar este tipo de movimiento.');
  const productoId = v.entero(d.producto_id, 'producto_id', { min: 1 });
  const cantidad = v.entero(d.cantidad, 'cantidad', { min: 1, max: 100000 });
  const nota = v.texto(d.nota, 'nota', { max: 200, opcional: true });
  const db = obtener();
  const r = db.transaction(() =>
    registrarDentro(db, { negocioId: auth.negocioId, usuarioId: auth.usuarioId, productoId, tipo, cantidad, nota, ahora: new Date().toISOString() })
  )();
  if (tipo !== 'VENTA') {
    auditoria.registrar({ negocioId: auth.negocioId, usuarioId: auth.usuarioId, evento: `movimiento_${tipo.toLowerCase()}`, detalle: `producto ${productoId} x${cantidad}`, ip: ctx.ip });
  }
  return r;
}

function listar(auth, query) {
  const limite = query.limite !== undefined ? v.entero(query.limite, 'limite', { min: 1, max: 200 }) : 50;
  if (auth.rol === 'VENDEDOR') {
    // El vendedor solo ve sus propias ventas de hoy.
    return repo.listar(auth.negocioId, { usuarioId: auth.usuarioId, soloVentas: true, soloHoy: true, limite });
  }
  return repo.listar(auth.negocioId, { limite });
}

module.exports = { registrar, registrarDentro, listar };
