'use strict';
// Datos predefinidos para probar el sistema sin configurar nada a mano.
// IMPORTANTE: son datos de ejemplo (cuentas y claves de demostración). No usar en producción.

const CLAVE_DUENO = 'Dueno#2026Clave';
const CLAVE_VENDEDOR = 'Vende#2026Clave';

// [código, nombre, categoría, costo base, margen base %, popularidad 1-5]
const CATALOGO = [
  ['ABA-001', 'Arroz grado 1, 1 kg', 'Abarrotes', 1050, 25, 5],
  ['ABA-002', 'Fideos espagueti, 400 g', 'Abarrotes', 690, 30, 5],
  ['ABA-003', 'Aceite vegetal, 1 L', 'Abarrotes', 2100, 20, 3],
  ['ABA-004', 'Azúcar, 1 kg', 'Abarrotes', 1180, 22, 4],
  ['ABA-005', 'Harina de trigo, 1 kg', 'Abarrotes', 950, 25, 3],
  ['ABA-006', 'Sal fina, 1 kg', 'Abarrotes', 520, 35, 2],
  ['ABA-007', 'Lentejas, 500 g', 'Abarrotes', 980, 28, 2],
  ['ABA-008', 'Atún en lata, 170 g', 'Abarrotes', 1150, 30, 3],
  ['ABA-009', 'Salsa de tomate, 200 g', 'Abarrotes', 480, 35, 3],
  ['LAC-001', 'Leche entera, 1 L', 'Lácteos', 890, 28, 5],
  ['LAC-002', 'Yogur individual', 'Lácteos', 420, 40, 4],
  ['LAC-003', 'Mantequilla, 250 g', 'Lácteos', 1850, 22, 2],
  ['LAC-004', 'Queso laminado, 200 g', 'Lácteos', 2300, 25, 3],
  ['LAC-005', 'Huevos, docena', 'Lácteos', 3200, 18, 4],
  ['BEB-001', 'Bebida cola, 1,5 L', 'Bebidas', 1400, 30, 5],
  ['BEB-002', 'Jugo en caja, 1 L', 'Bebidas', 980, 35, 3],
  ['BEB-003', 'Agua mineral, 1,5 L', 'Bebidas', 640, 40, 4],
  ['BEB-004', 'Cerveza en lata, 350 cc', 'Bebidas', 850, 45, 4],
  ['PAN-001', 'Pan de molde', 'Panadería', 1650, 25, 4],
  ['PAN-002', 'Galletas de agua', 'Panadería', 520, 40, 3],
  ['ASE-001', 'Detergente en polvo, 800 g', 'Aseo', 2650, 25, 2],
  ['ASE-002', 'Lavalozas, 750 ml', 'Aseo', 1450, 30, 2],
  ['ASE-003', 'Papel higiénico, 4 unidades', 'Aseo', 1990, 28, 4],
  ['ASE-004', 'Cloro, 1 L', 'Aseo', 780, 35, 2],
  ['SNA-001', 'Papas fritas, 140 g', 'Snacks', 1350, 35, 4],
  ['SNA-002', 'Chocolate en barra', 'Snacks', 720, 45, 4],
  ['OTR-001', 'Pilas AA, pack de 4', 'Otros', 1900, 40, 1],
  ['OTR-002', 'Café instantáneo, 50 g', 'Otros', 2490, 25, 2]
];

const NEGOCIOS = [
  {
    nombre: 'Minimarket Los Aromos', ciudad: 'Coquimbo', dominio: 'losaromos.test', variacion: 1.0, omitir: [26],
    dueno: 'Carolina Rojas', vendedores: ['Matías Soto', 'Daniela Pérez']
  },
  {
    nombre: 'Almacén Don Pepe', ciudad: 'La Serena', dominio: 'donpepe.test', variacion: 0.95, omitir: [3, 12, 21],
    dueno: 'José Contreras', vendedores: ['Luis Araya', 'Fabiola Núñez']
  },
  {
    nombre: 'Minimarket La Esquina', ciudad: 'Ovalle', dominio: 'laesquina.test', variacion: 1.06, omitir: [7, 24],
    dueno: 'Marcela Tapia', vendedores: ['Rodrigo Cortés', 'Paula Vega']
  }
];

module.exports = { CATALOGO, NEGOCIOS, CLAVE_DUENO, CLAVE_VENDEDOR };
