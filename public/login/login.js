import { api, guardarCsrf } from '/compartido/api.js';
import { mensaje } from '/compartido/ui.js';

const form = document.getElementById('form');
const msj = document.getElementById('msj');
const boton = document.getElementById('entrar');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  mensaje(msj, '');
  const email = document.getElementById('email').value.trim();
  const clave = document.getElementById('clave').value;
  const acceso = form.querySelector('input[name="acceso"]:checked').value;
  if (!email || !clave) { mensaje(msj, 'Ingrese su correo y su clave.', 'error'); return; }
  boton.disabled = true;
  try {
    const r = await api('/auth/login', { metodo: 'POST', cuerpo: { email, clave, acceso } });
    guardarCsrf(r.csrf);
    window.location.href = r.usuario.rol === 'DUENO' ? '/dueno/' : '/vendedor/';
  } catch (err) {
    mensaje(msj, err.message, 'error');
    document.getElementById('clave').value = '';
  } finally {
    boton.disabled = false;
  }
});
