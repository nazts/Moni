# Pruebas Offline + Android (manual)

## Objetivo
Verificar que al matar la app en segundo plano y volver a abrir sin internet, la app no se queda cargando y usa datos locales.

## Escenario A: Reapertura offline tras matar app
1. Abrir app con internet y entrar a Transacciones.
2. Confirmar que hay datos cargados.
3. Cerrar app desde recientes (forzar cierre / swipe away).
4. Desactivar internet (modo avion o WiFi+datos OFF).
5. Abrir app de nuevo.
6. Resultado esperado:
- No debe quedarse en loading infinito.
- Debe abrir con sesion local si existia.
- Debe mostrar hasta 50 transacciones recientes desde cache.

## Escenario B: Crear transaccion offline y sincronizar
1. Con internet OFF, crear una transaccion.
2. Verificar badge local/offline en el movimiento.
3. Activar internet.
4. Resultado esperado:
- La cola se sincroniza.
- El movimiento permanece visible y consistente.

## Escenario C: Recordatorios Android
1. En Cuentas, crear recordatorio con fecha futura y dias antes.
2. Aceptar permisos de notificaciones.
3. Resultado esperado:
- Se programa una notificacion local para el recordatorio.
- Existe una notificacion diaria de resumen (20:00).

## Escenario D: Admin supervisión
1. Entrar con usuario admin a /admin.
2. Resultado esperado:
- Se ven pestañas: Resumen, Usuarios, Movimientos, Notificaciones.
- No hay formularios de transacciones/gastos de usuario final.
- Se puede enviar notificacion de sistema.
