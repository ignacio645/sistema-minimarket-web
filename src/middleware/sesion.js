'use strict';
// Zero Trust a nivel de aplicación: en CADA solicitud se vuelve a validar la sesión contra la base de datos
// (existencia, vigencia, inactividad, usuario activo, negocio activo, rol actual). Nada se confía de lo que envía el cliente.
const crypto = require('crypto');
const config = require('../config');
const repo = require('../modules/auth/repo');
const { noAutenticado, prohibido } = require('../core/errores');

const COOKIE = 'sid';

function opcionesCookie(maxAgeMs) {
  return { httpOnly: true, sameSite: 'strict', secure: config.cookieSegura, path: '/', maxAge: maxAgeMs };
}

function leerCookie(req, nombre) {
  const h = req.headers.cookie;
  if (!h) return null;
  for (const parte of h.split(';')) {
    const i = parte.indexOf('=');
    if (i > -1 && parte.slice(0, i).trim() === nombre) {
      try { return decodeURIComponent(parte.slice(i + 1).trim()); } catch { return null; }
    }
  }
  return null;
}

// Carga (si existe y es válida) la sesión en req.auth. No rechaza: eso lo hacen requerirSesion / requerirRol.
function cargarSesion(req, res, next) {
  const token = leerCookie(req, COOKIE);
  if (!token || token.length > 200) return next();
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const s = repo.buscarSesion(tokenHash);
  if (!s) return next();
  const ahora = Date.now();
  const inactivoDesde = new Date(s.ultimo_uso).getTime() + config.sesionInactividadMin * 60000;
  const invalida =
    new Date(s.expira_en).getTime() < ahora || inactivoDesde < ahora ||
    s.usuario_activo !== 1 || s.negocio_activo !== 1 || s.rol_actual !== s.rol;
  if (invalida) { repo.borrarSesion(tokenHash); return next(); }
  if (ahora - new Date(s.ultimo_uso).getTime() > 60000) repo.tocarSesion(tokenHash, new Date(ahora).toISOString());
  req.auth = {
    tokenHash, usuarioId: s.usuario_id, negocioId: s.negocio_id, rol: s.rol, csrf: s.csrf_token,
    nombre: s.nombre, email: s.email, negocioNombre: s.negocio_nombre
  };
  next();
}

function requerirSesion(req, res, next) {
  if (!req.auth) return next(noAutenticado());
  next();
}

const requerirRol = (...roles) => (req, res, next) => {
  if (!req.auth) return next(noAutenticado());
  if (!roles.includes(req.auth.rol)) return next(prohibido());
  next();
};

// Defensa CSRF: el encabezado X-CSRF-Token debe coincidir con el token de la sesión (la cookie es además SameSite=Strict).
function verificarCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const enviado = req.get('x-csrf-token') || '';
  const esperado = req.auth ? req.auth.csrf : '';
  const a = Buffer.from(enviado), b = Buffer.from(esperado);
  if (!esperado || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return next(prohibido('Solicitud no autorizada (token de seguridad inválido).'));
  verificarOrigen(req, res, next);
}

// Si el navegador envía Origin, debe coincidir con el host al que se llama.
function verificarOrigen(req, res, next) {
  const origen = req.get('origin');
  if (origen) {
    let host;
    try { host = new URL(origen).host; } catch { return next(prohibido('Origen no permitido.')); }
    if (host !== req.get('host')) return next(prohibido('Origen no permitido.'));
  }
  next();
}

// Para las páginas HTML protegidas: si no hay sesión del rol correcto, vuelve al login.
const requerirPagina = (rol) => (req, res, next) => {
  if (req.auth && req.auth.rol === rol) return next();
  res.redirect(302, '/');
};

module.exports = { COOKIE, opcionesCookie, leerCookie, cargarSesion, requerirSesion, requerirRol, verificarCsrf, verificarOrigen, requerirPagina };
