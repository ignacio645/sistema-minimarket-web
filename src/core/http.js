'use strict';
// Envuelve controladores async para que cualquier error llegue al manejador global.
const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const ip = (req) => (req.ip || '').slice(0, 64);
const agente = (req) => String(req.get('user-agent') || '').slice(0, 200);
module.exports = { asyncH, ip, agente };
