'use strict';
const { obtener } = require('../../db/conexion');

function resumen(negocioId) {
  const db = obtener();
  const inventario = db.prepare(
    `SELECT COUNT(*) AS productos_activos,
            COALESCE(SUM(CASE WHEN stock <= stock_minimo THEN 1 ELSE 0 END),0) AS stock_bajo,
            COALESCE(SUM(stock * costo),0) AS valor_stock_costo,
            COALESCE(SUM(stock * precio_venta),0) AS valor_stock_venta
       FROM productos WHERE negocio_id = ? AND activo = 1`
  ).get(negocioId);
  const hoy = db.prepare(
    `SELECT COALESCE(SUM(cantidad * precio_unitario),0) AS monto, COALESCE(SUM(cantidad),0) AS unidades, COUNT(*) AS transacciones
       FROM movimientos WHERE negocio_id = ? AND tipo = 'VENTA' AND date(creado_en,'localtime') = date('now','localtime')`
  ).get(negocioId);
  const dias = db.prepare(
    `SELECT date(creado_en,'localtime') AS fecha, SUM(cantidad * precio_unitario) AS monto, SUM(cantidad) AS unidades
       FROM movimientos
      WHERE negocio_id = ? AND tipo = 'VENTA' AND date(creado_en,'localtime') >= date('now','localtime','-6 days')
      GROUP BY fecha ORDER BY fecha`
  ).all(negocioId);
  const top = db.prepare(
    `SELECT p.codigo, p.nombre, SUM(m.cantidad) AS unidades, SUM(m.cantidad * m.precio_unitario) AS monto
       FROM movimientos m JOIN productos p ON p.id = m.producto_id AND p.negocio_id = m.negocio_id
      WHERE m.negocio_id = ? AND m.tipo = 'VENTA' AND date(m.creado_en,'localtime') >= date('now','localtime','-6 days')
      GROUP BY p.id ORDER BY unidades DESC LIMIT 5`
  ).all(negocioId);
  const bajos = db.prepare(
    `SELECT id, codigo, nombre, stock, stock_minimo FROM productos
      WHERE negocio_id = ? AND activo = 1 AND stock <= stock_minimo ORDER BY (stock - stock_minimo), nombre LIMIT 10`
  ).all(negocioId);
  return { inventario, ventas_hoy: hoy, ventas_7_dias: dias, top_productos: top, stock_bajo_lista: bajos };
}
module.exports = { resumen };
