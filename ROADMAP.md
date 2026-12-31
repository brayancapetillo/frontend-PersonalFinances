# Roadmap de PersonalFinances

Última actualización: 31 de diciembre de 2026. Cubre el frontend y el backend.

## Pendiente inmediato

- [x] Configurar el servidor de correo en `.env.development.local` (ver `.env.example`)
- [ ] Actualizar la base de datos (cuentas archivadas, sincronización, conceptos, vales y movimientos de metas): `npx prisma migrate deploy` y `npx prisma generate`, y reiniciar el backend
- [ ] Crear las llaves de los avisos (`npx web-push generate-vapid-keys`) y ponerlas en `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`
- [x] Hacer commit de los cambios de la navbar y de Programados

## Prioridad alta: acceso y rutas

### Diseño de login y registro

- [x] Textos en español
- [x] Errores debajo de cada campo y estado de carga en los botones
- [x] Responsivo, y aligerar el modelo 3D y las partículas en teléfono
- [x] Pantalla de verificación de correo, con reenvío

### Funcionalidad

- [x] Recuperar la contraseña con un enlace por correo
- [x] "Recordarme": la sesión sigue al cerrar el navegador
- [x] Enviar el correo de verificación con Nodemailer, y pedirlo para entrar
- [x] Confirmar contraseña al registrarse, con las mismas reglas en el backend
- [ ] Escribir los términos y el aviso de privacidad, y aceptarlos al registrarse
- [x] Límite de intentos de inicio de sesión

### Guards y sesión

- [x] `tokenGuard`: revisarlo y comprobar que el token sea válido y no esté vencido
- [x] Guard de invitado: si ya hay sesión, `/auth/login` lleva al inicio
- [x] Avisar al salir de un formulario con cambios sin guardar, también al cerrar la pestaña o el diálogo
- [x] Volver a la página que se quería abrir después de iniciar sesión
- [x] Página 404 y página de sesión expirada
- [x] Renovar el token una sola vez cuando varias peticiones fallan a la vez, y borrar la sesión si no se puede
- [x] Evaluar cookies `HttpOnly` para los tokens: convienen, ver Seguridad

## 1. Que los números sean correctos

- [x] Que cada movimiento, manual o programado, actualice el saldo de su cuenta
- [x] Editar y eliminar transacciones, y que el saldo se corrija
- [x] Transferencias entre cuentas propias, incluido el pago de la tarjeta, sin contarlas como ingreso o gasto
- [x] Editar una cuenta: nombre, banco, número, saldo, y el límite y las fechas de las tarjetas
- [x] Fechas de corte y de pago que avanzan solas cada mes
- [x] Archivar una cuenta con movimientos, sin perder su historial
- [x] Cuentas de vales de despensa, con su emisor, y efectivo sin número de cuenta
- [x] Metas que siguen el saldo de una cuenta, o con abonos y retiros propios que se pueden corregir
- [x] Metas y presupuestos en ventanas, y todos los montos con formato de moneda

## 2. Seguridad

- [x] Comprobar que la cuenta es del usuario al crear una transacción
- [x] `PUT /account`: recibir el `:id` y comprobar el dueño
- [x] CORS solo para el dominio de la app
- [x] Decidir la duración del token: 15 minutos
- [x] Guardar el token de renovación en una cookie `HttpOnly`
- [x] Verificación en dos pasos, con aplicación de autenticación y códigos de respaldo

## 3. Pruebas

- [x] Unitarias: ampliar las del backend y reparar las del frontend
- [x] Integración: API contra una base de datos de prueba
- [x] E2E: registro, inicio de sesión, crear cuenta, registrar movimiento, programar nómina
- [ ] Ejecutarlas todas en CI antes de cada merge

## 4. Experiencia de uso

- [x] Responsivo en todo tipo de dispositivo
- [ ] Probarlo en teléfonos reales
- [x] Accesibilidad: teclado, contraste y lector de pantalla
- [x] Guía de primer uso: crear cuenta, programar nómina, primer presupuesto
- [x] Multilenguaje: textos, categorías, fechas y monedas
- [x] Cinco diseños para elegir en Configuración, Apariencia: Original, Cristal, Aqua, Ártico e Iris

## 5. Funciones nuevas

- [x] Registrar transacciones con voz, con confirmación antes de guardar
- [x] Importar estados de cuenta (CSV o Excel) y detectar duplicados
- [x] Exportar a Excel y PDF
- [x] Categorías propias del usuario
- [x] Proyección de saldo a fin de mes, usando los programados
- [x] Compras a meses sin intereses
- [x] App instalable (PWA) con notificaciones
- [x] Foto del ticket en cada transacción
- [x] Usar la aplicación con el servidor apagado, y sincronizar cuando vuelve, sin repetir nada
- [x] Concepto y nota en cada movimiento: el concepto se autocompleta con lo que ya se usó
- [x] Dona de gasto por categoría, con su desglose por concepto, y unir o renombrar conceptos

## 6. Nube

- [x] Quitar `localhost` de la configuración de producción (los servicios ya usan la misma dirección)
- [x] Script de arranque de producción en el backend
- [x] Ambientes separados: desarrollo, pruebas y producción
- [ ] Confirmar que los avisos llegan al iPhone: Configuración, Aplicación, Enviar aviso de prueba
- [ ] Despliegue automático, HTTPS y secretos fuera del código
- [ ] Respaldos automáticos de la base de datos, y probar que se pueden restaurar
- [ ] Registro de errores y alertas
- [x] Backend como servicio de Windows, que registra lo programado al encender la computadora: `npm run service:publish` y `npm run service:install` en el backend
