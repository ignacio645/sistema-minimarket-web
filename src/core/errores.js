'use strict';
// Errores controlados de la aplicación. El manejador global los convierte en respuestas JSON seguras.
class ErrorApp extends Error {
  constructor(estado, mensaje, codigo, detalles) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo || 'error';
    this.detalles = detalles;
  }
}
const noAutenticado = (m = 'Debe iniciar sesión.') => new ErrorApp(401, m, 'no_autenticado');
const prohibido = (m = 'No tiene permisos para esta acción.') => new ErrorApp(403, m, 'prohibido');
const noEncontrado = (m = 'Recurso no encontrado.') => new ErrorApp(404, m, 'no_encontrado');
const conflicto = (m, codigo = 'conflicto') => new ErrorApp(409, m, codigo);
const invalido = (m, detalles) => new ErrorApp(400, m, 'datos_invalidos', detalles);
module.exports = { ErrorApp, noAutenticado, prohibido, noEncontrado, conflicto, invalido };
