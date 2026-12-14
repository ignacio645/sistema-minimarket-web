'use strict';
// Regla de negocio única para calcular el precio de venta (pesos chilenos, sin decimales).
// precio = costo + margen, redondeado hacia arriba a la decena más cercana.
function calcularPrecio(costo, margenPct) {
  return Math.ceil((costo * (1 + margenPct / 100)) / 10) * 10;
}
module.exports = { calcularPrecio };
