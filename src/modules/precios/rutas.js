'use strict';
const express = require('express');
const { asyncH, ip } = require('../../core/http');
const { requerirSesion, requerirRol, verificarCsrf } = require('../../middleware/sesion');
const servicio = require('./servicio');

const router = express.Router();
router.use(requerirSesion, requerirRol('DUENO'));

router.get('/sugerir', asyncH((req, res) => res.json(servicio.sugerir(req.query))));
router.put('/:productoId', verificarCsrf, asyncH((req, res) =>
  res.json(servicio.cambiarPrecio(req.auth, req.params.productoId, req.body, { ip: ip(req) }))));
router.get('/:productoId/historial', asyncH((req, res) =>
  res.json({ historial: servicio.verHistorial(req.auth, req.params.productoId) })));

module.exports = router;
