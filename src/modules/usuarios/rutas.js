'use strict';
const express = require('express');
const { asyncH, ip } = require('../../core/http');
const { requerirSesion, requerirRol, verificarCsrf } = require('../../middleware/sesion');
const servicio = require('./servicio');

const router = express.Router();
router.use(requerirSesion, requerirRol('DUENO'));

router.get('/', asyncH((req, res) => res.json({ usuarios: servicio.listar(req.auth) })));
router.post('/', verificarCsrf, asyncH(async (req, res) =>
  res.status(201).json({ usuario: await servicio.crearVendedor(req.auth, req.body, { ip: ip(req) }) })));
router.patch('/:id', verificarCsrf, asyncH((req, res) =>
  res.json({ usuario: servicio.actualizar(req.auth, req.params.id, req.body, { ip: ip(req) }) })));
router.post('/:id/clave', verificarCsrf, asyncH(async (req, res) => {
  await servicio.restablecerClave(req.auth, req.params.id, req.body, { ip: ip(req) });
  res.json({ ok: true });
}));
module.exports = router;
