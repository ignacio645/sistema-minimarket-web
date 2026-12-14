'use strict';
const { obtener } = require('../../db/conexion');

const buscarUsuarioPorEmail = (email) => obtener().prepare(
  `SELECT u.id, u.negocio_id, u.nombre, u.email, u.rol, u.password_hash, u.activo,
          u.intentos_fallidos, u.bloqueado_hasta, n.activo AS negocio_activo, n.nombre AS negocio_nombre
     FROM usuarios u JOIN negocios n ON n.id = u.negocio_id
    WHERE u.email = ?`
).get(email);

const obtenerUsuario = (negocioId, id) => obtener().prepare(
  'SELECT id, negocio_id, nombre, email, rol, password_hash, activo FROM usuarios WHERE id = ? AND negocio_id = ?'
).get(id, negocioId);

function registrarFallo(usuarioId, maxIntentos, bloqueoMin) {
  const db = obtener();
  const u = db.prepare('SELECT intentos_fallidos FROM usuarios WHERE id = ?').get(usuarioId);
  const n = (u ? u.intentos_fallidos : 0) + 1;
  if (n >= maxIntentos) {
    const hasta = new Date(Date.now() + bloqueoMin * 60000).toISOString();
    db.prepare('UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = ? WHERE id = ?').run(hasta, usuarioId);
    return true;
  }
  db.prepare('UPDATE usuarios SET intentos_fallidos = ? WHERE id = ?').run(n, usuarioId);
  return false;
}
const limpiarFallos = (usuarioId) =>
  obtener().prepare('UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?').run(usuarioId);

const crearSesion = (s) => obtener().prepare(
  `INSERT INTO sesiones (token_hash, usuario_id, negocio_id, rol, csrf_token, creada_en, ultimo_uso, expira_en, ip, user_agent)
   VALUES (@tokenHash,@usuarioId,@negocioId,@rol,@csrf,@ahora,@ahora,@expira,@ip,@agente)`
).run(s);

const buscarSesion = (tokenHash) => obtener().prepare(
  `SELECT s.token_hash, s.usuario_id, s.negocio_id, s.rol, s.csrf_token, s.ultimo_uso, s.expira_en,
          u.nombre, u.email, u.activo AS usuario_activo, u.rol AS rol_actual, n.nombre AS negocio_nombre, n.activo AS negocio_activo
     FROM sesiones s
     JOIN usuarios u ON u.id = s.usuario_id AND u.negocio_id = s.negocio_id
     JOIN negocios n ON n.id = s.negocio_id
    WHERE s.token_hash = ?`
).get(tokenHash);

const tocarSesion = (tokenHash, ahora) =>
  obtener().prepare('UPDATE sesiones SET ultimo_uso = ? WHERE token_hash = ?').run(ahora, tokenHash);
const borrarSesion = (tokenHash) => obtener().prepare('DELETE FROM sesiones WHERE token_hash = ?').run(tokenHash);
const borrarSesionesDeUsuario = (usuarioId) => obtener().prepare('DELETE FROM sesiones WHERE usuario_id = ?').run(usuarioId);
const borrarExpiradas = () => obtener().prepare('DELETE FROM sesiones WHERE expira_en < ?').run(new Date().toISOString());
const cambiarHash = (usuarioId, hash) =>
  obtener().prepare('UPDATE usuarios SET password_hash = ? WHERE id = ?').run(hash, usuarioId);

module.exports = {
  buscarUsuarioPorEmail, obtenerUsuario, registrarFallo, limpiarFallos, crearSesion, buscarSesion,
  tocarSesion, borrarSesion, borrarSesionesDeUsuario, borrarExpiradas, cambiarHash
};
