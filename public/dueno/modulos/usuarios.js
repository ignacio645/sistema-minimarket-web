import { api } from '/compartido/api.js';
import { h, tabla, limpiar, mensaje } from '/compartido/ui.js';
export const titulo = 'Usuarios';

export async function montar(el) {
  const msj = h('p', { class: 'mensaje', role: 'status' });
  const lista = h('div');
  const nombre = h('input', { required: true, maxlength: '80', 'aria-label': 'Nombre' });
  const email = h('input', { type: 'email', required: true, maxlength: '254', autocomplete: 'off', 'aria-label': 'Correo' });
  const clave = h('input', { type: 'password', required: true, autocomplete: 'new-password', 'aria-label': 'Clave inicial' });
  const form = h('form', { class: 'rejilla' }, h('label', null, 'Nombre', nombre), h('label', null, 'Correo', email),
    h('label', null, 'Clave inicial (10+ caracteres, letras y números)', clave), h('button', { class: 'primario', type: 'submit' }, 'Crear vendedor'));

  async function cargar() {
    const { usuarios } = await api('/usuarios');
    limpiar(lista).append(tabla([
      { titulo: 'Nombre', izq: true, celda: (u) => [u.nombre, u.activo ? null : h('span', { class: 'etiqueta gris' }, 'Inactivo')] },
      { titulo: 'Correo', izq: true, celda: (u) => u.email },
      { titulo: 'Rol', izq: true, celda: (u) => (u.rol === 'DUENO' ? 'Dueño' : 'Vendedor') },
      { titulo: '', celda: (u) => (u.rol === 'VENDEDOR' ? h('span', null,
        h('button', { type: 'button', onclick: () => alternar(u) }, u.activo ? 'Desactivar' : 'Activar'), ' ',
        h('button', { type: 'button', onclick: () => restablecer(u) }, 'Nueva clave')) : null) }
    ], usuarios));
  }
  async function alternar(u) {
    try { await api(`/usuarios/${u.id}`, { metodo: 'PATCH', cuerpo: { activo: !u.activo } }); mensaje(msj, 'Cuenta actualizada.', 'ok'); await cargar(); }
    catch (e) { mensaje(msj, e.message, 'error'); }
  }
  async function restablecer(u) {
    const nueva = window.prompt(`Nueva clave para ${u.nombre} (10+ caracteres, letras y números):`);
    if (!nueva) return;
    try { await api(`/usuarios/${u.id}/clave`, { metodo: 'POST', cuerpo: { clave: nueva } }); mensaje(msj, 'Clave restablecida. Se cerraron las sesiones de ese vendedor.', 'ok'); }
    catch (e) { mensaje(msj, e.message, 'error'); }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api('/usuarios', { metodo: 'POST', cuerpo: { nombre: nombre.value, email: email.value, clave: clave.value } }); mensaje(msj, 'Vendedor creado.', 'ok'); form.reset(); await cargar(); }
    catch (err) { mensaje(msj, err.message, 'error'); }
  });
  el.append(h('section', { class: 'panel' }, h('h2', null, 'Cuentas del negocio'), lista, h('h3', null, 'Crear cuenta de vendedor'), form, msj));
  await cargar();
}
