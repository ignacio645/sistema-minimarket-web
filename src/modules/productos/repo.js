'use strict';
const { obtener } = require('../../db/conexion');

// Escapa los comodines de LIKE para que una búsqueda como "50%" no se interprete como patrón.
const escaparLike = (t) => t.replace(/[\\%_]/g, (c) => '\\' + c);

function listar(negocioId, { q, soloActivos = true, soloBajo = false, limite = 200 } = {}) {
  const cond = ['negocio_id = ?'];
  const par = [negocioId];
  if (soloActivos) cond.push('activo = 1');
  if (soloBajo) cond.push('stock <= stock_minimo');
  if (q) { cond.push("(nombre LIKE ? ESCAPE '\\' OR codigo LIKE ? ESCAPE '\\')"); const p = `%${escaparLike(q)}%`; par.push(p, p); }
  par.push(limite);
  return obtener().prepare(
    `SELECT id, codigo, nombre, categoria, stock, stock_minimo, costo, margen_pct, precio_venta, activo, actualizado_en
       FROM productos WHERE ${cond.join(' AND ')} ORDER BY nombre COLLATE NOCASE LIMIT ?`
  ).all(...par);
}

const obtenerUno = (negocioId, id) => obtener().prepare(
  `SELECT id, codigo, nombre, categoria, stock, stock_minimo, costo, margen_pct, precio_venta, activo, actualizado_en
     FROM productos WHERE id = ? AND negocio_id = ?`
).get(id, negocioId);

const existeCodigo = (negocioId, codigo, exceptoId = 0) =>
  !!obtener().prepare('SELECT 1 FROM productos WHERE negocio_id = ? AND codigo = ? AND id <> ?').get(negocioId, codigo, exceptoId);

function crear(negocioId, d, ahoraIso) {
  const r = obtener().prepare(
    `INSERT INTO productos (negocio_id, codigo, nombre, categoria, stock, stock_minimo, costo, margen_pct, precio_venta, creado_en, actualizado_en)
     VALUES (?,?,?,?,0,?,?,?,?,?,?)`
  ).run(negocioId, d.codigo, d.nombre, d.categoria, d.stock_minimo, d.costo, d.margen_pct, d.precio_venta, ahoraIso, ahoraIso);
  return Number(r.lastInsertRowid);
}

const actualizar = (negocioId, id, d, ahoraIso) => obtener().prepare(
  `UPDATE productos SET nombre = ?, categoria = ?, stock_minimo = ?, activo = ?, actualizado_en = ?
    WHERE id = ? AND negocio_id = ?`
).run(d.nombre, d.categoria, d.stock_minimo, d.activo, ahoraIso, id, negocioId);

module.exports = { listar, obtenerUno, existeCodigo, crear, actualizar };
