'use strict';
// Cabeceras de seguridad, límites de tamaño y limitación de tasa para la API.
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('../config');

const cabeceras = helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'"],
      'img-src': ["'self'", 'data:'],
      'connect-src': ["'self'"],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'form-action': ["'self'"],
      'base-uri': ["'self'"],
      'upgrade-insecure-requests': config.produccion ? [] : null
    }
  },
  hsts: config.produccion ? { maxAge: 15552000, includeSubDomains: true } : false,
  referrerPolicy: { policy: 'no-referrer' },
  crossOriginResourcePolicy: { policy: 'same-origin' }
});

const limiteApi = rateLimit({
  windowMs: 60 * 1000,
  limit: config.apiLimitePorMin,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: { codigo: 'demasiadas_solicitudes', mensaje: 'Demasiadas solicitudes. Intente de nuevo en un momento.' } })
});

module.exports = { cabeceras, limiteApi };
