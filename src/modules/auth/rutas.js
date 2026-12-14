'use strict';
const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../../config');
const { asyncH, ip, agente } = require('../../core/http');
const { requerirSesion, verificarCsrf, verificarOrigen, COOKIE, opcionesCookie } = require('../../middleware/sesion');
const servicio = require('./servicio');

const router = express.Router();

const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.loginLimiteIp,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: { codigo: 'demasiadas_solicitudes', mensaje: 'Demasiados intentos. Espere unos minutos.' } })
});

router.post('/login', limiteLogin, verificarOrigen, asyncH(async (req, res) => {
  const r = await servicio.iniciarSesion(req.body, { ip: ip(req), agente: agente(req) });
  res.cookie(COOKIE, r.token, opcionesCookie(r.maxAgeMs));
  res.json(r.sesion);
}));

router.get('/yo', requerirSesion, (req, res) => {
  const a = req.auth;
  res.json({ csrf: a.csrf, usuario: { id: a.usuarioId, nombre: a.nombre, email: a.email, rol: a.rol }, negocio: { id: a.negocioId, nombre: a.negocioNombre } });
});

router.post('/logout', requerirSesion, verificarCsrf, (req, res) => {
  servicio.cerrarSesion(req.auth.tokenHash);
  res.clearCookie(COOKIE, opcionesCookie(0));
  res.json({ ok: true });
});

router.post('/cambiar-clave', requerirSesion, verificarCsrf, asyncH(async (req, res) => {
  await servicio.cambiarClave(req.auth, req.body, { ip: ip(req) });
  res.clearCookie(COOKIE, opcionesCookie(0));
  res.json({ ok: true, mensaje: 'Clave actualizada. Vuelva a iniciar sesión.' });
}));

module.exports = router;
