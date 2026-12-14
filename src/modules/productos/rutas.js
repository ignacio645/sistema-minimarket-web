'use strict';
const express = require('express');
const { asyncH, ip } = require('../../core/http');
const { requerirSesion, requerirRol, verificarCsrf } = require('../../middleware/sesion');
const servicio = require('./servicio');

const router = express.Router();
router.use(requerirSesion);

router.get('/', asyncH((req, res) => res.json({ productos: servicio.listar(req.auth, req.query) })));
router.get('/:id', asyncH((req, res) => res.json({ producto: servicio.obtenerUno(req.auth, req.params.id) })));
router.post('/', requerirRol('DUENO'), verificarCsrf, asyncH((req, res) =>
  res.status(201).json({ producto: servicio.crear(req.auth, req.body, { ip: ip(req) }) })));
router.patch('/:id', requerirRol('DUENO'), verificarCsrf, asyncH((req, res) =>
  res.json({ producto: servicio.actualizar(req.auth, req.params.id, req.body, { ip: ip(req) }) })));

module.exports = router;
