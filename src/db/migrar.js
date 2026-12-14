'use strict';
// Migraciones versionadas: aplica en orden los archivos NNN_nombre.sql de ./migraciones que aún no se hayan aplicado.
// La versión actual queda guardada en PRAGMA user_version. Para evolucionar el esquema, solo se agrega un archivo nuevo.
const fs = require('fs');
const path = require('path');

function migrar(db) {
  const dir = path.join(__dirname, 'migraciones');
  const archivos = fs.readdirSync(dir).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  let version = db.pragma('user_version', { simple: true });
  for (const archivo of archivos) {
    const n = Number(archivo.slice(0, 3));
    if (n <= version) continue;
    const sql = fs.readFileSync(path.join(dir, archivo), 'utf8');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.pragma(`user_version = ${n}`);
      db.exec('COMMIT');
      version = n;
    } catch (e) {
      db.exec('ROLLBACK');
      throw new Error(`Falló la migración ${archivo}: ${e.message}`);
    }
  }
  return version;
}
module.exports = { migrar };

if (require.main === module) {
  const { abrir } = require('./conexion');
  const db = abrir();
  console.log(`Base de datos lista. Versión del esquema: ${db.pragma('user_version', { simple: true })}.`);
  db.close();
}
