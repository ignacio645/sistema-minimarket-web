'use strict';
const { obtener } = require('../../db/conexion');

const listar = (negocioId) => obtener().prepare(
  `SELECT id, nombre, email, rol, activo, creado_en FROM usuarios WHERE negocio_id = ? ORDER BY rol DESC, nombre COLLATE NOCASE`
).all(negocioId);
const obtenerUno = (negocioId, id) => obtener().prepare(
  'SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ? AND negocio_id = ?'
).get(id, negocioId);
const contarVendedores = (negocioId) => obtener().prepare(
  "SELECT COUNT(*) AS n FROM usuarios WHERE negocio_id = ? AND rol = 'VENDEDOR' AND activo = 1"
).get(negocioId).n;
const existeEmail = (email) => !!obtener().prepare('SELECT 1 FROM usuarios WHERE email = ?').get(email);
const crear = (negocioId, nombre, email, hash) => Number(obtener().prepare(
  "INSERT INTO usuarios (negocio_id, nombre, email, rol, password_hash, creado_en) VALUES (?,?,?,'VENDEDOR',?,?)"
).run(negocioId, nombre, email, hash, new Date().toISOString()).lastInsertRowid);
const actualizar = (negocioId, id, nombre, activo) => obtener().prepare(
  'UPDATE usuarios SET nombre = ?, activo = ? WHERE id = ? AND negocio_id = ?'
).run(nombre, activo, id, negocioId);
const cambiarHash = (negocioId, id, hash) => obtener().prepare(
  'UPDATE usuarios SET password_hash = ?, intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ? AND negocio_id = ?'
).run(hash, id, negocioId);

module.exports = { listar, obtenerUno, contarVendedores, existeEmail, crear, actualizar, cambiarHash };
