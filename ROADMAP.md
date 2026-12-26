# Roadmap de PersonalFinances

Última actualización: 24 de diciembre de 2026. Cubre el frontend y el backend.

## Pendiente inmediato

- [ ] Crear la tabla de programados: `npx prisma migrate deploy` y `npx prisma generate`, y reiniciar el backend
- [ ] Hacer commit de los cambios de la navbar y de Programados

## Prioridad alta: acceso y rutas

### Diseño de login y registro

- [ ] Rediseñar con el neumorfismo del resto de la app, en claro y oscuro
- [ ] Textos en español (hoy están en inglés)
- [ ] Errores debajo de cada campo y estado de carga en los botones
- [ ] Responsivo, y aligerar el modelo 3D y las partículas en teléfono
- [ ] Pantalla de verificación de correo con el mismo diseño

### Funcionalidad

- [ ] "Forgot password?": hoy no lleva a ningún lado. Pantallas y API para recuperar la contraseña
- [ ] "Remember me": hoy no hace nada
- [ ] Facebook, Google y GitHub: hoy los botones no hacen nada. Conectarlos o quitarlos
- [ ] Enviar de verdad el correo de verificación: la pantalla dice que se envió, pero el backend no envía correos
- [ ] Confirmar contraseña y aceptar términos al registrarse
- [ ] Límite de intentos de inicio de sesión

### Guards y sesión

- [ ] `tokenGuard`: revisarlo y comprobar que el token sea válido y no esté vencido
- [ ] Guard de invitado: si ya hay sesión, `/auth/login` lleva al inicio
- [ ] Avisar al salir de un formulario con cambios sin guardar, también al cerrar la pestaña o el diálogo
- [ ] Volver a la página que se quería abrir después de iniciar sesión
- [ ] Página 404 y página de sesión expirada
- [ ] Renovar el token una sola vez cuando varias peticiones fallan a la vez, y borrar la sesión si no se puede
- [ ] Evaluar cookies `HttpOnly` para los tokens

## 1. Que los números sean correctos

- [ ] Que cada movimiento, manual o programado, actualice el saldo de su cuenta
- [ ] Editar y eliminar transacciones, y que el saldo se corrija
- [ ] Transferencias entre cuentas propias, incluido el pago de la tarjeta, sin contarlas como ingreso o gasto

## 2. Seguridad

- [ ] Comprobar que la cuenta es del usuario al crear una transacción
- [ ] `PUT /account`: recibir el `:id` y comprobar el dueño
- [ ] CORS solo para el dominio de la app
- [ ] Decidir la duración del token: 15 minutos o 3 horas
- [ ] Verificación en dos pasos
- [ ] Exportar mis datos y eliminar mi cuenta

## 3. Pruebas

- [ ] Unitarias: ampliar las del backend y reparar las del frontend, que en su mayoría fallan
- [ ] Integración: API contra una base de datos de prueba
- [ ] E2E: registro, inicio de sesión, crear cuenta, registrar movimiento, programar nómina
- [ ] Ejecutarlas todas en CI antes de cada merge

## 4. Nube

- [ ] Quitar `localhost` de la configuración de producción (7 servicios importan `environment.development`)
- [ ] Script de arranque de producción en el backend
- [ ] Ambientes separados: desarrollo, pruebas y producción
- [ ] Despliegue automático, HTTPS y secretos fuera del código
- [ ] Respaldos automáticos de la base de datos, y probar que se pueden restaurar
- [ ] Registro de errores y alertas
- [ ] El backend debe estar siempre encendido: los programados dependen de él

## 5. Experiencia de uso

- [ ] Responsivo en todo tipo de dispositivo, probado en teléfonos reales
- [ ] Accesibilidad: teclado, contraste y lector de pantalla
- [ ] Guía de primer uso: crear cuenta, programar nómina, primer presupuesto
- [ ] Multilenguaje: textos, categorías, fechas y monedas

## 6. Funciones nuevas

- [ ] Registrar transacciones con voz, con confirmación antes de guardar
- [ ] Importar estados de cuenta (CSV o Excel) y detectar duplicados
- [ ] Exportar a Excel y PDF
- [ ] Categorías propias del usuario
- [ ] Proyección de saldo a fin de mes, usando los programados
- [ ] Compras a meses sin intereses
- [ ] App instalable (PWA) con notificaciones
- [ ] Foto del ticket en cada transacción
