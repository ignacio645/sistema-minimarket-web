// Sesión de Dueño (administración y control). Cada módulo vive en su propio archivo dentro de ./modulos
// y solo necesita exportar { titulo, montar }. Para agregar un módulo nuevo basta con sumarlo a la lista MODULOS.
import { api, salir } from '/compartido/api.js';
import { h, limpiar, mensaje } from '/compartido/ui.js';
import * as resumen from './modulos/resumen.js';
import * as productos from './modulos/productos.js';
import * as movimientos from './modulos/movimientos.js';
import * as precios from './modulos/precios.js';
import * as usuarios from './modulos/usuarios.js';
import * as auditoria from './modulos/auditoria.js';

const MODULOS = [resumen, productos, movimientos, precios, usuarios, auditoria];
const vista = document.getElementById('vista');
const nav = document.getElementById('pestanas');

async function mostrar(modulo, boton) {
  nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', b === boton ? 'true' : 'false'));
  limpiar(vista);
  try { await modulo.montar(vista); }
  catch (e) { const p = h('p', { class: 'mensaje error' }); mensaje(p, e.message, 'error'); vista.append(p); }
}

async function iniciar() {
  const yo = await api('/auth/yo');
  if (yo.usuario.rol !== 'DUENO') { window.location.href = '/'; return; }
  sessionStorage.setItem('csrf', yo.csrf);
  document.getElementById('negocio').textContent = yo.negocio.nombre;
  document.getElementById('usuario').textContent = `Dueño: ${yo.usuario.nombre}`;
  MODULOS.forEach((m, i) => {
    const b = h('button', { type: 'button', role: 'tab', 'aria-selected': 'false' }, m.titulo);
    b.addEventListener('click', () => mostrar(m, b));
    nav.append(b);
    if (i === 0) mostrar(m, b);
  });
}

document.getElementById('salir').addEventListener('click', salir);
document.getElementById('clave').addEventListener('click', async () => {
  const actual = window.prompt('Clave actual:');
  if (!actual) return;
  const nueva = window.prompt('Clave nueva (mínimo 10 caracteres, con letras y números):');
  if (!nueva) return;
  try {
    await api('/auth/cambiar-clave', { metodo: 'POST', cuerpo: { clave_actual: actual, clave_nueva: nueva } });
    window.alert('Clave actualizada. Vuelva a iniciar sesión.');
    window.location.href = '/';
  } catch (e) { window.alert(e.message); }
});
iniciar().catch((e) => { document.getElementById('vista').textContent = e.message; });
