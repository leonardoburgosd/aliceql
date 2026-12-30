# Data Weaver (AliceQL)

Estudio de bases de datos de escritorio rápido, moderno y ligero construido con **Rust**, **Tauri 2**, **React 19**, **TypeScript** y **Tailwind CSS**.

Inspirado en la interfaz y experiencia de VS Code según las especificaciones de diseño en [`docs/blueprint.md`](docs/blueprint.md) y [`docs/troubleshooting.md`](docs/troubleshooting.md).

---

## ⬇️ Descarga e Instalación (Windows)

Los instaladores se publican en **[GitHub Releases](https://github.com/leonardoburgosd/aliceql/releases)** (ya no se versionan en el repo):

| Instalador | Descripción |
| --- | --- |
| **`AliceQL_<versión>_x64-setup.exe`** | Recomendado. Instalador NSIS con desinstalador incluido. |
| **`AliceQL_<versión>_x64_en-US.msi`** | Instalador MSI tradicional (Windows Installer / GPO). |

1. Abre la [última release](https://github.com/leonardoburgosd/aliceql/releases/latest) y descarga el instalador desde *Assets*.
2. Ejecútalo y sigue el asistente. Requiere **WebView2** (ya incluido en Windows 11 y en Windows 10 actualizado).
3. Abre **AliceQL** desde el menú Inicio.

> A partir de la versión con updater, la propia app avisa de las versiones nuevas con un icono de descarga en la barra superior y las instala desde el diálogo de actualización. Para publicar una versión nueva: `scripts/publish-release.ps1` (ver [ADR-006](docs/decisions/README.md#adr-006-github-releases-como-canal-de-distribución-y-auto-actualización)).

---

## ⬇️ Descarga e Instalación (Linux)

Los instaladores (x86_64 / amd64) se publican en **[GitHub Releases](https://github.com/leonardoburgosd/aliceql/releases)**:

| Instalador | Descripción |
| --- | --- |
| **`AliceQL_<versión>_amd64.deb`** | Paquete Debian/Ubuntu. Recomendado para Debian, Ubuntu y derivados. |
| **`AliceQL_<versión>_amd64.AppImage`** | Ejecutable portable. No requiere instalación. |
| **`AliceQL-<versión>-1.x86_64.rpm`** | Paquete RPM. Para Fedora, RHEL, openSUSE y derivados. |

### Instalación

Descarga el paquete desde la [última release](https://github.com/leonardoburgosd/aliceql/releases/latest) y ejecuta:

**Debian / Ubuntu (.deb):**

```bash
sudo apt install ./AliceQL_0.1.8_amd64.deb
# o, si ya está descargado:
sudo dpkg -i AliceQL_0.1.8_amd64.deb
```

**RPM (Fedora / RHEL / openSUSE):**

```bash
sudo rpm -i AliceQL-0.1.8-1.x86_64.rpm
# o con dnf:
sudo dnf install ./AliceQL-0.1.8-1.x86_64.rpm
```

**AppImage (portable):**

```bash
chmod +x AliceQL_0.1.8_amd64.AppImage
./AliceQL_0.1.8_amd64.AppImage
```

> Requiere las librerías del sistema usadas por Tauri/WebKitGTK (por ejemplo `libwebkit2gtk-4.1`, `libgtk-3`). En la mayoría de distribuciones modernas ya están instaladas. Si falta alguna, el instalador `.deb` la declara como dependencia.

> Los instaladores corresponden a la versión **0.1.8**. Para regenerarlos en Linux: `npm run tauri build` (ver [Generar Instalador de Producción](#-generar-instalador-de-producción)) y publicarlos con `./scripts/publish-release.sh`.

---

## 🚀 Características Implementadas

1. **Soporte Nativo Multi-Motor**:
   - **PostgreSQL**: Conectividad asíncrona de alto rendimiento con `sqlx` (soporte de schemas, tipos json, uuids, timestamps, etc.).
   - **Microsoft SQL Server (MSSQL)**: Implementación de protocolo TDS nativo mediante `tiberius` (soporte de schemas `dbo`, autenticación mixta, trust server certificate, etc.).

2. **Gestión de Conexiones (Connection Management)**:
   - Registrar, editar, eliminar y almacenar múltiples conexiones localmente.
   - Botón **"Probar Conexión"** con diagnósticos y tips automáticos ante fallas comunes.
   - Detección y listado automático de bases de datos disponibles en el servidor remoto o local.

3. **Explorador de Esquemas (Schema Explorer)**:
   - Árbol jerárquico colapsable: **Bases de datos ➔ Esquemas ➔ Tablas / Vistas ➔ Columnas (con tipos de datos, Llaves Primarias 🔑 y Nullability) ➔ Procedimientos Almacenados / Rutinas**.
   - Acciones rápidas contextuales por tabla:
     - *Ver primeras 100 filas* (`SELECT TOP 100` / `LIMIT 100`)
     - *Generar consulta SELECT completa*
     - *Copiar nombre de tabla o columna*
     - Buscador / filtro en tiempo real.

4. **Editor SQL con IntelliSense Profesional**:
   - Integración con **Monaco Editor** (el mismo núcleo de editor de VS Code).
   - **IntelliSense Contextual**: Autocompletado inteligente de palabras clave SQL, nombres de esquemas, tablas, vistas, columnas con su tipo de dato y descripción, y stored procedures de la base de datos conectada.
   - Atajos de teclado: `Ctrl + Enter` / `Cmd + Enter` o `F5` para ejecutar la consulta completa o únicamente la selección actual.
   - Pestañas múltiples de consulta independientes.

5. **Visualizador de Datos (Data Viewer & Grid)**:
   - Grilla tabular de resultados con filas numeradas, soporte de ordenamiento y visualización especial para valores `NULL` y booleanos.
   - Métricas de ejecución: tiempo de respuesta en milisegundos (`ms`), filas afectadas/devueltas.
   - Filtro rápido de resultados sobre las filas retornadas.
   - Exportación de resultados a formatos **CSV** y **JSON**.
   - Panel inferior colapsable, redimensionable y maximizable.

6. **Guía de Solución de Problemas (Troubleshooting Integrado)**:
   - Modal de ayuda con soluciones detalladas a problemas frecuentes (puertos 1433/5432, TCP/IP en SQL Server Configuration Manager, certificados, firewall y permisos).

---

## 🛠️ Comandos de Desarrollo

```bash
# Instalar dependencias de frontend
npm install

# Iniciar en modo desarrollo (Tauri + React + Vite)
npm run tauri dev

# Compilar solo el frontend
npm run build

# Compilar la aplicación de escritorio final (Windows .exe / .msi)
npm run tauri build
```


---

## 📦 Generar Instalador de Producción

### Requisitos para Compilar

Para generar el instalador de escritorio necesitas:

1. **Node.js** 18+ y npm ✅
2. **Rust** y Cargo → Instalar desde [rustup.rs](https://rustup.rs/)
3. **Visual Studio Build Tools** → Incluir "Desktop development with C++" y Windows SDK

### Verificar tu Entorno

Ejecuta este comando para verificar que tienes todo lo necesario:

```bash
npm run check-env
```

Este script verificará automáticamente:
- ✓ Node.js y npm
- ✓ Rust y Cargo
- ✓ Visual Studio Build Tools y MSVC
- ✓ Windows SDK y `msvcrt.lib`
- ✓ WebView2
- ✓ Dependencias del proyecto

### Generar el Instalador

Una vez que tu entorno esté configurado correctamente:

```bash
npm run tauri build
```

Los instaladores se generarán en `src-tauri/target/release/bundle/`:
- **MSI** (`AliceQL_0.1.0_x64_en-US.msi`): Instalador tradicional de Windows
- **NSIS** (`AliceQL_0.1.0_x64-setup.exe`): Instalador moderno con desinstalador
- **Portable** (`aliceql.exe`): Ejecutable standalone sin instalación

### ⚠️ Solución de Problemas

Si encuentras errores de compilación como:
- `error: linking with 'link.exe' failed`
- `no se puede abrir el archivo 'msvcrt.lib'`
- `error: could not compile 'serde'`

Consulta la guía detallada en **[docs/build-instructions.md](docs/build-instructions.md)** donde encontrarás:
- Instrucciones paso a paso para configurar Visual Studio Build Tools
- Cómo instalar correctamente el Windows SDK
- Soluciones a problemas comunes de compilación
- Verificación de componentes instalados

---

## 📚 Documentación Adicional

- [Instrucciones de Build](docs/build-instructions.md) - Guía detallada para generar instaladores
- [Arquitectura](docs/architecture.md) - Estructura del proyecto
- [Guía de Componentes](docs/component-guidelines.md) - Convenciones de desarrollo
- [Sistema de Diseño](docs/design-system.md) - Tokens y estilos
- [Troubleshooting](docs/troubleshooting.md) - Solución de problemas comunes
