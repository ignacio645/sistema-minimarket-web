'use strict';
const { obtener } = require('../../db/conexion');

const historial = (negocioId, productoId, limite = 50) => obtener().prepare(
  `SELECT h.id, h.precio_antes, h.precio_nuevo, h.costo_nuevo, h.margen_nuevo, h.cambiado_en, u.nombre AS usuario
     FROM historial_precios h JOIN usuarios u ON u.id = h.usuario_id AND u.negocio_id = h.negocio_id
    WHERE h.negocio_id = ? AND h.producto_id = ?
    ORDER BY h.id DESC LIMIT ?`
).all(negocioId, productoId, limite);

module.exports = { historial };
