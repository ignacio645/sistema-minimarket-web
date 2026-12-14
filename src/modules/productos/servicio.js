'use strict';
const repo = require('./repo');
const v = require('../../core/validar');
const { calcularPrecio } = require('../../core/precio');
const { noEncontrado, conflicto, invalido } = require('../../core/errores');
const auditoria = require('../auditoria/repo');
const movimientos = require('../movimientos/servicio');
const { obtener } = require('../../db/conexion');

// Proyección por rol: el vendedor NUNCA recibe costo ni margen.
function paraVendedor(p) {
  return { id: p.id, codigo: p.codigo, nombre: p.nombre, categoria: p.categoria, stock: p.stock, precio_venta: p.precio_venta, stock_bajo: p.stock <= p.stock_minimo };
}
function paraDueno(p) {
  return { ...p, activo: p.activo === 1, stock_bajo: p.stock <= p.stock_minimo };
}
const proyectar = (rol) => (rol === 'DUENO' ? paraDueno : paraVendedor);

function listar(auth, query) {
  const q = typeof query.q === 'string' ? v.texto(query.q, 'q', { max: 60, opcional: true }) : null;
  const dueno = auth.rol === 'DUENO';
  const lista = repo.listar(auth.negocioId, {
    q,
    soloActivos: dueno ? query.inactivos !== '1' : true,
    soloBajo: query.bajo === '1'
  });
  return lista.map(proyectar(auth.rol));
}

function obtenerUno(auth, idTexto) {
  const p = repo.obtenerUno(auth.negocioId, v.idDeRuta(idTexto));
  if (!p || (auth.rol !== 'DUENO' && p.activo !== 1)) throw noEncontrado('Producto no encontrado.');
  return proyectar(auth.rol)(p);
}

function crear(auth, cuerpo, ctx) {
  const d = v.soloCampos(cuerpo, ['codigo', 'nombre', 'categoria', 'stock_inicial', 'stock_minimo', 'costo', 'margen_pct']);
  const codigo = v.texto(d.codigo, 'codigo', { max: 32 });
  if (!/^[A-Za-z0-9._-]+$/.test(codigo)) throw invalido('El código solo admite letras, números, punto, guion y guion bajo.');
  const datos = {
    codigo,
    nombre: v.texto(d.nombre, 'nombre', { min: 2, max: 120 }),
    categoria: v.texto(d.categoria, 'categoria', { max: 60, opcional: true }),
    stock_minimo: v.entero(d.stock_minimo ?? 0, 'stock_minimo', { max: 1000000 }),
    costo: v.entero(d.costo, 'costo', { min: 1, max: 100000000 }),
    margen_pct: v.decimal(d.margen_pct, 'margen_pct', { min: 0, max: 500 })
  };
  const stockInicial = v.entero(d.stock_inicial ?? 0, 'stock_inicial', { max: 1000000 });
  datos.precio_venta = calcularPrecio(datos.costo, datos.margen_pct);
  if (repo.existeCodigo(auth.negocioId, codigo)) throw conflicto('Ya existe un producto con ese código.', 'codigo_duplicado');

  const ahora = new Date().toISOString();
  const db = obtener();
  const id = db.transaction(() => {
    const nuevo = repo.crear(auth.negocioId, datos, ahora);
    if (stockInicial > 0) {
      movimientos.registrarDentro(db, { negocioId: auth.negocioId, usuarioId: auth.usuarioId, productoId: nuevo, tipo: 'ENTRADA', cantidad: stockInicial, nota: 'Stock inicial', ahora });
    }
    return nuevo;
  })();
  auditoria.registrar({ negocioId: auth.negocioId, usuarioId: auth.usuarioId, evento: 'producto_creado', detalle: `${codigo} ${datos.nombre}`, ip: ctx.ip });
  return paraDueno(repo.obtenerUno(auth.negocioId, id));
}

function actualizar(auth, idTexto, cuerpo, ctx) {
  const id = v.idDeRuta(idTexto);
  const actual = repo.obtenerUno(auth.negocioId, id);
  if (!actual) throw noEncontrado('Producto no encontrado.');
  const d = v.soloCampos(cuerpo, ['nombre', 'categoria', 'stock_minimo', 'activo']);
  const nuevo = {
    nombre: d.nombre !== undefined ? v.texto(d.nombre, 'nombre', { min: 2, max: 120 }) : actual.nombre,
    categoria: d.categoria !== undefined ? v.texto(d.categoria, 'categoria', { max: 60, opcional: true }) : actual.categoria,
    stock_minimo: d.stock_minimo !== undefined ? v.entero(d.stock_minimo, 'stock_minimo', { max: 1000000 }) : actual.stock_minimo,
    activo: d.activo !== undefined ? (typeof d.activo === 'boolean' ? (d.activo ? 1 : 0) : (() => { throw invalido('El campo «activo» debe ser verdadero o falso.'); })()) : actual.activo
  };
  repo.actualizar(auth.negocioId, id, nuevo, new Date().toISOString());
  auditoria.registrar({ negocioId: auth.negocioId, usuarioId: auth.usuarioId, evento: 'producto_editado', detalle: `${actual.codigo}`, ip: ctx.ip });
  return paraDueno(repo.obtenerUno(auth.negocioId, id));
}

module.exports = { listar, obtenerUno, crear, actualizar };
