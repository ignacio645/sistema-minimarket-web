'use strict';
// Carga de datos predefinidos (seed): crea varios minimarkets de ejemplo, cada uno con su Dueño, sus Vendedores,
// productos, historial de precios y 14 días de movimientos. Es determinista: siempre genera lo mismo.
//
//   npm run seed          -> carga los datos solo si la base está vacía
//   npm run seed:reset    -> borra TODOS los datos y vuelve a cargarlos
const bcrypt = require('bcryptjs');
const config = require('../config');
const { calcularPrecio } = require('../core/precio');
const { CATALOGO, NEGOCIOS, CLAVE_DUENO, CLAVE_VENDEDOR } = require('./datos-ejemplo');

function generador(semilla) { // mulberry32: números pseudoaleatorios repetibles
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function limpiar(db) {
  db.exec(`
    DELETE FROM auditoria; DELETE FROM historial_precios; DELETE FROM movimientos; DELETE FROM sesiones;
    DELETE FROM productos; DELETE FROM usuarios; DELETE FROM negocios;
    DELETE FROM sqlite_sequence;`);
}

function fechaHace(dias, hora, minuto) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  d.setHours(hora, minuto, 0, 0);
  return d;
}

function cargar(db, { costoBcrypt = config.bcryptCosto } = {}) {
  const hashDueno = bcrypt.hashSync(CLAVE_DUENO, costoBcrypt);
  const hashVend = bcrypt.hashSync(CLAVE_VENDEDOR, costoBcrypt);
  const ahora = new Date();
  const resumen = [];

  const insNegocio = db.prepare('INSERT INTO negocios (nombre, ciudad, creado_en) VALUES (?,?,?)');
  const insUsuario = db.prepare("INSERT INTO usuarios (negocio_id, nombre, email, rol, password_hash, creado_en) VALUES (?,?,?,?,?,?)");
  const insProducto = db.prepare(
    `INSERT INTO productos (negocio_id, codigo, nombre, categoria, stock, stock_minimo, costo, margen_pct, precio_venta, creado_en, actualizado_en)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const insMov = db.prepare(
    `INSERT INTO movimientos (negocio_id, producto_id, usuario_id, tipo, cantidad, stock_antes, stock_despues, precio_unitario, nota, creado_en)
     VALUES (?,?,?,?,?,?,?,?,?,?)`);
  const insHist = db.prepare(
    `INSERT INTO historial_precios (negocio_id, producto_id, usuario_id, precio_antes, precio_nuevo, costo_nuevo, margen_nuevo, cambiado_en)
     VALUES (?,?,?,?,?,?,?,?)`);
  const actProd = db.prepare('UPDATE productos SET stock = ?, costo = ?, margen_pct = ?, precio_venta = ?, actualizado_en = ? WHERE id = ?');
  const insAud = db.prepare('INSERT INTO auditoria (negocio_id, usuario_id, evento, detalle, creado_en) VALUES (?,?,?,?,?)');

  db.transaction(() => {
    NEGOCIOS.forEach((neg, idxNeg) => {
      const rnd = generador(1000 + idxNeg * 77);
      const creado = fechaHace(15, 8, 0).toISOString();
      const negocioId = Number(insNegocio.run(neg.nombre, neg.ciudad, creado).lastInsertRowid);
      const duenoId = Number(insUsuario.run(negocioId, neg.dueno, `dueno@${neg.dominio}`, 'DUENO', hashDueno, creado).lastInsertRowid);
      const vendIds = neg.vendedores.map((nombre, i) =>
        Number(insUsuario.run(negocioId, nombre, `vendedor${i + 1}@${neg.dominio}`, 'VENDEDOR', hashVend, creado).lastInsertRowid));

      const eventos = [];       // movimientos de todo el negocio, para insertarlos en orden cronológico
      const productos = [];
      CATALOGO.forEach((c, i) => {
        if (neg.omitir.includes(i)) return;
        const [codigo, nombre, categoria, costoBase, margenBase, popularidad] = c;
        const costo = Math.round((costoBase * neg.variacion) / 10) * 10;
        const margen = margenBase + Math.round((rnd() - 0.5) * 6);
        const minimo = 6 + Math.floor(rnd() * 10);
        productos.push({ codigo, nombre, categoria, costo, margen, minimo, popularidad, precio: calcularPrecio(costo, margen), stock: 0 });
      });

      // Simulación de 15 días por producto (stock y precios consistentes en el tiempo).
      productos.forEach((p) => {
        p.stockInicial = 30 + Math.floor(rnd() * 50);
        eventos.push({ p, fecha: fechaHace(15, 9, Math.floor(rnd() * 50)), tipo: 'ENTRADA', cantidad: p.stockInicial, usuario: duenoId, nota: 'Stock inicial' });
        p.sim = p.stockInicial;
        const cambiaPrecio = rnd() < 0.18;
        const diaCambio = 7 + Math.floor(rnd() * 3);
        for (let dia = 14; dia >= 0; dia--) {
          if (cambiaPrecio && dia === diaCambio) {
            const costoNuevo = Math.round((p.costo * 1.06) / 10) * 10;
            const fecha = fechaHace(dia, 8, 30);
            const nuevo = calcularPrecio(costoNuevo, p.margen);
            eventos.push({ p, fecha, tipo: 'PRECIO', costoNuevo, precioAntes: p.precio, precioNuevo: nuevo, usuario: duenoId });
            p.costo = costoNuevo; p.precio = nuevo;
          }
          const maxHora = dia === 0 ? Math.min(20, ahora.getHours()) : 20;
          if (maxHora < 9) continue;
          const ventas = Math.floor(rnd() * (p.popularidad + 1));
          for (let k = 0; k < ventas; k++) {
            const cant = 1 + Math.floor(rnd() * 3);
            if (p.sim < cant) continue;
            const hora = 9 + Math.floor(rnd() * (maxHora - 8));
            const vend = rnd() < 0.5 ? vendIds[0] : vendIds[1];
            eventos.push({ p, fecha: fechaHace(dia, Math.min(hora, maxHora), Math.floor(rnd() * 59)), tipo: 'VENTA', cantidad: cant, usuario: vend, precioUnit: p.precio });
            p.sim -= cant;
          }
          if (p.sim <= p.minimo + 6 && dia > 0 && rnd() < 0.92) {
            const rep = 25 + Math.floor(rnd() * 20);
            eventos.push({ p, fecha: fechaHace(dia, 8, 45), tipo: 'ENTRADA', cantidad: rep, usuario: duenoId, nota: 'Reposición del proveedor' });
            p.sim += rep;
          }
          if (dia === 6 && rnd() < 0.2 && p.sim > 3) {
            eventos.push({ p, fecha: fechaHace(dia, 18, 10), tipo: 'MERMA', cantidad: 1, usuario: duenoId, nota: 'Producto dañado' });
            p.sim -= 1;
          }
        }
      });
      // Dos productos con stock bajo a propósito, para mostrar las alertas.
      productos.slice(2, 4).forEach((p) => {
        if (p.sim > p.minimo) {
          const cant = p.sim - Math.max(1, p.minimo - 2);
          eventos.push({ p, fecha: fechaHace(0, Math.min(10, Math.max(9, ahora.getHours())), 5), tipo: 'VENTA', cantidad: cant, usuario: vendIds[0], precioUnit: p.precio });
          p.sim -= cant;
        }
      });

      // Se insertan los productos (con su estado final) y luego los eventos en orden cronológico.
      productos.forEach((p) => {
        const costoFinal = p.costo, precioFinal = p.precio;
        // Estado inicial del producto = costo/precio previos a cualquier cambio; se corrige al final.
        const original = eventos.find((e) => e.p === p && e.tipo === 'PRECIO');
        const costoIni = original ? Math.round(original.costoNuevo / 1.06 / 10) * 10 : costoFinal;
        p.id = Number(insProducto.run(negocioId, p.codigo, p.nombre, p.categoria, 0, p.minimo, costoIni, p.margen,
          original ? original.precioAntes : precioFinal, creado, creado).lastInsertRowid);
        p.costoFinal = costoFinal; p.precioFinal = precioFinal; p.stockCorriente = 0;
      });
      eventos.sort((a, b) => a.fecha - b.fecha);
      eventos.forEach((e) => {
        const iso = e.fecha.toISOString();
        if (e.tipo === 'PRECIO') {
          insHist.run(negocioId, e.p.id, e.usuario, e.precioAntes, e.precioNuevo, e.costoNuevo, e.p.margen, iso);
          return;
        }
        const antes = e.p.stockCorriente;
        const despues = e.tipo === 'ENTRADA' ? antes + e.cantidad : antes - e.cantidad;
        insMov.run(negocioId, e.p.id, e.usuario, e.tipo, e.cantidad, antes, despues, e.tipo === 'VENTA' ? e.precioUnit : null, e.nota || null, iso);
        e.p.stockCorriente = despues;
      });
      productos.forEach((p) => actProd.run(p.stockCorriente, p.costoFinal, p.margen, p.precioFinal, ahora.toISOString(), p.id));
      insAud.run(negocioId, duenoId, 'datos_de_ejemplo_cargados', `${productos.length} productos`, ahora.toISOString());
      resumen.push({ negocio: neg.nombre, ciudad: neg.ciudad, productos: productos.length, dueno: `dueno@${neg.dominio}`,
        vendedores: neg.vendedores.map((_, i) => `vendedor${i + 1}@${neg.dominio}`) });
    });
  })();
  return resumen;
}

module.exports = { cargar, limpiar };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (config.produccion && !args.includes('--forzar')) {
    console.error('Por seguridad, el seed no se ejecuta con NODE_ENV=production (cargaría cuentas de demostración). Use --forzar solo si sabe lo que hace.');
    process.exit(1);
  }
  const { abrir } = require('./conexion');
  const db = abrir();
  const hay = db.prepare('SELECT COUNT(*) AS n FROM negocios').get().n;
  if (hay > 0 && !args.includes('--reset')) {
    console.log('La base de datos ya tiene datos. Use «npm run seed:reset» para borrarlos y volver a cargar los de ejemplo.');
    db.close();
    process.exit(0);
  }
  if (hay > 0) limpiar(db);
  const r = cargar(db);
  console.log('\nDatos de ejemplo cargados:\n');
  r.forEach((n) => {
    console.log(`  ${n.negocio} (${n.ciudad}) - ${n.productos} productos`);
    console.log(`     Dueño:     ${n.dueno}`);
    n.vendedores.forEach((v) => console.log(`     Vendedor:  ${v}`));
  });
  console.log(`\n  Clave de los Dueños:     ${CLAVE_DUENO}`);
  console.log(`  Clave de los Vendedores: ${CLAVE_VENDEDOR}\n`);
  db.close();
}
