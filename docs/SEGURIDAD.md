# Seguridad y protección de datos

Este documento describe qué medidas tiene implementadas el prototipo, cómo se comprueban y qué falta para publicarlo.
Está **alineado con** buenas prácticas (OWASP, ISO/IEC 27001, Zero Trust) y con el marco normativo chileno. Eso no significa
que esté certificado ni que cumpla íntegramente esas normas: es un prototipo y no reemplaza una auditoría ni asesoría legal.

## 1. Medidas implementadas

| Medida | Dónde | Prueba |
|---|---|---|
| Inicio de sesión obligatorio; sesión validada en **cada** solicitud (existencia, vigencia, inactividad, usuario y negocio activos) | `middleware/sesion.js` | `seguridad.test.js` |
| Roles separados (Vendedor y Dueño) validados en el servidor, y datos entregados según el rol | rutas y servicios de cada módulo | vendedor recibe 403 en funciones del dueño; no recibe costo ni margen |
| Aislamiento entre minimarkets: `negocio_id` sale de la sesión, nunca del cliente; claves foráneas compuestas en la base | repositorios y `001_esquema_inicial.sql` | pruebas de acceso cruzado |
| Claves guardadas con **bcrypt** (costo 12); política de 10 o más caracteres con letras y números | `modules/auth`, `core/validar.js` | prueba de formato del hash |
| Token de sesión aleatorio de 256 bits; en la base solo se guarda su hash SHA-256 | `modules/auth/servicio.js` | cierre de sesión invalida la cookie |
| Cookie `HttpOnly`, `SameSite=Strict` y `Secure` en producción | `middleware/sesion.js` | prueba de cabeceras de cookie |
| Protección CSRF: token por sesión en cabecera + verificación de `Origin` | `verificarCsrf` | pruebas con token falso y origen ajeno |
| Bloqueo de cuenta tras 5 intentos fallidos (15 min), límite de solicitudes por IP y mensajes de error genéricos | `modules/auth`, `middleware/seguridad.js` | prueba de bloqueo |
| Consultas **parametrizadas**, escape de comodines en búsquedas y validación de todas las entradas (tipos, rangos, largos) | todos los `repo.js`, `core/validar.js` | pruebas de inyección SQL y validación |
| Contra XSS: la interfaz nunca usa `innerHTML` (solo `textContent`) y la política CSP solo permite scripts propios | `public/compartido/ui.js`, `seguridad.js` | prueba que revisa el código de la interfaz |
| Cabeceras de seguridad (CSP, `nosniff`, `frame-ancestors 'none'`, HSTS en producción) y sin `X-Powered-By` | `helmet` | prueba de cabeceras |
| Control de consistencia: el stock no puede quedar negativo ni con ventas simultáneas | transacciones y `CHECK` | prueba con 20 ventas simultáneas |
| Registro de auditoría de eventos importantes, sin guardar claves | `modules/auditoria` | prueba de auditoría |
| Configuración y secretos por variables de entorno; `.env` fuera del repositorio; el seed de demostración se bloquea en producción | `config/`, `.gitignore`, `seed.js` | revisión |
| Dependencias reducidas (5) y revisadas con `npm audit` | `package.json` | `npm audit --omit=dev`: 0 vulnerabilidades conocidas al momento de la entrega |

## 2. Correspondencia con OWASP Top 10 (2021)

| Categoría | Cómo se aborda |
|---|---|
| A01 Control de acceso roto | Roles y `negocio_id` en el servidor; páginas protegidas; claves compuestas en la base |
| A02 Fallas criptográficas | bcrypt para claves; tokens aleatorios; cookie segura bajo HTTPS |
| A03 Inyección | Consultas parametrizadas, validación y `textContent` en la interfaz |
| A04 Diseño inseguro | Multi-negocio y roles desde el diseño; límites de cantidad y de cuentas |
| A05 Configuración de seguridad incorrecta | Cabeceras, errores sin detalles internos, configuración por entorno |
| A06 Componentes vulnerables | Pocas dependencias, `package-lock.json` y `npm audit` |
| A07 Fallas de identificación y autenticación | Bloqueo, límites, política de claves, expiración de sesión, mensajes genéricos |
| A08 Fallas de integridad de software y datos | Migraciones versionadas y dependencias fijadas por `package-lock.json` |
| A09 Fallas de registro y monitoreo | Auditoría de eventos importantes |
| A10 SSRF | No aplica: el servidor no hace solicitudes a direcciones indicadas por el usuario |

## 3. ISO/IEC 27001:2022 (controles del Anexo A relacionados)

| Control | Implementación en el prototipo |
|---|---|
| A.5.15 Control de acceso, A.5.18 Derechos de acceso | Dos roles con permisos mínimos; el dueño administra a sus vendedores |
| A.5.16 Gestión de identidad, A.5.17 Información de autenticación | Cuentas individuales; claves con hash y política de claves |
| A.8.3 Restricción de acceso a la información | Aislamiento por negocio y proyección de datos por rol |
| A.8.5 Autenticación segura | Bloqueo, límites, sesiones con expiración y cierre de sesión |
| A.8.15 Registro de actividad | Tabla de auditoría |
| A.8.24 Uso de criptografía | bcrypt y tokens aleatorios; HTTPS en producción |
| A.8.28 Codificación segura | Validación, consultas parametrizadas, pruebas automáticas |

## 4. Zero Trust (resumen aplicado)

- **Verificar siempre:** cada solicitud revalida sesión, rol y negocio contra la base de datos; nada se acepta por venir de la interfaz.
- **Mínimo privilegio:** el Vendedor solo puede vender y consultar; el Dueño administra solo su negocio.
- **Asumir que puede haber una brecha:** la base de datos impide mezclar negocios aunque el código fallara; las sesiones se pueden revocar;
  las acciones quedan auditadas.

## 5. Marco normativo chileno

**Ley N° 21.663 (Marco de Ciberseguridad).** Sus obligaciones principales recaen sobre los servicios esenciales y los operadores de
importancia vital. Un minimarket no es, en principio, uno de ellos; aun así, el prototipo adopta como referencia prácticas
que la ley promueve: control de accesos, registro de eventos y gestión de vulnerabilidades. No se declara cumplimiento de la ley.

**Ley N° 21.719 (Protección de Datos Personales).** Se publicó el 13 de diciembre de 2024 y su entrada en vigencia, originalmente el
1 de diciembre de 2026, fue postergada al **15 de octubre de 2027** por la Ley N° 21.855, publicada el 23 de noviembre de 2026
(Diario Constitucional, 28 de noviembre de 2026). Cómo se relaciona con el prototipo:

| Principio | Aplicación |
|---|---|
| Licitud y finalidad | Solo se tratan datos para operar el sistema (cuentas de acceso) |
| Proporcionalidad y minimización | Se guarda únicamente nombre, correo, rol y clave con hash. **No se guardan datos de clientes finales** |
| Calidad | El dueño puede corregir nombres y desactivar cuentas |
| Seguridad y confidencialidad | Medidas de las secciones 1 a 4 |
| Responsabilidad y trazabilidad | Registro de auditoría |

Pendiente antes de operar con datos reales: aviso o política de privacidad, procedimiento para atender los derechos de las personas
(acceso, rectificación, supresión, oposición y portabilidad), plazo de conservación de datos, procedimiento de aviso de incidentes y,
si corresponde, evaluación de impacto.

## 6. Antes de publicar (lista de verificación)

- [ ] `NODE_ENV=production`, `COOKIE_SEGURA=true`, `CONFIAR_PROXY=true` y HTTPS con proxy (Caddy o Nginx).
- [ ] No ejecutar el seed de demostración; crear cuentas reales con claves nuevas y largas.
- [ ] Respaldo diario del archivo de la base de datos y prueba de restauración.
- [ ] Servidor con sistema operativo actualizado, firewall y acceso por clave pública (SSH).
- [ ] Ejecutar `npm audit` y `npm test` en cada actualización.
- [ ] Documentos de privacidad según la Ley 21.719 antes del 15 de octubre de 2027.
- [ ] Si hay varios procesos o servidores: mover el límite de solicitudes a un almacén compartido.

## 7. Límites conocidos del prototipo

- Los límites de solicitudes están en memoria (válidos para una sola instancia).
- No hay segundo factor ni recuperación de clave por correo.
- La base de datos no está cifrada en reposo (se recomienda cifrar el disco del equipo).
- SQLite acepta un solo escritor a la vez: suficiente para decenas de negocios pequeños, no para miles.
- No se hizo una prueba de penetración externa.
