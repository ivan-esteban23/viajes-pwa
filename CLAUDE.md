# Viajes PWA: instrucciones para Claude Code

## Qué es este proyecto

Una PWA (aplicación web instalable en el celular) para guardar los viajes e itinerarios personales de Iván: destinos, fechas, días, actividades y enlaces de reserva. Uso personal, desde el celular de Iván. Versión 1 sin cuentas, sin servidor y sin sincronización en la nube.

Documento de referencia completo: la guía de proyecto "Guía de proyecto: PWA de itinerarios de viaje" (https://claude.ai/artifact/PCrT1RzWofdzyrbgryrzQh). Si hay conflicto entre esta guía y la guía de proyecto, pregunta antes de decidir.

## Diseño de referencia

- Base visual: plantilla "Travel App Prototype" de Taryn Cowart (Figma Community), variante **Version 2 Scan & save**. Es una lista de tarjetas con miniatura, nombre, datos y botón de guardar, que se parece a una lista de viajes e itinerarios.
- La plantilla es solo referencia de estructura y estilo. No copiar imágenes ni textos de la plantilla: usar contenido propio y colores propios.
- Antes de construir una pantalla, revisa su diseño en Figma con el plugin conectado (get_design_context o get_screenshot), si está disponible.

## Alcance de la versión 1

- Crear, editar y borrar viajes (nombre, destino, fecha de inicio, fecha de fin, notas).
- Agregar, editar y borrar días dentro de un viaje.
- Agregar, editar y borrar actividades dentro de un día (hora, título, lugar, nota, enlace de reserva).
- Lista de viajes ordenada por fecha de inicio, con búsqueda por nombre o destino.
- Respaldo: exportar e importar un viaje completo en JSON.
- Funcionar sin conexión y poder instalarse en la pantalla de inicio.

Fuera de alcance en la versión 1: cuentas, sincronización, compartir con otras personas, reservas en línea, notificaciones.

## Modelo de datos

- Viaje: id, nombre, destino, fecha_inicio, fecha_fin, notas, creado_en.
- Día: id, viaje_id, fecha, título.
- Actividad: id, dia_id, hora, título, lugar, nota, enlace. Campos opcionales: tipo (hotel, ryokan, restaurante, tour, transporte, otro), nivel ($, $$, $$$, referencial) y foto (ruta en `fotos/`).
- Viaje: además admite el campo opcional foto (ruta en `fotos/`).
- Almacenamiento: IndexedDB, con los almacenes `viajes`, `dias` y `actividades`, y los índices `viaje_id` y `dia_id`.
- Viaje demo: `demo/japon-demo.json` (ficticio), se carga desde el menú Respaldo.
- Formato del respaldo JSON: `{ "version": 1, "viajes": [], "dias": [], "actividades": [] }`.

## Stack y estructura

- HTML, CSS y JavaScript sin frameworks ni dependencias de runtime.
- Archivos en la raíz: `index.html`, `styles.css`, `app.js`, `db.js`, `manifest.webmanifest`, `sw.js`.
- Íconos en `icons/`: `icon-192.png` e `icon-512.png`.
- No agregar bundlers, frameworks ni librerías sin preguntar antes.
- Cada pantalla vive en `app.js` como función de render; no dividir en módulos mientras la app quepa en pocos archivos.

## Reglas de trabajo

- Escribe la interfaz, los textos y los comentarios en español.
- Las fechas se guardan en formato ISO (`YYYY-MM-DD`) y se muestran en formato chileno (día/mes/año).
- Sin datos personales en el repositorio: no subas viajes reales, reservas, números de pasaporte ni contraseñas. Los datos de prueba deben ser ficticios.
- No agregues claves de API ni secretos. No hay backend en la versión 1.
- Antes de considerar terminada una tarea, prueba en el navegador: crear un viaje, agregar días y actividades, recargar la página y comprobar que los datos siguen.
- Para la PWA, verifica: HTTPS en la URL publicada, `manifest.webmanifest` válido, `sw.js` registrado y la app abriendo sin conexión.
- Commits pequeños, con mensajes en español y en tiempo presente (por ejemplo, "Agrega almacenamiento de viajes en IndexedDB").
- No hagas push a `main` sin confirmación de Iván.

## Publicación

- Hosting previsto: GitHub Pages, desde la rama `main`. Si cambia, actualizar esta sección.
- La URL pública debe ser HTTPS para que la app se pueda instalar en el celular.

## Criterios de aceptación (versión 1)

1. Crear un viaje, agregar dos días y tres actividades; aparecen ordenados por fecha y hora.
2. Cerrar y volver a abrir la app: los datos siguen ahí.
3. Con el celular en modo avión, la app abre y muestra los viajes.
4. La app se puede instalar y se abre sin barra del navegador.
5. Exportar un respaldo, borrar los datos e importar el respaldo sin pérdida.
6. La URL usa HTTPS y el ícono se ve bien en la pantalla de inicio.

## Preguntas abiertas

- Hosting final: GitHub Pages, Netlify o Vercel.
- ¿Las fotos de cada destino serán propias o se usarán solo colores e íconos?
- ¿La app será solo en español o también en inglés?
