# Spec 004: actualizar la app desde GitHub

## Estado

Borrador. No implementar hasta aprobar esta spec.

## Objetivo

Permitir que AliceQL avise cuando hay una versión nueva publicada
en GitHub y permita actualizarla desde la propia app, sin que el
usuario descargue el instalador a mano.

Hoy AliceQL va por la versión `0.1.7`. Ver `package.json` y
`src-tauri/tauri.conf.json`. No hay updater configurado.

## Aclaración importante sobre “cambios en la rama main”

Un commit nuevo en `main` no es, por sí solo, una actualización
instalable.

- La app instalada no puede compilar código nuevo desde GitHub.
- Solo puede instalar un instalador ya construido, firmado y
  publicado como release.
- Por eso esta spec trabaja con releases de GitHub, no con
  commits de `main`.

Para que un cambio de `main` llegue al usuario, el flujo es:

1. El cambio entra a `main`.
2. Se sube la versión en `package.json`, `src-tauri/Cargo.toml`
   y `src-tauri/tauri.conf.json`.
3. Se compila el instalador nuevo.
4. Se publica una release en GitHub con el instalador, su
   firma y el archivo `latest.json`.
5. La app consulta `latest.json` y compara versiones.

Si falta el paso 4, la app no detecta nada nuevo, aunque `main`
tenga commits recientes.

## Alcance

### Incluye

- Revisar al iniciar si hay una versión nueva en GitHub.
- Revisar de nuevo cuando el usuario pulsa un botón
  “Buscar actualizaciones”.
- Mostrar un aviso con la versión nueva disponible.
- Descargar e instalar la actualización desde la app.
- Reiniciar la app después de instalar, con confirmación del
  usuario.
- Mostrar el progreso de la descarga.
- Mostrar un error entendible si la revisión falla.

### No incluye

- Actualizar desde commits de `main` sin publicar una release.
- Actualizaciones automáticas sin aviso al usuario.
- Actualizar el código fuente ni usar `git pull` en la máquina
  del usuario.
- Publicar releases de forma automática. La publicación sigue
  siendo manual en esta versión.
- Firmar el instalador con un certificado comercial de Windows.
  Eso es “Code Signing”, un tema aparte ya anotado en
  `docs/build-instructions.md`.

## Comportamiento

### Revisión al iniciar

1. El usuario abre AliceQL.
2. La app revisa si hay una versión nueva en GitHub.
3. Si no hay versión nueva, la app no muestra nada.
4. Si hay versión nueva, la app muestra un aviso discreto con
   la versión disponible.

### Revisión manual

1. El usuario pulsa “Buscar actualizaciones”.
2. El sistema muestra un estado de carga mientras revisa.
3. Si no hay versión nueva, el sistema muestra
   “Ya estás en la última versión”.
4. Si hay versión nueva, el sistema muestra el aviso de
   actualización.
5. Si la revisión falla, el sistema muestra el error sin
   cerrar la app.

### Descargar e instalar

1. El usuario acepta la actualización en el aviso.
2. El sistema descarga el instalador nuevo.
3. El sistema muestra el progreso de la descarga.
4. El sistema verifica la firma del instalador.
5. El sistema pide confirmación para reiniciar.
6. El sistema cierra, instala y vuelve a abrir la app en la
   versión nueva.

### Casos importantes

- Sin conexión: la revisión al iniciar falla en silencio y la
  app abre normal. La revisión manual muestra el error.
- Sin release publicada: la app trata la revisión como
  “sin novedades” y no muestra un error al iniciar.
- Instalador sin firma válida: la app no lo instala y muestra
  un error.
- Descarga interrumpida: la app conserva la versión actual y
  permite reintentar.

## Contrato

No se agregan comandos Tauri propios para la lógica de
actualización. Se usa el plugin oficial de actualización de
Tauri 2.

- Plugin Rust: `tauri-plugin-updater`.
- Plugin de proceso para reiniciar: `tauri-plugin-process`.
- Paquete frontend: `@tauri-apps/plugin-updater` y
  `@tauri-apps/plugin-process`.
- Consulta principal desde TypeScript: `check()` del plugin.
  Devuelve la actualización disponible o `null`.
- Descarga e instalación: `downloadAndInstall()` del objeto
  devuelto por `check()`.
- Reinicio: `re focused()` del plugin de proceso, tras instalar.

### Fuente de actualización en GitHub

La app consulta este endpoint único:

```text
https://github.com/leonardoburgosd/aliceql/releases/latest/download/latest.json
```

El repo remoto actual es
`https://github.com/leonardoburgosd/aliceql.git`.

### `latest.json`

Cada release publicada debe incluir un archivo `latest.json`
con esta forma mínima:

```json
{
  "version": "0.1.8",
  "notes": "Notas de la versión",
  "pub_date": "2026-12-13T00:00:00Z",
  "platforms": {
    "windows-x86_64": {
      "signature": "<firma del instalador>",
      "url": "https://github.com/leonardoburgosd/aliceql/releases/download/v0.1.8/AliceQL_0.1.8_x64-setup.exe"
    }
  }
}
```

- `version` debe ser mayor que la versión instalada para que
  la app ofrezca la actualización.
- `url` apunta al instalador de la release.
- `signature` es la firma generada al compilar con la clave
  privada de actualización.

### Claves de firma

- La clave pública vive en `src-tauri/tauri.conf.json`, en
  `plugins.updater.pubkey`. Puede estar en el repo.
- La clave privada nunca vive en el repo. Vive solo en la
  máquina de quien compila las releases.
- Sin clave privada válida no se puede publicar una
  actualización que las apps ya instaladas acepten.

## Criterios de aceptación

- [ ] Dada una release publicada con `latest.json` y versión
  mayor, cuando abro la app, entonces veo un aviso con la
  versión nueva.
- [ ] Dada la misma versión instalada, cuando pulso
  “Buscar actualizaciones”, entonces veo
  “Ya estás en la última versión”.
- [ ] Dado un error de red, cuando reviso manualmente,
  entonces veo un error entendible y la app sigue abierta.
- [ ] Dada una actualización disponible, cuando acepto,
  entonces veo el progreso de descarga.
- [ ] Dado un instalador con firma inválida, cuando intento
  instalar, entonces la app no lo instala y muestra un error.
- [ ] Dada una actualización instalada, cuando reinicio,
  entonces la app abre en la versión nueva.
- [ ] Dado un commit nuevo en `main` sin release publicada,
  cuando reviso actualizaciones, entonces la app no ofrece
  nada nuevo.

## Riesgos y preguntas abiertas

- Hoy no hay ninguna release publicada en GitHub. La API
  devuelve 404 para `releases/latest` y para `latest.json`.
  Sin la primera release, esta función no tiene nada que
  detectar.
- Falta decidir quién guarda la clave privada de firma y
  dónde. Si se pierde, las apps ya instaladas no podrán
  recibir más actualizaciones.
- Falta acordar la rutina de release: subir versión en los
  tres archivos, compilar con artefactos de actualización,
  generar `latest.json` y subir instalador más firma más
  `latest.json` a la release.
- Solo hay instaladores de Windows hoy. En esta spec el
  endpoint cubre `windows-x86_64`. Otras plataformas quedan
  para cuando existan builds de macOS o Linux.
