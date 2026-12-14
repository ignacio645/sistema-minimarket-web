# Guía de uso

## 1. Qué necesita

- Un computador con Windows 10/11, macOS o Linux.
- **Node.js LTS 20 o superior.** Para comprobar si ya lo tiene, abra una terminal y escriba `node -v`.
  Si no aparece un número de versión, descárguelo desde https://nodejs.org (botón «LTS») e instálelo con las opciones por defecto.
- Conexión a internet solo la primera vez, para instalar las dependencias.
- No necesita instalar ningún programa de base de datos: el sistema usa SQLite, que guarda todo en **un solo archivo** dentro de la carpeta `data`.

## 2. Levantar el sistema paso a paso

1. Descomprima la carpeta `sistema-minimarket` (por ejemplo en el escritorio).
2. Abra una terminal dentro de esa carpeta. En Windows: entre a la carpeta, haga clic en la barra de direcciones, escriba `cmd` y presione Enter.
3. Instale las dependencias (una sola vez):
   ```
   npm install
   ```
4. Cree la base de datos con los datos de ejemplo:
   ```
   npm run seed
   ```
   Este comando crea el archivo `data/minimarket.db`, aplica el esquema (tablas) y carga **3 minimarkets**, cada uno con
   su Dueño, 2 Vendedores, unos 25 productos, 14 días de ventas, entradas, mermas e historial de precios.
   Al terminar muestra la lista de cuentas y claves.
5. Inicie el sistema:
   ```
   npm start
   ```
6. Abra **http://localhost:3000** en el navegador. Debe aparecer primero la pantalla de ingreso.

Atajo en Windows: doble clic en `iniciar.bat` (instala, crea la base si falta, abre el navegador y arranca).

Para detener el sistema, presione `Ctrl + C` en la terminal.

## 3. Base de datos en su PC

- La base es el archivo `data/minimarket.db` (SQLite). Se crea sola con `npm run seed` y el esquema se mantiene con
  migraciones versionadas (`src/db/migraciones`): cuando el sistema inicia, aplica las que falten.
- **Respaldo:** con el sistema detenido, copie el archivo `data/minimarket.db` a un pendrive o a la nube.
- **Volver a empezar:** `npm run seed:reset` borra todos los datos y vuelve a cargar los de ejemplo.
- **Mirar las tablas:** puede abrir el archivo con el programa gratuito «DB Browser for SQLite» (solo para consultar).
- Para guardar la base en otra ruta, copie `.env.example` como `.env` y cambie `DB_PATH`.

## 4. Cuentas de prueba

| Minimarket | Rol | Correo |
|---|---|---|
| Minimarket Los Aromos (Coquimbo) | Dueño | dueno@losaromos.test |
| | Vendedores | vendedor1@losaromos.test, vendedor2@losaromos.test |
| Almacén Don Pepe (La Serena) | Dueño | dueno@donpepe.test |
| | Vendedores | vendedor1@donpepe.test, vendedor2@donpepe.test |
| Minimarket La Esquina (Ovalle) | Dueño | dueno@laesquina.test |
| | Vendedores | vendedor1@laesquina.test, vendedor2@laesquina.test |

Clave de los Dueños: `Dueno#2026Clave`. Clave de los Vendedores: `Vende#2026Clave`.

## 5. Recorrido de prueba sugerido

**Como Vendedor (acceso «Vendedor»)**

1. Ingrese con `vendedor1@losaromos.test`. Verá solo el mostrador: buscar productos, stock, precio de venta y sus ventas de hoy.
2. Busque «arroz», registre una venta de 1 unidad y vea cómo baja el stock y aparece en «Mis ventas de hoy».
3. Intente vender más unidades que el stock: el sistema lo rechaza.
4. Escriba en el navegador `localhost:3000/dueno/`: lo devuelve a su pantalla, porque el vendedor no tiene acceso a la administración.
5. Nota: el vendedor no ve costos ni márgenes.

**Como Dueño (acceso «Dueño»)**

1. Salga e ingrese con `dueno@losaromos.test` eligiendo «Dueño».
2. **Resumen:** productos, stock bajo, valor del stock, ventas de hoy y de 7 días.
3. **Productos:** agregue un producto con stock inicial; desactive uno.
4. **Movimientos:** registre una entrada de mercadería y una merma.
5. **Precios:** elija un producto, cambie el costo y el margen, vea el precio sugerido y aplíquelo; el cambio queda en el historial.
6. **Usuarios:** cree un vendedor nuevo, desactívelo o restablezca su clave.
7. **Auditoría:** revise el registro de inicios de sesión y cambios.

**Probar la separación entre minimarkets**

Ingrese como `dueno@donpepe.test`: solo verá sus productos, ventas y usuarios; nada de Los Aromos ni de La Esquina.

## 6. Pruebas automáticas

```
npm test
```

Debe terminar con `pass 31` y `fail 0`.

## 7. Dejarlo listo para subir a internet o a un servidor

1. Use un servidor con Node.js 20+ (un VPS o un PC siempre encendido).
2. Copie el proyecto **sin** `node_modules` ni `data/*.db`, y ejecute `npm install --omit=dev`.
3. Cree el archivo `.env` a partir de `.env.example` con:
   ```
   NODE_ENV=production
   HOST=127.0.0.1
   COOKIE_SEGURA=true
   CONFIAR_PROXY=true
   ```
4. Ponga delante un **proxy con HTTPS** (Caddy o Nginx con certificado gratuito de Let's Encrypt). Sin HTTPS no se debe publicar.
5. **No ejecute el seed de demostración** (con `NODE_ENV=production` el sistema lo bloquea). Cree los negocios y cuentas reales
   con su propio script o inserción inicial, con claves nuevas y largas.
6. Mantenga el sistema corriendo con un administrador de procesos (por ejemplo PM2 o un servicio de systemd).
7. Programe un respaldo diario del archivo de la base de datos.
8. Revise `docs/SEGURIDAD.md`, sección «Antes de publicar».

## 8. Problemas frecuentes

| Problema | Solución |
|---|---|
| `npm` no se reconoce | Instale Node.js y abra una terminal nueva |
| Error al instalar `better-sqlite3` | Use Node.js LTS (20 o 22) y repita `npm install` con internet |
| «Puerto en uso» | Cambie el puerto: copie `.env.example` como `.env` y edite `PORT` |
| «Cuenta bloqueada temporalmente» | Tras 5 claves erróneas se bloquea 15 minutos; o ejecute `npm run seed:reset` |
| La pantalla dice «No hay conexión con el servidor» | Verifique que `npm start` siga corriendo |
