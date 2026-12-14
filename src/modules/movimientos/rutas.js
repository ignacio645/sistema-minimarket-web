'use strict';
const express = require('express');
const { asyncH, ip } = require('../../core/http');
const { requerirSesion, verificarCsrf } = require('../../middleware/sesion');
const servicio = require('./servicio');

const router = express.Router();
router.use(requerirSesion);
router.get('/', asyncH((req, res) => res.json({ movimientos: servicio.listar(req.auth, req.query) })));
router.post('/', verificarCsrf, asyncH((req, res) =>
  res.status(201).json({ movimiento: servicio.registrar(req.auth, req.body, { ip: ip(req) }) })));
module.exports = router;
