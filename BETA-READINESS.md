# Preparación de la beta de FORJA

## Estado

La recuperación de los entrenamientos con Google ha sido confirmada por el propietario. La apertura a nuevos usuarios sigue pendiente de los requisitos de servidor y contacto indicados abajo.

## Correcciones aplicadas en v66

- Los botones de sincronización, reconexión, reintento de Google y cierre de sesión ya invocan sus acciones.
- Las respuestas de sincronización pendientes se ignoran si la sesión cambia.
- Los cambios realizados durante una subida se vuelven a sincronizar.
- Los errores al guardar por falta de espacio se muestran al usuario.
- Se conserva una copia local antes de importar o combinar historiales y se puede descargar desde Ajustes.
- Las importaciones y copias remotas se validan antes de combinarlas.
- Se conserva el último correo utilizado sin conservar una sesión caducada.
- El inicio sin datos explica cómo registrar y terminar una sesión y ofrece recuperar una cuenta existente.
- Ajustes incluye ayuda, comunicación de fallos y explicación del almacenamiento.

## Comprobaciones realizadas

Prueba automatizada en Microsoft Edge con datos ficticios, tamaños de 390 × 844 y 1280 × 900. Se completaron 18 comprobaciones sin errores JavaScript.

Se comprobó el inicio vacío, guardar una rutina, comenzar un entrenamiento, marcar series, ocultar la acción de borrado, terminar y guardar la sesión, generar y validar una copia, rechazar datos dañados, combinar historiales, conservar eliminaciones, cerrar sesión con una petición pendiente mediante el botón visible, recordar el correo, reprogramar cambios durante una subida y conservar el historial ante un fallo de red. Se comprobó además el ancho móvil, el formulario de carpetas y la navegación de la gráfica con teclado.

Las peticiones de sincronización de estas pruebas están simuladas. No se utilizaron datos de producción. No sustituyen la comprobación de dos dispositivos reales conectados simultáneamente ni una prueba física en iPhone y Android.

## Pendiente antes de abrir la beta pública

1. Habilitar eliminación completa de cuenta en Cloudflare, con revocación de sus sesiones, y verificarla con una cuenta de prueba. Actualmente solo se eliminan registros individuales del historial.
2. Impedir que dos dispositivos sobrescriban simultáneamente una copia remota. El servidor actual hace una escritura incondicional. Debe incorporar una revisión por cuenta y rechazar la escritura de una revisión antigua para que el cliente vuelva a combinar los cambios.
3. Completar la identificación del responsable. El propietario ha creado `forja.entrena.soporte@gmail.com`, incorporado como contacto de privacidad y soporte en v67. No se ha comprobado el envío o la recepción de mensajes.
4. Probar inicio de sesión, cierre y recuperación con una cuenta de beta en Safari/iPhone y Chrome/Android, además de recuperación tras borrar el almacenamiento de un dispositivo de prueba.

El proyecto del servidor se encuentra en `C:/Users/corre/forja-push`. La última consulta de administración devolvió falta de autenticación en Cloudflare. No se han modificado ni transferido copias de producción durante esta revisión.

## Publicación

Publicar v66 mejora la aplicación existente. No supone haber abierto la beta ni haber completado los puntos anteriores. La página de privacidad describe expresamente las opciones que aún están pendientes.
