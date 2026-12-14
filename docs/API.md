# API

Todas las rutas responden JSON. Las que modifican datos exigen la cabecera `X-CSRF-Token` (se entrega al iniciar sesión)
y la cookie de sesión. `negocio_id` nunca se envía: sale de la sesión.

| Método y ruta | Rol | Descripción |
|---|---|---|
| `POST /api/auth/login` | público | Cuerpo: `email`, `clave`, `acceso` (`VENDEDOR` o `DUENO`). Crea la sesión |
| `GET /api/auth/yo` | ambos | Usuario y negocio de la sesión, y token CSRF |
| `POST /api/auth/logout` | ambos | Cierra la sesión |
| `POST /api/auth/cambiar-clave` | ambos | `clave_actual`, `clave_nueva`; cierra las sesiones |
| `GET /api/productos` | ambos | Lista. Al Vendedor sin costo ni margen. Parámetros: `q`, `bajo=1`, `inactivos=1` (solo Dueño) |
| `GET /api/productos/:id` | ambos | Un producto del propio negocio |
| `POST /api/productos` | Dueño | Crea producto (con stock inicial opcional) |
| `PATCH /api/productos/:id` | Dueño | Nombre, categoría, stock mínimo, activo |
| `GET /api/precios/sugerir` | Dueño | `costo` y `margen_pct` devuelven el precio sugerido |
| `PUT /api/precios/:productoId` | Dueño | Cambia costo y margen; guarda historial |
| `GET /api/precios/:productoId/historial` | Dueño | Cambios de precio del producto |
| `GET /api/movimientos` | ambos | Dueño: todos del negocio. Vendedor: solo sus ventas de hoy |
| `POST /api/movimientos` | Vendedor: `VENTA`. Dueño: `ENTRADA`, `VENTA`, `MERMA` | Registra y actualiza stock |
| `GET /api/usuarios` | Dueño | Cuentas del negocio |
| `POST /api/usuarios` | Dueño | Crea un vendedor |
| `PATCH /api/usuarios/:id` | Dueño | Activa o desactiva un vendedor |
| `POST /api/usuarios/:id/clave` | Dueño | Restablece la clave de un vendedor |
| `GET /api/reportes/resumen` | Dueño | Indicadores del negocio |
| `GET /api/auditoria` | Dueño | Últimos 100 eventos del negocio |
| `GET /api/salud` | público | Comprueba que el servidor y la base responden |

Códigos de error usados: 400 datos inválidos, 401 sin sesión, 403 sin permiso, 404 no encontrado (también cuando el recurso es de otro negocio),
409 conflicto (stock insuficiente, duplicados), 413 cuerpo muy grande, 429 demasiadas solicitudes.
