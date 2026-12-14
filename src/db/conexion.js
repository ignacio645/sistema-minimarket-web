'use strict';
// Conexión a la base de datos. El prototipo usa SQLite (un archivo en el PC del dueño).
// Todo el acceso a datos pasa por los repositorios de cada módulo, de modo que cambiar de motor
// (por ejemplo a SQL Server o PostgreSQL en un servidor) solo afecta a esta capa y a los repositorios.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('../config');
const { migrar } = require('./migrar');

let instancia = null;

function abrir(ruta = config.dbRuta) {
  if (ruta !== ':memory:') fs.mkdirSync(path.dirname(ruta), { recursive: true });
  const db = new Database(ruta);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  migrar(db);
  return db;
}
function obtener() {
  if (!instancia) instancia = abrir();
  return instancia;
}
function usar(db) { instancia = db; }
function cerrar() { if (instancia) { instancia.close(); instancia = null; } }

module.exports = { abrir, obtener, usar, cerrar };
