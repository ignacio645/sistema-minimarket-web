# Arquitectura

## Idea general

El sistema es una aplicación web en **Node.js + Express** con base de datos **SQLite**. Está dividido en módulos:
cada módulo tiene sus rutas, su lógica (servicio) y su acceso a datos (repositorio) en su propia carpeta, y no conoce
los detalles internos de los demás. La interfaz está separada por pantalla y, en el caso del Dueño, por módulo.

```
Navegador (HTML + JS por pantalla)
        │  HTTP + JSON (cookie de sesión HttpOnly + token CSRF)
        ▼
  middleware: cabeceras de seguridad → límite de solicitudes → lectura de JSON → carga de sesión
        ▼
  rutas del módulo  →  validación de rol y CSRF  →  servicio (reglas de negocio)  →  repositorio (SQL parametrizado)
                                                                                   ▼
                                                                         SQLite (data/minimarket.db)
```

## Estructura de carpetas

```
sistema-minimarket/
├── src/
│   ├── server.js            Arranque (abre la base, escucha el puerto)
│   ├── app.js               Arma Express: seguridad, API, páginas, manejo de errores
│   ├── config/              Configuración desde variables de entorno (.env)
│   ├── core/                Piezas compartidas: errores, validación, regla de precio, utilidades HTTP
│   ├── middleware/          sesion.js (sesión, roles, CSRF) y seguridad.js (cabeceras y límites)
│   ├── db/                  conexion.js, migrar.js, migraciones/*.sql, seed.js y datos-ejemplo.js
│   └── modules/             Un módulo por carpeta, cada uno con rutas / servicio / repo
│       ├── auth/  productos/  precios/  movimientos/  usuarios/  reportes/  auditoria/
├── public/
│   ├── login/               Pantalla de ingreso
│   ├── vendedor/            Sesión de Vendedor (mostrador)
│   ├── dueno/               Sesión de Dueño; un archivo por módulo en dueno/modulos/
│   └── compartido/          Estilos y utilidades de interfaz (api.js, ui.js)
├── tests/                   Pruebas automáticas
├── docs/                    Esta documentación
├── data/                    Aquí queda el archivo de la base de datos
└── iniciar.bat, .env.example, package.json
```

## Separación de roles

- **Servidor:** cada ruta declara qué roles puede usarla (`requerirRol`). Los datos se entregan según el rol:
  el Vendedor recibe productos sin costo ni margen, y solo sus propias ventas del día.
- **Páginas:** `/vendedor/` y `/dueno/` solo se entregan si hay una sesión del rol correspondiente; si no, redirigen al login.
- **Interfaz:** cada rol carga solo su propio código JavaScript. Ocultar botones no es la protección: la protección está en el servidor.

## Separación entre minimarkets (multi-negocio)

- Todas las tablas de datos tienen `negocio_id`.
- El `negocio_id` **nunca** se toma de lo que envía el cliente: sale de la sesión validada en el servidor.
  Los repositorios exigen ese valor en todas las consultas.
- La base de datos lo refuerza con **claves foráneas compuestas** `(id, negocio_id)`: no se puede registrar,
  por ejemplo, un movimiento de un negocio sobre un producto de otro.
- Las pruebas automáticas intentan leer y modificar datos de otro negocio y comprueban que responde «no encontrado».

## Cómo agregar un módulo nuevo

1. Cree `src/modules/<nombre>/` con `repo.js`, `servicio.js` y `rutas.js` (copie la estructura de `productos`).
2. Regístrelo en `src/app.js` con `app.use('/api/<nombre>', require('./modules/<nombre>/rutas'))`.
3. Si necesita tablas, agregue un archivo nuevo en `src/db/migraciones/` (por ejemplo `002_proveedores.sql`).
4. En la interfaz del Dueño, cree `public/dueno/modulos/<nombre>.js` (exporta `titulo` y `montar`) y súmelo a la lista `MODULOS` de `dueno.js`.

## Cómo cambiar de base de datos (SQLite a SQL Server o PostgreSQL)

El SQL vive solo en `src/db/` y en los `repo.js` de cada módulo. Para pasar a un servidor de base de datos:

1. Reemplazar `src/db/conexion.js` por un adaptador del nuevo motor (por ejemplo `mssql` o `pg`).
2. Traducir las migraciones: `AUTOINCREMENT` pasa a `IDENTITY`/`SERIAL`, y las fechas `strftime(...)` y `date(..., 'localtime')`
   pasan a las funciones propias del motor. Las claves compuestas, los `CHECK` y las transacciones existen en ambos motores.
3. Ajustar los repositorios a la API asíncrona del nuevo cliente (el servicio ya funciona con `async/await`).
4. Las pruebas automáticas se reutilizan tal cual para validar el cambio.

Esta migración **no está incluida** en esta entrega: se documenta como siguiente paso.

## Formas de despliegue

| Entorno | Cómo |
|---|---|
| PC del dueño (local) | `iniciar.bat` o `npm start`; la base es un archivo en el mismo PC. Es la forma probada |
| Servidor | Node.js detrás de un proxy HTTPS; ver `GUIA_DE_USO.md`, sección 7 |
| Teléfono del dueño | Posible a futuro, ejecutando Node.js en el teléfono o empaquetando la lógica en una app; **no probado** |
