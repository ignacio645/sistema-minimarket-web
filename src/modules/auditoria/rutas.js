'use strict';
const express = require('express');
const { asyncH } = require('../../core/http');
const { requerirSesion, requerirRol } = require('../../middleware/sesion');
const repo = require('./repo');

const router = express.Router();
router.get('/', requerirSesion, requerirRol('DUENO'), asyncH((req, res) => {
  res.json({ eventos: repo.listar(req.auth.negocioId, 100) });
}));
module.exports = router;
