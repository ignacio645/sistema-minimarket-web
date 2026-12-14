# Alcance de esta entrega y evolución futura

## Dentro del prototipo actual

- Ingreso con clave y dos sesiones separadas: **Vendedor** (mostrador) y **Dueño** (administración).
- Varios minimarkets en la misma instalación, con datos completamente separados.
- Productos con stock y stock mínimo; ventas, entradas y mermas con control de stock.
- Precio sugerido (costo + margen) con historial de cambios.
- Administración de vendedores por el dueño, reportes simples y registro de auditoría.
- Base de datos SQLite con migraciones versionadas y datos de ejemplo (seed).
- 31 pruebas automáticas.

## Fuera de esta entrega

| Funcionalidad | Estado |
|---|---|
| **Emisión de boletas y facturas electrónicas** (integración con el SII) | **No contemplada en esta etapa** |
| Medios de pago (tarjetas, transferencias) | No incluida |
| Venta con carrito de varios productos en una sola operación | El prototipo registra la venta producto por producto |
| Compras a proveedores y cuentas por pagar | No incluida |
| Lector de código de barras | No incluido |
| Importar o exportar planillas (CSV o Excel) | No incluido |
| Recuperación de clave por correo y segundo factor (2FA) | No incluidos; hoy el dueño restablece la clave del vendedor |
| Respaldo automático y restauración | Manual (copiar el archivo de la base) |
| App móvil nativa y trabajo sin conexión | No incluidos; la interfaz sí funciona desde el navegador del celular |
| Un mismo dueño con varias sucursales | No incluido |

## Cómo puede crecer

1. **Servidor propio:** publicar detrás de HTTPS (ver guía de uso) y respaldar la base a diario.
2. **Base de datos de servidor:** pasar de SQLite a SQL Server o PostgreSQL cuando haya muchos negocios o escrituras simultáneas
   (la capa de datos está aislada para eso; ver `ARQUITECTURA.md`).
3. **Nuevos módulos:** proveedores y compras, código de barras, importación de planillas, boletas electrónicas.
   Cada uno se agrega como un módulo independiente sin tocar a los demás.
4. **Más seguridad:** segundo factor, recuperación de clave por correo, cifrado de la base en reposo, límites de solicitudes compartidos
   entre varias instancias, y registro centralizado.
5. **Cumplimiento de datos personales:** política de privacidad, procedimiento para derechos de las personas y evaluación de impacto,
   antes de la entrada en vigencia de la Ley 21.719 (ver `SEGURIDAD.md`).
6. **Otros entornos:** una instalación local en el PC del dueño con su propia base (como hoy), o una versión alojada para varios negocios.
