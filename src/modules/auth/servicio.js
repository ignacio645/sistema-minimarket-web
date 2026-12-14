'use strict';
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const config = require('../../config');
const repo = require('./repo');
const auditoria = require('../auditoria/repo');
const v = require('../../core/validar');
const { noAutenticado, invalido } = require('../../core/errores');

const MENSAJE_FALLO = 'Correo o clave incorrectos, o cuenta bloqueada temporalmente.';
// Hash de relleno: si el correo no existe igual se compara contra algo, para que el tiempo de respuesta no delate cuentas.
const HASH_RELLENO = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), config.bcryptCosto);

const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');

async function iniciarSesion(cuerpo, ctx) {
  const datos = v.soloCampos(cuerpo, ['email', 'clave', 'acceso']);
  if (typeof datos.email !== 'string' || typeof datos.clave !== 'string' || datos.clave.length > 200) {
    throw invalido('Ingrese su correo y su clave.');
  }
  const acceso = v.enumerado(datos.acceso, 'acceso', ['VENDEDOR', 'DUENO']);
  const email = datos.email.trim().toLowerCase().slice(0, 254);

  const u = repo.buscarUsuarioPorEmail(email);
  const ahora = new Date();
  const bloqueado = !!(u && u.bloqueado_hasta && u.bloqueado_hasta > ahora.toISOString());
  const claveOk = await bcrypt.compare(datos.clave, u ? u.password_hash : HASH_RELLENO);

  const valido = u && claveOk && !bloqueado && u.activo === 1 && u.negocio_activo === 1;
  if (!valido) {
    if (u && !bloqueado && !claveOk) {
      const seBloqueo = repo.registrarFallo(u.id, config.loginMaxIntentos, config.loginBloqueoMin);
      auditoria.registrar({ negocioId: u.negocio_id, usuarioId: u.id, evento: seBloqueo ? 'cuenta_bloqueada' : 'login_fallido', ip: ctx.ip });
    } else {
      auditoria.registrar({ negocioId: u ? u.negocio_id : null, usuarioId: u ? u.id : null, evento: 'login_rechazado', detalle: u ? 'cuenta bloqueada o inactiva' : 'correo desconocido', ip: ctx.ip });
    }
    throw noAutenticado(MENSAJE_FALLO);
  }
  // Clave correcta pero entró por el acceso equivocado (por ejemplo, un vendedor intentando el acceso de Dueño).
  if (u.rol !== acceso) {
    auditoria.registrar({ negocioId: u.negocio_id, usuarioId: u.id, evento: 'acceso_denegado', detalle: `intentó acceso ${acceso}`, ip: ctx.ip });
    throw noAutenticado(MENSAJE_FALLO);
  }

  repo.limpiarFallos(u.id);
  repo.borrarExpiradas();
  const token = crypto.randomBytes(32).toString('base64url');
  const csrf = crypto.randomBytes(24).toString('base64url');
  const expira = new Date(ahora.getTime() + config.sesionHoras * 3600000).toISOString();
  repo.crearSesion({
    tokenHash: sha256(token), usuarioId: u.id, negocioId: u.negocio_id, rol: u.rol, csrf,
    ahora: ahora.toISOString(), expira, ip: ctx.ip, agente: ctx.agente
  });
  auditoria.registrar({ negocioId: u.negocio_id, usuarioId: u.id, evento: 'login_ok', ip: ctx.ip });
  return {
    token,
    maxAgeMs: config.sesionHoras * 3600000,
    sesion: { csrf, usuario: { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol }, negocio: { id: u.negocio_id, nombre: u.negocio_nombre } }
  };
}

function cerrarSesion(tokenHash) { repo.borrarSesion(tokenHash); }

async function cambiarClave(auth, cuerpo, ctx) {
  const d = v.soloCampos(cuerpo, ['clave_actual', 'clave_nueva']);
  if (typeof d.clave_actual !== 'string') throw invalido('Ingrese su clave actual.');
  const nueva = v.clave(d.clave_nueva, 'clave_nueva');
  const u = repo.obtenerUsuario(auth.negocioId, auth.usuarioId);
  if (!u || !(await bcrypt.compare(d.clave_actual, u.password_hash))) throw noAutenticado('La clave actual no es correcta.');
  repo.cambiarHash(u.id, await bcrypt.hash(nueva, config.bcryptCosto));
  // Cierra las demás sesiones de este usuario; conserva la actual.
  repo.borrarSesionesDeUsuario(u.id);
  auditoria.registrar({ negocioId: u.negocio_id, usuarioId: u.id, evento: 'clave_cambiada', ip: ctx.ip });
}

module.exports = { iniciarSesion, cerrarSesion, cambiarClave, sha256 };
