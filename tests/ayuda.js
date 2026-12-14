'use strict';
// Preparación común de las pruebas: base de datos temporal con los datos de ejemplo y servidor en un puerto libre.
process.env.NODE_ENV = 'test';
process.env.BCRYPT_COSTO = '4';
process.env.LOGIN_LIMITE_IP = '1000';
process.env.API_LIMITE_POR_MIN = '10000';
const fs = require('fs');
const os = require('os');
const path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'minimarket-test-'));
process.env.DB_PATH = path.join(dir, 'prueba.db');

const { abrir, usar, cerrar } = require('../src/db/conexion');
const db = abrir();
usar(db);
require('../src/db/seed').cargar(db, { costoBcrypt: 4 });
const { crearApp } = require('../src/app');
const { CLAVE_DUENO, CLAVE_VENDEDOR } = require('../src/db/datos-ejemplo');

async function iniciarServidor() {
  const servidor = await new Promise((ok) => { const s = crearApp().listen(0, '127.0.0.1', () => ok(s)); });
  return { servidor, base: `http://127.0.0.1:${servidor.address().port}` };
}

class Cliente {
  constructor(base) { this.base = base; this.cookie = ''; this.csrf = ''; }
  async pedir(metodo, ruta, cuerpo, { csrf = true, cabeceras = {}, crudo = false, redirect = 'manual' } = {}) {
    const h = { ...cabeceras };
    if (this.cookie) h.Cookie = this.cookie;
    if (cuerpo !== undefined && !crudo) h['Content-Type'] = 'application/json';
    if (metodo !== 'GET' && csrf && this.csrf && h['X-CSRF-Token'] === undefined) h['X-CSRF-Token'] = this.csrf;
    const r = await fetch(this.base + ruta, { method: metodo, headers: h, body: cuerpo === undefined ? undefined : (crudo ? cuerpo : JSON.stringify(cuerpo)), redirect });
    let datos = null;
    const tipo = r.headers.get('content-type') || '';
    if (tipo.includes('json')) datos = await r.json(); else datos = await r.text();
    return { estado: r.status, datos, cabeceras: r.headers };
  }
  get(ruta, o) { return this.pedir('GET', ruta, undefined, o); }
  post(ruta, c, o) { return this.pedir('POST', ruta, c, o); }
  put(ruta, c, o) { return this.pedir('PUT', ruta, c, o); }
  patch(ruta, c, o) { return this.pedir('PATCH', ruta, c, o); }
  async entrar(email, clave, acceso) {
    const r = await this.pedir('POST', '/api/auth/login', { email, clave, acceso }, { csrf: false });
    if (r.estado === 200) {
      const sc = r.cabeceras.getSetCookie().find((c) => c.startsWith('sid='));
      this.cookie = sc.split(';')[0];
      this.csrf = r.datos.csrf;
    }
    return r;
  }
}
async function conSesion(base, email, acceso) {
  const c = new Cliente(base);
  const r = await c.entrar(email, acceso === 'DUENO' ? CLAVE_DUENO : CLAVE_VENDEDOR, acceso);
  if (r.estado !== 200) throw new Error(`No se pudo iniciar sesión como ${email}: ${r.estado}`);
  return c;
}
module.exports = { db, iniciarServidor, Cliente, conSesion, cerrar, CLAVE_DUENO, CLAVE_VENDEDOR };
