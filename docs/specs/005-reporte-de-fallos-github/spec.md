# Spec 005: reporte de fallos hacia GitHub

## Estado

Borrador. No implementar hasta aprobar esta spec.

## Objetivo

Detectar fallos inesperados de la app, mostrar una ventana con los
detalles y permitir al usuario enviarlos al repositorio de GitHub
como un issue, para que se puedan revisar y corregir.

Repo: `leonardoburgosd/aliceql`, rama `main`, Issues habilitadas.

## Alcance

### Incluye

- Capturar errores del frontend que no se manejan:
  `window.onerror` y `unhandledrejection`.
- Capturar pánicos de Rust al inicio del proceso cuando sea
  posible, y guardarlos para mostrarlos al abrir la app.
- Mostrar una ventana de reporte con:
  - Resumen corto del fallo.
  - Detalle técnico (mensaje, stack trace y, si existe,
    archivo o línea).
  - Campo de texto "¿Qué estabas haciendo?".
- Botón "Copiar detalles" al portapapeles.
- Botón "Abrir en GitHub" que abre el navegador con el issue
  prellenado (`title` y `body`).
- Guardar el último reporte en un archivo local para que, si
  la app se cierra, el reporte se pueda volver a abrir.
- Incluir en el reporte: versión de la app, sistema operativo,
  fecha y hora.

### No incluye

- Enviar el reporte automáticamente a GitHub por API. No se
  pide token al usuario ni se guarda un token en la app.
- Enviar reportes sin acción del usuario. La app solo prepara
  el texto y el usuario decide abrir GitHub.
- Capturar fallos de red externos como errores de la app si ya
  tienen un mensaje visible al usuario, salvo que rompan el
  proceso.
- Subir archivos adjuntos al issue. El usuario puede copiarlos
  y pegarlos en GitHub si lo desea.
- Registrar fallos de terceros (navegador del sistema, plugins
  del SO) fuera del proceso de AliceQL.

## Comportamiento

### Fallo en el frontend

1. Ocurre un error no manejado o una promesa rechazada sin
   manejo.
2. La app guarda el reporte en un archivo local.
3. La app abre la ventana de reporte.
4. Si otra ventana ya está abierta, se actualiza ese contenido.

### Fallo en Rust al iniciar

1. La app guarda un pánico en un archivo local al arrancar.
2. Al abrir la ventana principal, la app revisa si existe ese
   archivo.
3. Si existe, muestra la ventana de reporte y luego borra el
   archivo.

### Reporte manual (opcional)

Si existe un lugar de ayuda o ajustes, se puede agregar un
botón "Enviar reporte de fallo". Esa entrada abre el último
reporte guardado, si existe. Si no hay reporte, muestra un
mensaje "No hay reportes guardados".

### Flujo del usuario en la ventana

1. El usuario ve el resumen y el detalle del fallo.
2. El usuario escribe una breve descripción de lo que hacía.
3. El usuario pulsa "Copiar detalles" o "Abrir en GitHub".
4. Si pulsa "Abrir en GitHub", el sistema construye la URL y
   abre el navegador del sistema.
5. El usuario termina de crear el issue en GitHub.

### Casos importantes

- Reporte muy largo: si el `body` pasa de 7000 caracteres,
  se recorta el detalle y se agrega una nota de que se
  recortó. El texto completo queda en el portapapeles al
  pulsar "Copiar detalles".
- Sin conexión a internet: "Abrir en GitHub" abre el
  navegador igual; si falla, el usuario usa "Copiar detalles"
  y pega en GitHub a mano.
- Reporte repetido: la app guarda solo el último reporte,
  salvo que el usuario lo haya cerrado y no lo haya enviado.
- Datos sensibles: el texto del reporte no incluye
  contraseñas de conexión ni API keys. Los campos de
  contraseña se reemplazan por `[oculto]` antes de guardar.

## Contrato

### Ruta del archivo de reporte

El archivo local vive en la carpeta de datos de la app de
Tauri:

- Windows: `%APPDATA%/com.aliceql.app/last-error-report.json`

### Formato del reporte

```json
{
  "createdAt": "2026-12-13T12:00:00Z",
  "source": "frontend" | "rust",
  "appVersion": "0.1.7",
  "os": "Windows 11",
  "summary": "Mensaje corto",
  "details": "Texto largo del error",
  "userNote": "",
  "context": {
    "screen": "workspace",
    "activeView": "editor"
  }
}
```

### URL de GitHub

Base:

```text
https://github.com/leonardoburgosd/aliceql/issues/new
```

Parámetros:

- `title`: `Bug: <resumen corto>`
- `body`: texto Markdown con versión, SO, fecha, fuente,
  contexto, nota del usuario y detalle. El texto se codifica
  como URI.

Si la URL completa supera los 7000 caracteres, el reporte usa
la URL corta y el usuario debe pegar el detalle desde el
portapapeles (la app lo copió antes o lo copia al pulsar).

### Comandos Tauri nuevos (propuestos)

- `save_crash_report(report)` → guarda el archivo local.
- `load_crash_report()` → devuelve el reporte o `null`.
- `clear_crash_report()` → borra el archivo.

Estos comandos no envían nada a internet. Solo leen y
escriben en la carpeta local de la app.

### Permisos

El `opener` ya está en `capabilities/default.json`. No se
necesitan permisos nuevos para abrir una URL.

## Criterios de aceptación

- [ ] Dado un error no manejado en el frontend, cuando ocurre,
  entonces la app guarda un reporte y muestra la ventana.
- [ ] Dado un pánico de Rust guardado al iniciar, cuando la
  app abre, entonces muestra la ventana de reporte.
- [ ] En la ventana puedo escribir una nota y verla incluida
  en el texto del issue.
- [ ] "Copiar detalles" copia el texto completo al
  portapapeles.
- [ ] "Abrir en GitHub" abre el navegador con título y cuerpo
  prellenados.
- [ ] El reporte no incluye contraseñas ni API keys visibles.
- [ ] Si el cuerpo es muy largo, la app avisa y ofrece copiar
  el detalle completo.
- [ ] Dado que no hay reporte guardado, el acceso manual no
  rompe la app.

## Riesgos y preguntas abiertas

- En Tauri 2, el momento exacto para capturar un pánico de
  Rust antes del cierre depende del hook global. Hay que
  probar en Windows si el archivo queda escrito.
- La longitud de la URL en el navegador puede variar. El
  plan usa 7000 caracteres como límite seguro.
- El tema del reporte puede ser parte de `appStore` como un
  estado global, o una ventana nueva. El plan propone un
  modal global sobre la app actual.
- Falta decidir si se agrega un botón en el menú de ayuda
  para abrir el último reporte. No es obligatorio en esta
  versión.