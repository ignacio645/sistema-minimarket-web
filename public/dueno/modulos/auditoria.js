import { api } from '/compartido/api.js';
import { h, tabla, fechaHora } from '/compartido/ui.js';
export const titulo = 'Auditoría';

export async function montar(el) {
  const { eventos } = await api('/auditoria');
  el.append(h('section', { class: 'panel' }, h('h2', null, 'Registro de actividad importante'),
    h('p', { class: 'aviso' }, 'Inicios de sesión, cambios de precio, creación de productos y cuentas. No guarda claves.'),
    tabla([
      { titulo: 'Fecha', izq: true, celda: (e) => fechaHora(e.creado_en) },
      { titulo: 'Evento', izq: true, celda: (e) => e.evento },
      { titulo: 'Usuario', izq: true, celda: (e) => e.usuario || '—' },
      { titulo: 'Detalle', izq: true, celda: (e) => e.detalle || '' }
    ], eventos)));
}
