'use strict';
const { obtener } = require('../../db/conexion');

function registrar({ negocioId = null, usuarioId = null, evento, detalle = null, ip = null }) {
  obtener()
    .prepare('INSERT INTO auditoria (negocio_id, usuario_id, evento, detalle, ip, creado_en) VALUES (?,?,?,?,?,?)')
    .run(negocioId, usuarioId, evento, detalle ? String(detalle).slice(0, 300) : null, ip, new Date().toISOString());
}

function listar(negocioId, limite = 100) {
  return obtener().prepare(
    `SELECT a.id, a.evento, a.detalle, a.ip, a.creado_en, u.nombre AS usuario
       FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario_id AND u.negocio_id = a.negocio_id
      WHERE a.negocio_id = ?
      ORDER BY a.id DESC LIMIT ?`
  ).all(negocioId, limite);
}
module.exports = { registrar, listar };
