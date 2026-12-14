'use strict';
const bcrypt = require('bcryptjs');
const config = require('../../config');
const v = require('../../core/validar');
const { noEncontrado, conflicto, prohibido } = require('../../core/errores');
const repo = require('./repo');
const authRepo = require('../auth/repo');
const auditoria = require('../auditoria/repo');

const MAX_VENDEDORES = 5; // negocios de barrio: típicamente 1 o 2 vendedores más el dueño

const listar = (auth) => repo.listar(auth.negocioId).map((u) => ({ ...u, activo: u.activo === 1 }));

async function crearVendedor(auth, cuerpo, ctx) {
  const d = v.soloCampos(cuerpo, ['nombre', 'email', 'clave']);
  const nombre = v.texto(d.nombre, 'nombre', { min: 2, max: 80 });
  const email = v.email(d.email);
  const clave = v.clave(d.clave);
  if (repo.existeEmail(email)) throw conflicto('Ese correo ya está registrado.', 'correo_duplicado');
  if (repo.contarVendedores(auth.negocioId) >= MAX_VENDEDORES) throw conflicto(`Se alcanzó el máximo de ${MAX_VENDEDORES} vendedores activos.`, 'limite_vendedores');
  const hash = await bcrypt.hash(clave, config.bcryptCosto);
  const id = repo.crear(auth.negocioId, nombre, email, hash);
  auditoria.registrar({ negocioId: auth.negocioId, usuarioId: auth.usuarioId, evento: 'vendedor_creado', detalle: email, ip: ctx.ip });
  return { id, nombre, email, rol: 'VENDEDOR', activo: true };
}

function vendedorObjetivo(auth, idTexto) {
  const u = repo.obtenerUno(auth.negocioId, v.idDeRuta(idTexto));
  if (!u) throw noEncontrado('Usuario no encontrado.');
  if (u.rol !== 'VENDEDOR') throw prohibido('Solo se pueden administrar cuentas de vendedor.');
  return u;
}

function actualizar(auth, idTexto, cuerpo, ctx) {
  const u = vendedorObjetivo(auth, idTexto);
  const d = v.soloCampos(cuerpo, ['nombre', 'activo']);
  const nombre = d.nombre !== undefined ? v.texto(d.nombre, 'nombre', { min: 2, max: 80 }) : u.nombre;
  const activo = d.activo !== undefined ? (typeof d.activo === 'boolean' ? (d.activo ? 1 : 0) : (() => { throw require('../../core/errores').invalido('El campo «activo» debe ser verdadero o falso.'); })()) : u.activo;
  if (activo === 1 && u.activo === 0 && repo.contarVendedores(auth.negocioId) >= MAX_VENDEDORES) {
    throw conflicto(`Se alcanzó el máximo de ${MAX_VENDEDORES} vendedores activos.`, 'limite_vendedores');
  }
  repo.actualizar(auth.negocioId, u.id, nombre, activo);
  if (activo === 0) authRepo.borrarSesionesDeUsuario(u.id);
  auditoria.registrar({ negocioId: auth.negocioId, usuarioId: auth.usuarioId, evento: activo ? 'vendedor_activado' : 'vendedor_desactivado', detalle: u.email, ip: ctx.ip });
  return { id: u.id, nombre, email: u.email, rol: u.rol, activo: activo === 1 };
}

async function restablecerClave(auth, idTexto, cuerpo, ctx) {
  const u = vendedorObjetivo(auth, idTexto);
  const d = v.soloCampos(cuerpo, ['clave']);
  const clave = v.clave(d.clave);
  repo.cambiarHash(auth.negocioId, u.id, await bcrypt.hash(clave, config.bcryptCosto));
  authRepo.borrarSesionesDeUsuario(u.id);
  auditoria.registrar({ negocioId: auth.negocioId, usuarioId: auth.usuarioId, evento: 'clave_restablecida', detalle: u.email, ip: ctx.ip });
}

module.exports = { listar, crearVendedor, actualizar, restablecerClave };
