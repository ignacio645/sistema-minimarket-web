'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const A = require('./ayuda');

test('seed: 3 minimarkets, cada uno con 1 dueño, 2 vendedores y productos con historial de 14 días', () => {
  assert.equal(A.db.prepare('SELECT COUNT(*) n FROM negocios').get().n, 3);
  const por = A.db.prepare("SELECT negocio_id, SUM(rol='DUENO') d, SUM(rol='VENDEDOR') v FROM usuarios GROUP BY negocio_id").all();
  assert.equal(por.length, 3);
  for (const f of por) { assert.equal(f.d, 1); assert.equal(f.v, 2); }
  for (const n of A.db.prepare('SELECT id FROM negocios').all()) {
    assert.ok(A.db.prepare('SELECT COUNT(*) n FROM productos WHERE negocio_id = ?').get(n.id).n >= 20);
    assert.ok(A.db.prepare('SELECT COUNT(*) n FROM movimientos WHERE negocio_id = ?').get(n.id).n > 300);
  }
});

test('seed: el stock de cada producto coincide con la cadena de sus movimientos y nunca es negativo', () => {
  for (const p of A.db.prepare('SELECT id, stock FROM productos').all()) {
    let s = 0;
    for (const m of A.db.prepare('SELECT stock_antes, stock_despues FROM movimientos WHERE producto_id = ? ORDER BY creado_en, id').all(p.id)) {
      assert.equal(m.stock_antes, s); assert.ok(m.stock_despues >= 0); s = m.stock_despues;
    }
    assert.equal(s, p.stock);
  }
});

test('base de datos: las claves foráneas compuestas impiden mezclar negocios', () => {
  const a = A.db.prepare('SELECT id, negocio_id FROM productos LIMIT 1').get();
  const otroNegocio = A.db.prepare('SELECT id FROM negocios WHERE id <> ? LIMIT 1').get(a.negocio_id).id;
  const usuarioOtro = A.db.prepare('SELECT id FROM usuarios WHERE negocio_id = ? LIMIT 1').get(otroNegocio).id;
  assert.throws(() => A.db.prepare(
    "INSERT INTO movimientos (negocio_id, producto_id, usuario_id, tipo, cantidad, stock_antes, stock_despues, creado_en) VALUES (?,?,?,'ENTRADA',1,0,1,?)"
  ).run(otroNegocio, a.id, usuarioOtro, new Date().toISOString()), /FOREIGN KEY/);
  assert.throws(() => A.db.prepare('UPDATE productos SET stock = -1 WHERE id = ?').run(a.id), /CHECK/);
});

test('migraciones: la versión del esquema queda registrada', () => {
  assert.ok(A.db.pragma('user_version', { simple: true }) >= 1);
});
