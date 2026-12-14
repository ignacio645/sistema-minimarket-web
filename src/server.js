'use strict';
const config = require('./config');
const { obtener, cerrar } = require('./db/conexion');
const { crearApp } = require('./app');

const db = obtener(); // abre la base y aplica migraciones pendientes
const hayDatos = db.prepare('SELECT COUNT(*) AS n FROM negocios').get().n > 0;
if (!hayDatos) {
  console.warn('[aviso] La base de datos está vacía. Ejecute «npm run seed» para cargar los minimarkets de ejemplo.');
}

const servidor = crearApp().listen(config.puerto, config.host, () => {
  console.log(`Sistema listo en http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${config.puerto}`);
});

function apagar() {
  console.log('Cerrando...');
  servidor.close(() => { cerrar(); process.exit(0); });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', apagar);
process.on('SIGTERM', apagar);
