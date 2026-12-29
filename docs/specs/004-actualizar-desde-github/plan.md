# Plan 004: actualizar la app desde GitHub

Referencia: `spec.md` de esta carpeta.

## Resumen del cambio

Agregar el plugin oficial de actualización de Tauri 2 con
GitHub Releases como única fuente. La app compara su versión
con `latest.json` de la última release, y si hay una mayor,
muestra un **icono de descarga en la barra superior** y
permite descargar e instalar la actualización tras confirmar.

La publicación también cambia: en lugar de subir binarios a
`installers/` dentro del repo, se ejecuta
`scripts/publish-release.ps1` (o `.sh`), que compila, genera
`latest.json` y crea la release `vX.Y.Z` en GitHub con `gh`.
`installers/` deja de versionarse.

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

### Release en GitHub (script, no proceso manual)

Por cada versión nueva:

1. Subir la versión en `package.json`,
   `src-tauri/Cargo.toml` y `src-tauri/tauri.conf.json`.
2. Ejecutar `scripts/publish-release.ps1` (Windows) o
   `scripts/publish-release.sh` (Linux), que:
   - valida que los tres archivos tengan la misma versión;
   - comprueba `gh auth status`;
   - compila con `npm run tauri build` y la clave privada de
     actualización;
   - recoge instaladores y `.sig` de
     `src-tauri/target/release/bundle/`;
   - genera `latest.json` (`windows-x86_64` y
     `linux-x86_64` cuando existan sus artefactos);
   - crea la release `vX.Y.Z` con `gh release create` y
     sube todo;
   - verifica el endpoint `latest.json`.
3. El script no hace `git push` ni sube nada al repo.

El flujo se documenta en `docs/decisions/` como ADR al
cerrar la spec. `installers/` se agrega a `.gitignore`
(quitan las excepciones `!installers/*`) para que los
binarios vivan solo en la release.

### Icono de descarga en la barra superior

- Componente `src/components/layout/UpdateIcon.tsx`: icono
  lucide `Download` renderizado en `AppHeader.tsx` junto al
  botón MCP, solo cuando `useUpdateStore` tiene una
  actualización disponible; con punto de color y tooltip con
  la versión; al pulsarlo abre el diálogo de actualización.
- Estado global: `src/stores/useUpdateStore.ts` (zustand)
  con `status` (`idle | checking | available | downloading |
  installed | error`), `update`, `progress`, `error` y las
  acciones `check`, `download`, `restart`.
- Hook `useAppUpdater` (bajo `src/app/`): ejecuta el check
  una sola vez al iniciar, en segundo plano, y falla en
  silencio.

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

1. Claves de actualización (par Ed25519, privada fuera del
   repo). Verificar: pública lista para `tauri.conf.json`.
2. Rust: plugins y configuración. Verificar con
   `cargo check`.
3. Capabilities y claves públicas. Verificar con
   `cargo check`.
4. Frontend: servicio, store y hook. Verificar con
   `npm run build`.
5. Frontend: icono en AppHeader y diálogo con progreso.
   Verificar con `npm run build`.
6. Script `publish-release` (`.ps1` y `.sh`) y `.gitignore`
   de `installers/`. Verificar: ejecución en seco con
   `--dry-run` y `git status` limpio.
7. ADR en `docs/decisions/` con la rutina de release.
8. Publicar una release de prueba y validar el flujo
   completo contra GitHub real.
