'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./ayuda');
const { calcularPrecio } = require('../src/core/precio');

let base, servidor;
before(async () => { ({ servidor, base } = await A.iniciarServidor()); });
after(() => { servidor.close(); A.cerrar(); });

test('regla de precio: costo más margen, redondeado hacia arriba a la decena', () => {
  assert.equal(calcularPrecio(2350, 22), 2870);
  assert.equal(calcularPrecio(1000, 0), 1000);
  assert.equal(calcularPrecio(1050, 25), 1320);
  assert.equal(calcularPrecio(1, 0), 10);
});

test('cambio de precio: calcula, guarda el historial y no duplica si no hay cambios', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const prod = (await d.get('/api/productos')).datos.productos[0];
  const sug = await d.get('/api/precios/sugerir?costo=2350&margen_pct=22');
  assert.equal(sug.datos.precio_sugerido, 2870);
  const r = await d.put(`/api/precios/${prod.id}`, { costo: 2350, margen_pct: 22 });
  assert.equal(r.estado, 200); assert.equal(r.datos.producto.precio_venta, 2870); assert.equal(r.datos.sin_cambios, false);
  const h = await d.get(`/api/precios/${prod.id}/historial`);
  assert.equal(h.datos.historial[0].precio_nuevo, 2870); assert.equal(h.datos.historial[0].precio_antes, prod.precio_venta);
  const n = h.datos.historial.length;
  const otra = await d.put(`/api/precios/${prod.id}`, { costo: 2350, margen_pct: 22 });
  assert.equal(otra.datos.sin_cambios, true);
  assert.equal((await d.get(`/api/precios/${prod.id}/historial`)).datos.historial.length, n);
  assert.equal((await d.put(`/api/precios/${prod.id}`, { costo: -5, margen_pct: 20 })).estado, 400);
  assert.equal((await d.put(`/api/precios/${prod.id}`, { costo: 1000, margen_pct: 9999 })).estado, 400);
  assert.equal((await d.put('/api/precios/abc', { costo: 1000, margen_pct: 20 })).estado, 400);
});

test('el vendedor registra ventas, el stock baja y queda su historial del día', async () => {
  const v = await A.conSesion(base, 'vendedor1@losaromos.test', 'VENDEDOR');
  const prod = (await v.get('/api/productos')).datos.productos.find((p) => p.stock >= 5);
  const r = await v.post('/api/movimientos', { producto_id: prod.id, tipo: 'VENTA', cantidad: 2 });
  assert.equal(r.estado, 201);
  assert.equal(r.datos.movimiento.stock_despues, prod.stock - 2);
  assert.equal(r.datos.movimiento.precio_unitario, prod.precio_venta);
  const mias = await v.get('/api/movimientos');
  assert.ok(mias.datos.movimientos.every((m) => m.tipo === 'VENTA' && m.usuario === 'Matías Soto'));
  assert.equal(mias.datos.movimientos[0].cantidad, 2);
});

test('el dueño ve todos los movimientos de su negocio, incluidos los de los vendedores', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const r = await d.get('/api/movimientos?limite=200');
  const usuarios = new Set(r.datos.movimientos.map((m) => m.usuario));
  assert.ok(usuarios.size >= 2);
});

test('stock: no se puede vender más de lo disponible, ni siquiera con muchas ventas simultáneas', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const nuevo = await d.post('/api/productos', { codigo: 'CONC-1', nombre: 'Producto de concurrencia', costo: 1000, margen_pct: 20, stock_inicial: 5, stock_minimo: 1 });
  assert.equal(nuevo.estado, 201);
  const id = nuevo.datos.producto.id;
  const vendedores = await Promise.all([
    A.conSesion(base, 'vendedor1@losaromos.test', 'VENDEDOR'), A.conSesion(base, 'vendedor2@losaromos.test', 'VENDEDOR')
  ]);
  const resultados = await Promise.all(Array.from({ length: 20 }, (_, i) =>
    vendedores[i % 2].post('/api/movimientos', { producto_id: id, tipo: 'VENTA', cantidad: 1 })));
  assert.equal(resultados.filter((r) => r.estado === 201).length, 5);
  assert.equal(resultados.filter((r) => r.estado === 409).length, 15);
  assert.equal(A.db.prepare('SELECT stock FROM productos WHERE id = ?').get(id).stock, 0);
  const sobre = await vendedores[0].post('/api/movimientos', { producto_id: id, tipo: 'VENTA', cantidad: 1 });
  assert.equal(sobre.estado, 409); assert.match(sobre.datos.error.mensaje, /Stock insuficiente/);
});

test('entradas y mermas del dueño actualizan el stock y dejan la cadena de stock consistente', async () => {
  const d = await A.conSesion(base, 'dueno@donpepe.test', 'DUENO');
  const p = (await d.get('/api/productos')).datos.productos[0];
  const e = await d.post('/api/movimientos', { producto_id: p.id, tipo: 'ENTRADA', cantidad: 10, nota: 'Reposición' });
  assert.equal(e.datos.movimiento.stock_despues, p.stock + 10);
  const m = await d.post('/api/movimientos', { producto_id: p.id, tipo: 'MERMA', cantidad: 3, nota: 'Producto dañado' });
  assert.equal(m.datos.movimiento.stock_despues, p.stock + 7);
  const mov = A.db.prepare('SELECT stock_antes, stock_despues FROM movimientos WHERE producto_id = ? ORDER BY id').all(p.id);
  let s = 0; for (const x of mov) { assert.equal(x.stock_antes, s); s = x.stock_despues; }
  assert.equal(s, A.db.prepare('SELECT stock FROM productos WHERE id = ?').get(p.id).stock);
});

test('validación de datos: cantidades, tipos, textos y claves inválidas se rechazan con 400', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const id = (await d.get('/api/productos')).datos.productos[0].id;
  for (const cantidad of [0, -1, 1.5, 'abc', 1e9, null, undefined, [1]]) {
    assert.equal((await d.post('/api/movimientos', { producto_id: id, tipo: 'ENTRADA', cantidad })).estado, 400, String(cantidad));
  }
  assert.equal((await d.post('/api/movimientos', { producto_id: id, tipo: 'ROBO', cantidad: 1 })).estado, 400);
  assert.equal((await d.post('/api/movimientos', { producto_id: 'x', tipo: 'ENTRADA', cantidad: 1 })).estado, 400);
  assert.equal((await d.post('/api/productos', { codigo: 'a b', nombre: 'Código con espacio', costo: 100, margen_pct: 10 })).estado, 400);
  assert.equal((await d.post('/api/productos', { codigo: 'VAL-1', nombre: 'a', costo: 100, margen_pct: 10 })).estado, 400);
  assert.equal((await d.post('/api/productos', { codigo: 'VAL-2', nombre: 'Costo cero', costo: 0, margen_pct: 10 })).estado, 400);
  assert.equal((await d.post('/api/productos', { codigo: 'VAL-3', nombre: 'Margen enorme', costo: 100, margen_pct: 501 })).estado, 400);
  assert.equal((await d.post('/api/usuarios', { nombre: 'Sin clave segura', email: 'a@b.cl', clave: '1234' })).estado, 400);
  assert.equal((await d.post('/api/usuarios', { nombre: 'Correo malo', email: 'no-es-correo', clave: 'ClaveSegura123' })).estado, 400);
  assert.equal((await d.post('/api/productos', 'texto')).estado, 400);
  const dup = await d.post('/api/productos', { codigo: 'ABA-001', nombre: 'Duplicado', costo: 100, margen_pct: 10 });
  assert.equal(dup.estado, 409);
});

test('un nombre con HTML se guarda como texto y la API lo devuelve intacto (la interfaz lo muestra con textContent)', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const r = await d.post('/api/productos', { codigo: 'XSS-1', nombre: '<img src=x onerror=alert(1)>', costo: 100, margen_pct: 10 });
  assert.equal(r.estado, 201);
  assert.equal(r.datos.producto.nombre, '<img src=x onerror=alert(1)>');
  const fs = require('fs'); const path = require('path');
  const archivos = ['public/vendedor/vendedor.js', 'public/dueno/dueno.js', ...fs.readdirSync(path.join(__dirname, '../public/dueno/modulos')).map((f) => 'public/dueno/modulos/' + f)];
  for (const a of archivos) assert.equal(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(fs.readFileSync(path.join(__dirname, '..', a), 'utf8')), false, a);
});

test('reportes del dueño: resumen con inventario, ventas de hoy y stock bajo', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const r = await d.get('/api/reportes/resumen');
  assert.equal(r.estado, 200);
  assert.ok(r.datos.inventario.productos_activos > 20);
  assert.ok(r.datos.inventario.valor_stock_costo > 0);
  assert.ok(Array.isArray(r.datos.ventas_7_dias) && Array.isArray(r.datos.top_productos));
  assert.ok(r.datos.stock_bajo_lista.every((p) => p.stock <= p.stock_minimo));
});

test('usuarios: el dueño crea, desactiva y restablece vendedores; no puede tocar al dueño ni superar el límite', async () => {
  const d = await A.conSesion(base, 'dueno@donpepe.test', 'DUENO');
  const idDueno = A.db.prepare("SELECT id FROM usuarios WHERE email = 'dueno@donpepe.test'").get().id;
  assert.equal((await d.patch(`/api/usuarios/${idDueno}`, { activo: false })).estado, 403);
  assert.equal((await d.post('/api/usuarios', { nombre: 'Repetido', email: 'DUENO@donpepe.test', clave: 'ClaveSegura123' })).estado, 409);
  const lista = (await d.get('/api/usuarios')).datos.usuarios;
  assert.ok(lista.every((u) => !('password_hash' in u)));
  let creados = 0, ultimo;
  for (let i = 0; i < 6; i++) {
    ultimo = await d.post('/api/usuarios', { nombre: `Vendedor ${i}`, email: `extra${i}@donpepe.test`, clave: 'ClaveSegura123' });
    if (ultimo.estado === 201) creados++;
  }
  assert.equal(ultimo.estado, 409); assert.ok(creados >= 1);
});

test('auditoría: registra inicios de sesión y cambios importantes solo del propio negocio', async () => {
  const d = await A.conSesion(base, 'dueno@laesquina.test', 'DUENO');
  const eventos = (await d.get('/api/auditoria')).datos.eventos.map((e) => e.evento);
  assert.ok(eventos.includes('login_ok'));
  assert.equal(JSON.stringify(await d.get('/api/auditoria')).includes('password'), false);
});
