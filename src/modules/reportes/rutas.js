'use strict';
const express = require('express');
const { asyncH } = require('../../core/http');
const { requerirSesion, requerirRol } = require('../../middleware/sesion');
const repo = require('./repo');

const router = express.Router();
router.get('/resumen', requerirSesion, requerirRol('DUENO'), asyncH((req, res) => res.json(repo.resumen(req.auth.negocioId))));
module.exports = router;
