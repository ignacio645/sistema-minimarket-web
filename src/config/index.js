'use strict';
// Configuración central. Lee variables de entorno y, si existe, un archivo .env en la raíz del proyecto.
// No hay credenciales escritas en el código: todo valor sensible viene del entorno.
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');

function cargarEnv(ruta) {
  if (!fs.existsSync(ruta)) return;
  for (const linea of fs.readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (!m || linea.trim().startsWith('#')) continue;
    let valor = m[2];
    if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) {
      valor = valor.slice(1, -1);
    }
    if (process.env[m[1]] === undefined) process.env[m[1]] = valor;
  }
}
cargarEnv(path.join(RAIZ, '.env'));

function entero(nombre, defecto, min, max) {
  const v = process.env[nombre];
  if (v === undefined || v === '') return defecto;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`Configuración inválida: ${nombre} debe ser un entero entre ${min} y ${max}.`);
  }
  return n;
}
function booleano(nombre, defecto) {
  const v = process.env[nombre];
  if (v === undefined || v === '') return defecto;
  return ['1', 'true', 'si', 'sí'].includes(v.toLowerCase());
}

const produccion = process.env.NODE_ENV === 'production';

const config = {
  raiz: RAIZ,
  produccion,
  puerto: entero('PORT', 3000, 1, 65535),
  host: process.env.HOST || '127.0.0.1',
  dbRuta: path.resolve(RAIZ, process.env.DB_PATH || path.join('data', 'minimarket.db')),
  sesionHoras: entero('SESION_HORAS', 8, 1, 72),
  sesionInactividadMin: entero('SESION_INACTIVIDAD_MIN', 60, 5, 720),
  bcryptCosto: entero('BCRYPT_COSTO', 12, 4, 15),
  cookieSegura: booleano('COOKIE_SEGURA', produccion),
  confiarProxy: booleano('CONFIAR_PROXY', false),
  loginMaxIntentos: entero('LOGIN_MAX_INTENTOS', 5, 3, 20),
  loginBloqueoMin: entero('LOGIN_BLOQUEO_MIN', 15, 1, 1440),
  loginLimiteIp: entero('LOGIN_LIMITE_IP', 30, 5, 1000),
  apiLimitePorMin: entero('API_LIMITE_POR_MIN', 300, 30, 10000)
};

if (config.produccion && !config.cookieSegura) {
  console.warn('[aviso] Producción sin COOKIE_SEGURA=true: use HTTPS y active la cookie segura.');
}
module.exports = Object.freeze(config);
