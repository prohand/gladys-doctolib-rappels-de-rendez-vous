# Doctolib

Sus citas médicas de Doctolib en el calendario de Gladys, a partir del enlace de exportación del calendario de su cuenta. Gladys puede entonces recordarle una cita, anunciarla o mostrarla en un panel.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Doctolib** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Activar su calendario

Las citas son datos personales: cada usuario de Gladys activa la integración para sí mismo, con su propio enlace, y nadie más ve su calendario mientras no lo comparta.

1. En su cuenta de Doctolib, copie el **enlace de exportación del calendario** de sus citas (una dirección que termina en `.ics` o empieza por `webcal://`). Este enlace es privado: quien lo tenga puede leer sus citas.
2. En Gladys, abra la página de la integración Doctolib, bloque **Mis calendarios**.
3. Pegue el enlace en **Enlace de exportación del calendario**, cambie si lo desea el **Nombre del calendario** (`Doctolib` por defecto) y pulse **Activar**.

Unos segundos después aparece un calendario **Doctolib** en la vista de calendario de Gladys. Es **privado** por defecto: compártalo desde los ajustes del calendario para que lo vean el hogar y las escenas.

Cualquier enlace iCalendar funciona igual: si su cuenta de Doctolib no ofrece la exportación, añada sus citas a un calendario (Google, Outlook, Nextcloud…) y use la dirección iCal privada de ese calendario.

## Qué se sincroniza

- las citas desde hace 30 días hasta un año vista, con su hora, lugar, detalles y enlace;
- una cita cancelada, o retirada de Doctolib, desaparece de Gladys en la siguiente sincronización;
- una cita cambiada de fecha se actualiza en su sitio;
- las horas se convierten desde la zona horaria del archivo (Europe/Paris si no indica ninguna).

La integración nunca escribe en Doctolib: solo lee la exportación.

## Configuración (administrador)

- **Intervalo de sincronización (minutos)**: frecuencia con la que se vuelve a descargar cada calendario activado (de 15 a 1440, 60 por defecto).
- Botón **Sincronizar ahora**: sincroniza enseguida cada calendario activado e indica cuántas citas próximas se encontraron, o por qué ha fallado un calendario.

El estado en la parte superior de la página se pone en rojo cuando el enlace de un usuario deja de funcionar (enlace caducado, página que no es un calendario…), con el motivo.

## Escenas y paneles

Gladys no tiene disparadores, acciones de escena ni widgets propios de una integración de calendario: use las funciones de calendario integradas con el calendario Doctolib, una vez **compartido**.

- **Recordatorio de cita**: una escena con el disparador de calendario «se acerca un evento» (`calendar.event-is-coming`) en el calendario **Doctolib**, por ejemplo 60 minutos antes, y luego una acción **Enviar un mensaje** con el nombre y el lugar de la cita (variables que ofrece el editor de escenas).
- **Paneles**: el widget de calendario del panel de Gladys muestra sus próximas citas.
- **Asistente**: pregunte a Gladys cuáles son sus próximos eventos.

## Privacidad

- Gladys guarda el enlace de exportación como un campo secreto, nunca escrito en los registros.
- La integración solo contacta la dirección de su enlace, por HTTPS (los enlaces `http://` se rechazan).

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-doctolib-rappels-de-rendez-vous/issues).
