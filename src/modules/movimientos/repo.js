'use strict';
const { obtener } = require('../../db/conexion');

function listar(negocioId, { usuarioId = null, soloVentas = false, soloHoy = false, limite = 50 } = {}) {
  const cond = ['m.negocio_id = ?'];
  const par = [negocioId];
  if (usuarioId) { cond.push('m.usuario_id = ?'); par.push(usuarioId); }
  if (soloVentas) cond.push("m.tipo = 'VENTA'");
  if (soloHoy) cond.push("date(m.creado_en,'localtime') = date('now','localtime')");
  par.push(limite);
  return obtener().prepare(
    `SELECT m.id, m.tipo, m.cantidad, m.stock_antes, m.stock_despues, m.precio_unitario, m.nota, m.creado_en,
            p.codigo, p.nombre AS producto, u.nombre AS usuario
       FROM movimientos m
       JOIN productos p ON p.id = m.producto_id AND p.negocio_id = m.negocio_id
       JOIN usuarios  u ON u.id = m.usuario_id  AND u.negocio_id = m.negocio_id
      WHERE ${cond.join(' AND ')}
      ORDER BY m.id DESC LIMIT ?`
  ).all(...par);
}
module.exports = { listar };
