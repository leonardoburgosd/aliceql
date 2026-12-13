# Plan 004: actualizar la app desde GitHub

Referencia: `spec.md` de esta carpeta.

## Resumen del cambio

Agregar el plugin oficial de actualización de Tauri 2 con
GitHub Releases como única fuente. La app compara su versión
con `latest.json` de la última release, y si hay una mayor,
descarga el instalador firmado y lo instala tras confirmar.

No se implementa el mecanismo de publicación. Solo se deja
preparada la app para consumir releases ya publicadas.

## Decisión técnica

Usar `tauri-plugin-updater` más `tauri-plugin-process`.

Motivos:

- Es el mecanismo oficial de Tauri 2 para actualizaciones.
- Verifica la firma Ed25519 del instalador antes de instalar.
  Esto no se puede desactivar.
- Lee un `latest.json` estático. No hace falta un servidor
  propio ni una base de datos.
- GitHub Releases ya hospeda el repo
  `leonardoburgosd/aliceql`.

Alternativa descartada en esta versión: consultar la API de
GitHub o un webhook para detectar commits en `main`. Eso no
instala nada usable, porque un commit no es un instalador.

## Impacto por capa

### Rust (`src-tauri/`)

- Dependencias: `src-tauri/Cargo.toml` — agregar
  `tauri-plugin-updater = "2"` y
  `tauri-plugin-process = "2"`.
- Registro: `src-tauri/src/lib.rs` — registrar ambos plugins
  en el `Builder`, junto a `opener` y `dialog`.
- Configuración: `src-tauri/tauri.conf.json`:
  - `bundle.createUpdaterArtifacts: true` para generar
    instalador de actualización y su firma al compilar.
  - `plugins.updater.active: true`.
  - `plugins.updater.endpoints` con la URL de GitHub:
    `https://github.com/leonardoburgosd/aliceql/releases/latest/download/latest.json`.
  - `plugins.updater.pubkey` con el contenido de la clave
    pública. Nunca una ruta a un archivo.
  - `plugins.updater.dialog: false`. El diálogo lo muestra
    la app, con textos propios, no el plugin.
- Capabilities: `src-tauri/capabilities/default.json` —
  agregar `updater:default`, `updater:allow-check`,
  `updater:allow-download-and-install`,
  `process:allow-restart` y `process:default` según lo que
  exijan los permisos del plugin instalado.
- Modelos y comandos propios: sin cambios. No se crea un
  comando Tauri para actualizaciones.

### Frontend: servicios y tipos

- Dependencias: `package.json` — agregar
  `@tauri-apps/plugin-updater` y `@tauri-apps/plugin-process`.
- Plataforma: crear `src/services/platform/updaterService.ts`
  como único lugar que importa los plugins. Ningún componente
  importa `@tauri-apps/plugin-updater` directo, por la misma
  regla que hoy prohíbe `invoke` en componentes.
- Interfaz del servicio:
  - `checkForUpdate()` → actualización disponible o `null`.
  - `downloadAndInstall(update, onProgress)` → descarga,
    verifica e instala.
  - `restartApp()` → reinicia tras instalar.
- Tipos: reutilizar el tipo de actualización del plugin.
  Solo se define un tipo local si hace falta simplificar
  `version` y `body` para la interfaz.

### Frontend: funcionalidad

- Feature: `src/features/workspace/` o un hook global bajo
  `src/app/`, según dónde viva mejor el arranque de la app.
  No se crea una feature nueva solo para esto.
- Hook: `useAppUpdater` — ejecuta la revisión al iniciar,
  una sola vez, y expone `update`, `status` y las acciones
  de revisar, descargar y reiniciar.
- Componentes:
  - Aviso de actualización disponible en la barra o pie de
    la ventana principal.
  - Diálogo/modal al aceptar: progreso de descarga,
    botones “Actualizar ahora”, “Más tarde” y “Reiniciar”.
  - Reutilizar primitivos de `src/components/ui/` y estados
    de carga, error y vacío.
- Ajustes: botón “Buscar actualizaciones” en la pantalla de
  ajustes o ayuda, si ya existe un punto natural. Si no
  existe, el aviso al iniciar y una entrada en el menú de
  ayuda alcanzan para esta versión.

### Release en GitHub (proceso, no código)

Por cada versión nueva:

1. Subir la versión en `package.json`,
   `src-tauri/Cargo.toml` y `src-tauri/tauri.conf.json`.
2. Compilar con `npm run tauri build` usando la clave
   privada de actualización.
3. Crear la release `vX.Y.Z` en GitHub.
4. Subir el instalador, su archivo de firma y `latest.json`.
5. Comprobar que el endpoint responde con la versión nueva.

Este proceso se documenta en `docs/decisions/` como ADR al
cerrar la spec. No se automatiza en esta versión.

## Reutilización

- Se reutiliza el patrón de servicios de plataforma:
  `databaseService` ya concentra el acceso nativo. El
  servicio nuevo sigue esa misma regla.
- Se reutiliza `src/services/platform/` para los imports de
  Tauri. Nada nuevo llama a plugins desde componentes.
- Se reutilizan los primitivos de interfaz de
  `src/components/ui/` para el aviso y el diálogo.

## Compatibilidad

- Versión instalada sin updater: la `0.1.7` actual no se
  puede actualizar sola, porque no trae el plugin. La
  primera versión con updater se instala a mano una vez.
  Desde ahí en adelante, las siguientes sí podrán
  actualizarse desde la app.
- Datos guardados: la actualización no toca conexiones ni
  ajustes. El instalador reemplaza el programa, no los datos.
- Versiones anteriores: sin impacto. Las conexiones
  PostgreSQL, SQL Server y, si se aprueba, MySQL u Oracle,
  no cambian por esta spec.
- Sin release publicada: la revisión devuelve “sin
  novedades” al iniciar y un mensaje claro al revisar a
  mano. La app no muestra errores al abrir.

## Orden de implementación

1. Rust: plugins y configuración. Verificar con
   `cargo check`.
2. Capabilities y claves públicas. Verificar con
   `cargo check`.
3. Frontend: servicio y hook. Verificar con
   `npm run build`.
4. Frontend: aviso, diálogo y botón manual. Verificar con
   `npm run build`.
5. Publicar una release de prueba y validar el flujo
   completo contra GitHub real.
