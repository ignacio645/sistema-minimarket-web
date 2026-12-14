'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./ayuda');

let base, servidor;
before(async () => { ({ servidor, base } = await A.iniciarServidor()); });
after(() => { servidor.close(); A.cerrar(); });

test('login: credenciales incorrectas devuelven un mensaje genérico (no revela si el correo existe)', async () => {
  const a = await new A.Cliente(base).entrar('dueno@losaromos.test', 'ClaveMala123', 'DUENO');
  const b = await new A.Cliente(base).entrar('noexiste@losaromos.test', 'ClaveMala123', 'DUENO');
  assert.equal(a.estado, 401); assert.equal(b.estado, 401);
  assert.equal(a.datos.error.mensaje, b.datos.error.mensaje);
});

test('login: la cookie de sesión es HttpOnly y SameSite=Strict', async () => {
  const c = new A.Cliente(base);
  const r = await c.entrar('dueno@losaromos.test', A.CLAVE_DUENO, 'DUENO');
  assert.equal(r.estado, 200);
  const sc = r.cabeceras.getSetCookie().find((x) => x.startsWith('sid='));
  assert.match(sc, /HttpOnly/i); assert.match(sc, /SameSite=Strict/i);
  assert.equal(r.datos.usuario.rol, 'DUENO');
});

test('login: el acceso elegido debe coincidir con el rol real (un vendedor no entra como Dueño)', async () => {
  const r = await new A.Cliente(base).entrar('vendedor1@losaromos.test', A.CLAVE_VENDEDOR, 'DUENO');
  assert.equal(r.estado, 401);
  const r2 = await new A.Cliente(base).entrar('dueno@losaromos.test', A.CLAVE_DUENO, 'VENDEDOR');
  assert.equal(r2.estado, 401);
});

test('login: tras 5 fallos la cuenta se bloquea aunque luego se use la clave correcta', async () => {
  const email = 'vendedor2@laesquina.test';
  for (let i = 0; i < 5; i++) assert.equal((await new A.Cliente(base).entrar(email, 'Incorrecta123', 'VENDEDOR')).estado, 401);
  const r = await new A.Cliente(base).entrar(email, A.CLAVE_VENDEDOR, 'VENDEDOR');
  assert.equal(r.estado, 401);
});

test('sin sesión no se accede a la API ni a las páginas internas', async () => {
  const c = new A.Cliente(base);
  for (const ruta of ['/api/productos', '/api/movimientos', '/api/reportes/resumen', '/api/usuarios', '/api/auditoria', '/api/auth/yo']) {
    assert.equal((await c.get(ruta)).estado, 401, ruta);
  }
  for (const ruta of ['/dueno/', '/vendedor/', '/dueno/dueno.js']) {
    const r = await c.get(ruta);
    assert.equal(r.estado, 302, ruta); assert.equal(r.cabeceras.get('location'), '/');
  }
  assert.equal((await c.get('/')).estado, 200);
});

test('roles separados: el vendedor no accede a funciones ni páginas del dueño', async () => {
  const v = await A.conSesion(base, 'vendedor1@losaromos.test', 'VENDEDOR');
  for (const ruta of ['/api/reportes/resumen', '/api/usuarios', '/api/auditoria', '/api/precios/sugerir?costo=1000&margen_pct=20']) {
    assert.equal((await v.get(ruta)).estado, 403, ruta);
  }
  assert.equal((await v.post('/api/productos', { codigo: 'X-1', nombre: 'Prueba', costo: 100, margen_pct: 10 })).estado, 403);
  assert.equal((await v.put('/api/precios/1', { costo: 100, margen_pct: 10 })).estado, 403);
  assert.equal((await v.post('/api/usuarios', { nombre: 'Hack', email: 'h@x.cl', clave: 'ClaveSegura123' })).estado, 403);
  assert.equal((await v.post('/api/movimientos', { producto_id: 1, tipo: 'ENTRADA', cantidad: 10 })).estado, 403);
  assert.equal((await v.post('/api/movimientos', { producto_id: 1, tipo: 'MERMA', cantidad: 1 })).estado, 403);
  const pag = await v.get('/dueno/');
  assert.equal(pag.estado, 302);
  assert.equal((await v.get('/vendedor/')).estado, 200);
});

test('el dueño no entra a la página del vendedor y viceversa', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  assert.equal((await d.get('/dueno/')).estado, 200);
  assert.equal((await d.get('/vendedor/')).estado, 302);
});

test('el vendedor jamás recibe costo ni margen', async () => {
  const v = await A.conSesion(base, 'vendedor1@losaromos.test', 'VENDEDOR');
  const r = await v.get('/api/productos');
  assert.equal(r.estado, 200);
  assert.ok(r.datos.productos.length > 0);
  for (const p of r.datos.productos) {
    assert.equal('costo' in p, false); assert.equal('margen_pct' in p, false); assert.equal('stock_minimo' in p, false);
  }
  const uno = await v.get(`/api/productos/${r.datos.productos[0].id}`);
  assert.equal('costo' in uno.datos.producto, false);
});

test('aislamiento entre minimarkets: no se ve ni se modifica información de otro negocio', async () => {
  const dA = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const vA = await A.conSesion(base, 'vendedor1@losaromos.test', 'VENDEDOR');
  const negA = A.db.prepare("SELECT id FROM negocios WHERE nombre = 'Minimarket Los Aromos'").get().id;
  const ajeno = A.db.prepare('SELECT id FROM productos WHERE negocio_id <> ? LIMIT 1').get(negA).id;
  const ajenoUsuario = A.db.prepare("SELECT id FROM usuarios WHERE negocio_id <> ? AND rol = 'VENDEDOR' LIMIT 1").get(negA).id;

  const lista = await dA.get('/api/productos?inactivos=1');
  const idsPropios = new Set(A.db.prepare('SELECT id FROM productos WHERE negocio_id = ?').all(negA).map((p) => p.id));
  assert.ok(lista.datos.productos.length > 0);
  for (const p of lista.datos.productos) assert.ok(idsPropios.has(p.id));

  assert.equal((await dA.get(`/api/productos/${ajeno}`)).estado, 404);
  assert.equal((await vA.get(`/api/productos/${ajeno}`)).estado, 404);
  assert.equal((await dA.patch(`/api/productos/${ajeno}`, { nombre: 'Robado' })).estado, 404);
  assert.equal((await dA.put(`/api/precios/${ajeno}`, { costo: 1, margen_pct: 1 })).estado, 404);
  assert.equal((await dA.get(`/api/precios/${ajeno}/historial`)).estado, 404);
  assert.equal((await dA.post('/api/movimientos', { producto_id: ajeno, tipo: 'ENTRADA', cantidad: 5 })).estado, 404);
  assert.equal((await vA.post('/api/movimientos', { producto_id: ajeno, tipo: 'VENTA', cantidad: 1 })).estado, 404);
  assert.equal((await dA.patch(`/api/usuarios/${ajenoUsuario}`, { activo: false })).estado, 404);
  assert.equal((await dA.post(`/api/usuarios/${ajenoUsuario}/clave`, { clave: 'OtraClave12345' })).estado, 404);
  const mov = await dA.get('/api/movimientos?limite=200');
  for (const m of mov.datos.movimientos) assert.ok(A.db.prepare('SELECT negocio_id FROM movimientos WHERE id = ?').get(m.id).negocio_id === negA);
  const aud = await dA.get('/api/auditoria');
  for (const e of aud.datos.eventos) assert.equal(A.db.prepare('SELECT negocio_id FROM auditoria WHERE id = ?').get(e.id).negocio_id, negA);
});

test('un negocio_id enviado por el cliente se ignora: manda siempre el de la sesión', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const negA = A.db.prepare("SELECT id FROM negocios WHERE nombre = 'Minimarket Los Aromos'").get().id;
  const otro = A.db.prepare('SELECT id FROM negocios WHERE id <> ? LIMIT 1').get(negA).id;
  const r = await d.post('/api/usuarios', { nombre: 'Vendedora Nueva', email: 'nueva@losaromos.test', clave: 'ClaveSegura123', negocio_id: otro, rol: 'DUENO' });
  assert.equal(r.estado, 201);
  const u = A.db.prepare('SELECT negocio_id, rol FROM usuarios WHERE email = ?').get('nueva@losaromos.test');
  assert.equal(u.negocio_id, negA); assert.equal(u.rol, 'VENDEDOR');
  const p = await d.post('/api/productos', { codigo: 'TST-NEG', nombre: 'Producto de prueba', costo: 500, margen_pct: 20, negocio_id: otro });
  assert.equal(p.estado, 201);
  assert.equal(A.db.prepare('SELECT negocio_id FROM productos WHERE codigo = ? ORDER BY id DESC').get('TST-NEG').negocio_id, negA);
});

test('CSRF: sin token, con token falso o desde otro origen se rechaza', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const cuerpo = { codigo: 'CSRF-1', nombre: 'Producto CSRF', costo: 500, margen_pct: 20 };
  assert.equal((await d.post('/api/productos', cuerpo, { csrf: false })).estado, 403);
  assert.equal((await d.post('/api/productos', cuerpo, { cabeceras: { 'X-CSRF-Token': 'falso' } })).estado, 403);
  assert.equal((await d.post('/api/productos', cuerpo, { cabeceras: { Origin: 'http://sitio-malo.test' } })).estado, 403);
  assert.equal((await d.post('/api/productos', cuerpo)).estado, 201);
});

test('sesión: cerrar sesión invalida la cookie; una sesión inactiva caduca; un usuario desactivado pierde el acceso', async () => {
  const c = await A.conSesion(base, 'vendedor2@losaromos.test', 'VENDEDOR');
  assert.equal((await c.get('/api/auth/yo')).estado, 200);
  const cookieVieja = c.cookie;
  assert.equal((await c.post('/api/auth/logout', {})).estado, 200);
  const reuso = new A.Cliente(base); reuso.cookie = cookieVieja;
  assert.equal((await reuso.get('/api/auth/yo')).estado, 401);

  const i = await A.conSesion(base, 'vendedor1@donpepe.test', 'VENDEDOR');
  A.db.prepare("UPDATE sesiones SET ultimo_uso = '2000-01-01T00:00:00.000Z' WHERE usuario_id = (SELECT id FROM usuarios WHERE email = 'vendedor1@donpepe.test')").run();
  assert.equal((await i.get('/api/auth/yo')).estado, 401);

  const d = await A.conSesion(base, 'dueno@donpepe.test', 'DUENO');
  const v = await A.conSesion(base, 'vendedor2@donpepe.test', 'VENDEDOR');
  const idV = A.db.prepare("SELECT id FROM usuarios WHERE email = 'vendedor2@donpepe.test'").get().id;
  assert.equal((await d.patch(`/api/usuarios/${idV}`, { activo: false })).estado, 200);
  assert.equal((await v.get('/api/productos')).estado, 401);
});

test('cambiar la clave cierra las sesiones y la clave nueva funciona', async () => {
  const d = await A.conSesion(base, 'dueno@laesquina.test', 'DUENO');
  const crear = await d.post('/api/usuarios', { nombre: 'Vendedor Temporal', email: 'temporal@laesquina.test', clave: 'ClaveInicial123' });
  assert.equal(crear.estado, 201);
  const v = new A.Cliente(base);
  assert.equal((await v.entrar('temporal@laesquina.test', 'ClaveInicial123', 'VENDEDOR')).estado, 200);
  assert.equal((await v.post('/api/auth/cambiar-clave', { clave_actual: 'ClaveInicial123', clave_nueva: 'corta' })).estado, 400);
  assert.equal((await v.post('/api/auth/cambiar-clave', { clave_actual: 'incorrecta99', clave_nueva: 'ClaveNueva12345' })).estado, 401);
  assert.equal((await v.post('/api/auth/cambiar-clave', { clave_actual: 'ClaveInicial123', clave_nueva: 'ClaveNueva12345' })).estado, 200);
  assert.equal((await v.get('/api/auth/yo')).estado, 401);
  assert.equal((await new A.Cliente(base).entrar('temporal@laesquina.test', 'ClaveInicial123', 'VENDEDOR')).estado, 401);
  assert.equal((await new A.Cliente(base).entrar('temporal@laesquina.test', 'ClaveNueva12345', 'VENDEDOR')).estado, 200);
});

test('las claves se guardan con hash bcrypt, nunca en texto plano', () => {
  const filas = A.db.prepare('SELECT password_hash FROM usuarios').all();
  assert.ok(filas.length >= 9);
  for (const f of filas) { assert.match(f.password_hash, /^\$2[aby]\$\d{2}\$/); assert.equal(f.password_hash.includes('Clave'), false); }
});

test('cabeceras de seguridad presentes y sin x-powered-by', async () => {
  const r = await new A.Cliente(base).get('/');
  const csp = r.cabeceras.get('content-security-policy');
  assert.match(csp, /default-src 'self'/); assert.match(csp, /script-src 'self'/); assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(r.cabeceras.get('x-content-type-options'), 'nosniff');
  assert.equal(r.cabeceras.get('x-powered-by'), null);
  const api = await new A.Cliente(base).get('/api/salud');
  assert.equal(api.estado, 200); assert.equal(api.cabeceras.get('cache-control'), 'no-store');
});

test('entradas maliciosas: inyección SQL, JSON roto y cuerpos enormes no rompen nada', async () => {
  const d = await A.conSesion(base, 'dueno@losaromos.test', 'DUENO');
  const antes = A.db.prepare('SELECT COUNT(*) n FROM productos').get().n;
  const r = await d.get("/api/productos?q=" + encodeURIComponent("' OR '1'='1'; DROP TABLE productos;--"));
  assert.equal(r.estado, 200); assert.equal(r.datos.productos.length, 0);
  assert.equal(A.db.prepare('SELECT COUNT(*) n FROM productos').get().n, antes);
  const login = await new A.Cliente(base).entrar("' OR 1=1 --", "' OR 1=1 --", 'DUENO');
  assert.equal(login.estado, 401);
  assert.equal((await d.pedir('POST', '/api/productos', '{"codigo":', { crudo: true, cabeceras: { 'Content-Type': 'application/json' } })).estado, 400);
  assert.equal((await d.post('/api/productos', { codigo: 'X'.repeat(20000), nombre: 'a' })).estado, 413);
  const comodin = await d.get('/api/productos?q=' + encodeURIComponent('%'));
  assert.equal(comodin.datos.productos.length, 0);
});
