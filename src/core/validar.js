'use strict';
// Validación y saneamiento de entradas. Cada función devuelve el valor limpio o lanza un error 400.
const { invalido } = require('./errores');

// Caracteres de control y marcas bidireccionales no tienen lugar en nombres ni notas.
const CONTROL = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

function texto(valor, campo, { min = 1, max = 120, opcional = false } = {}) {
  if (valor === undefined || valor === null || valor === '') {
    if (opcional) return null;
    throw invalido(`El campo «${campo}» es obligatorio.`);
  }
  if (typeof valor !== 'string') throw invalido(`El campo «${campo}» debe ser texto.`);
  const limpio = valor.replace(CONTROL, '').trim().replace(/\s+/g, ' ');
  if (limpio.length < min) throw invalido(`El campo «${campo}» es muy corto (mínimo ${min}).`);
  if (limpio.length > max) throw invalido(`El campo «${campo}» es muy largo (máximo ${max}).`);
  return limpio;
}

function entero(valor, campo, { min = 0, max = 1000000000 } = {}) {
  const n = typeof valor === 'string' && /^-?\d+$/.test(valor.trim()) ? Number(valor) : valor;
  if (typeof n !== 'number' || !Number.isInteger(n)) throw invalido(`El campo «${campo}» debe ser un número entero.`);
  if (n < min || n > max) throw invalido(`El campo «${campo}» debe estar entre ${min} y ${max}.`);
  return n;
}

function decimal(valor, campo, { min = 0, max = 1000 } = {}) {
  const n = typeof valor === 'string' && /^-?\d+(\.\d+)?$/.test(valor.trim()) ? Number(valor) : valor;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw invalido(`El campo «${campo}» debe ser un número.`);
  if (n < min || n > max) throw invalido(`El campo «${campo}» debe estar entre ${min} y ${max}.`);
  return Math.round(n * 100) / 100;
}

function idDeRuta(valor, campo = 'id') {
  if (typeof valor !== 'string' || !/^\d{1,12}$/.test(valor)) throw invalido(`El identificador «${campo}» no es válido.`);
  return Number(valor);
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
function email(valor, campo = 'correo') {
  const t = texto(valor, campo, { max: 254 }).toLowerCase();
  if (!EMAIL.test(t)) throw invalido(`El campo «${campo}» no es un correo válido.`);
  return t;
}

// Política de clave: largo mínimo 10, con letras y números. Máximo 72 por el límite de bcrypt.
function clave(valor, campo = 'clave') {
  if (typeof valor !== 'string') throw invalido(`El campo «${campo}» es obligatorio.`);
  if (valor.length < 10) throw invalido('La clave debe tener al menos 10 caracteres.');
  if (valor.length > 72) throw invalido('La clave no puede superar los 72 caracteres.');
  if (!/[A-Za-z]/.test(valor) || !/\d/.test(valor)) throw invalido('La clave debe combinar letras y números.');
  return valor;
}

function enumerado(valor, campo, permitidos) {
  if (!permitidos.includes(valor)) throw invalido(`El campo «${campo}» debe ser uno de: ${permitidos.join(', ')}.`);
  return valor;
}

// Solo deja pasar los campos esperados: ignora cualquier otro (por ejemplo, un negocio_id enviado por el cliente).
function soloCampos(cuerpo, permitidos) {
  if (cuerpo === null || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) throw invalido('El cuerpo de la solicitud debe ser un objeto JSON.');
  const salida = {};
  for (const k of permitidos) if (Object.prototype.hasOwnProperty.call(cuerpo, k)) salida[k] = cuerpo[k];
  return salida;
}

module.exports = { texto, entero, decimal, idDeRuta, email, clave, enumerado, soloCampos };
