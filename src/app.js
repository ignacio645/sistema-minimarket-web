'use strict';
// Construye la aplicación Express. Se separa de server.js para poder probarla sin abrir un puerto fijo.
const path = require('path');
const express = require('express');
const config = require('./config');
const { cabeceras, limiteApi } = require('./middleware/seguridad');
const { cargarSesion, requerirPagina } = require('./middleware/sesion');
const { ErrorApp } = require('./core/errores');
const { obtener } = require('./db/conexion');

const PUBLICO = path.join(config.raiz, 'public');

function crearApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.confiarProxy);
  app.use(cabeceras);

  // ---- API (todo en JSON, con sesión validada en cada solicitud)
  app.use('/api', limiteApi);
  app.use('/api', express.json({ limit: '10kb', strict: true }));
  app.use('/api', cargarSesion);
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.get('/api/salud', (req, res) => { obtener().prepare('SELECT 1').get(); res.json({ ok: true }); });
  app.use('/api/auth', require('./modules/auth/rutas'));
  app.use('/api/productos', require('./modules/productos/rutas'));
  app.use('/api/precios', require('./modules/precios/rutas'));
  app.use('/api/movimientos', require('./modules/movimientos/rutas'));
  app.use('/api/usuarios', require('./modules/usuarios/rutas'));
  app.use('/api/reportes', require('./modules/reportes/rutas'));
  app.use('/api/auditoria', require('./modules/auditoria/rutas'));
  app.use('/api', (req, res, next) => next(new ErrorApp(404, 'Ruta no encontrada.', 'no_encontrado')));

  // ---- Páginas
  // Las páginas de cada rol solo se entregan si hay sesión de ese rol (si no, vuelve al login).
  app.use(cargarSesion);
  app.use('/vendedor', requerirPagina('VENDEDOR'), express.static(path.join(PUBLICO, 'vendedor'), { index: 'index.html', maxAge: 0 }));
  app.use('/dueno', requerirPagina('DUENO'), express.static(path.join(PUBLICO, 'dueno'), { index: 'index.html', maxAge: 0 }));
  app.use('/compartido', express.static(path.join(PUBLICO, 'compartido'), { maxAge: 0 }));
  app.get('/', (req, res) => {
    if (req.auth) return res.redirect(302, req.auth.rol === 'DUENO' ? '/dueno/' : '/vendedor/');
    res.sendFile(path.join(PUBLICO, 'login', 'index.html'));
  });
  app.use('/login', express.static(path.join(PUBLICO, 'login'), { maxAge: 0 }));
  app.use((req, res) => res.status(404).type('text').send('No encontrado'));

  // ---- Manejo de errores: nunca se filtran detalles internos al cliente.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ErrorApp) {
      return res.status(err.estado).json({ error: { codigo: err.codigo, mensaje: err.message, detalles: err.detalles } });
    }
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { codigo: 'json_invalido', mensaje: 'El cuerpo de la solicitud no es un JSON válido.' } });
    }
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({ error: { codigo: 'cuerpo_muy_grande', mensaje: 'La solicitud es demasiado grande.' } });
    }
    console.error('[error]', req.method, req.path, err && err.message);
    res.status(500).json({ error: { codigo: 'error_interno', mensaje: 'Ocurrió un error interno. Intente de nuevo.' } });
  });
  return app;
}
module.exports = { crearApp };
