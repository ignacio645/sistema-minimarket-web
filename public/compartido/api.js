// Cliente de la API. Guarda el token CSRF de la sesión solo en memoria de la pestaña (sessionStorage) y lo envía
// en cada solicitud que modifica datos. La sesión en sí viaja en una cookie HttpOnly que el JavaScript no puede leer.
let csrf = sessionStorage.getItem('csrf') || '';
export function guardarCsrf(t) { csrf = t || ''; if (t) sessionStorage.setItem('csrf', t); else sessionStorage.removeItem('csrf'); }

export async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
  const opciones = { method: metodo, headers: {}, credentials: 'same-origin' };
  if (cuerpo !== undefined) { opciones.headers['Content-Type'] = 'application/json'; opciones.body = JSON.stringify(cuerpo); }
  if (metodo !== 'GET') opciones.headers['X-CSRF-Token'] = csrf;
  let r;
  try { r = await fetch('/api' + ruta, opciones); } catch { throw new Error('No hay conexión con el servidor.'); }
  let datos = null;
  try { datos = await r.json(); } catch { /* respuesta sin cuerpo */ }
  if (r.status === 401 && ruta !== '/auth/login') { guardarCsrf(''); window.location.href = '/'; throw new Error('Su sesión terminó.'); }
  if (!r.ok) throw new Error((datos && datos.error && datos.error.mensaje) || 'Ocurrió un error.');
  return datos;
}
export async function salir() {
  try { await api('/auth/logout', { metodo: 'POST' }); } catch { /* ya sin sesión */ }
  guardarCsrf(''); window.location.href = '/';
}
