# Instrucciones para Generar el Instalador de AliceQL

Este documento explica cómo generar el instalador de escritorio de AliceQL para Windows.

## Requisitos Previos

### 1. Node.js y npm
- Node.js versión 18 o superior
- npm viene incluido con Node.js

### 2. Rust
- Instalar desde: https://rustup.rs/
- Ejecutar: `rustup default stable`

### 3. Visual Studio Build Tools (Windows)
**IMPORTANTE**: Este es el requisito que actualmente está causando problemas en tu sistema.

Necesitas instalar las herramientas de compilación de Visual Studio con los componentes correctos:

#### Opción A: Visual Studio 2022 Community (Recomendado)
1. Descargar desde: https://visualstudio.microsoft.com/downloads/
2. Durante la instalación, seleccionar:
   - **Desktop development with C++**
   - En "Installation details", asegurarse de incluir:
     - MSVC v143 - VS 2022 C++ x64/x86 build tools
     - Windows 10/11 SDK (la versión más reciente)
     - C++ CMake tools for Windows

#### Opción B: Visual Studio Build Tools standalone
1. Descargar desde: https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022
2. Instalar con los mismos componentes mencionados arriba

### 4. WebView2 (Generalmente ya instalado en Windows 10/11)
- Si no está instalado: https://developer.microsoft.com/microsoft-edge/webview2/

## Pasos para Generar el Instalador

### 1. Verificar Dependencias

```powershell
# Verificar Node.js
node --version

# Verificar npm
npm --version

# Verificar Rust
rustc --version
cargo --version

# Verificar Visual Studio Build Tools
# Debe existir este directorio:
dir "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Tools\MSVC"
```

### 2. Instalar Dependencias del Proyecto

```powershell
cd E:\Personal\aliceql
npm install
```

### 3. Compilar la Aplicación Frontend

```powershell
npm run build
```

Esto generará los archivos optimizados en la carpeta `dist/`.

### 4. Generar el Instalador

```powershell
npm run tauri build
```

Este comando:
1. Compila el frontend (TypeScript + React + Vite)
2. Compila el backend (Rust + Tauri)
3. Genera los instaladores en `src-tauri/target/release/bundle/`

## Archivos Generados

Después de una compilación exitosa, encontrarás:

### Ejecutable Portable
- `src-tauri/target/release/aliceql.exe`
- No requiere instalación, se puede ejecutar directamente

### Instalador MSI (Windows Installer)
- `src-tauri/target/release/bundle/msi/AliceQL_0.1.0_x64_en-US.msi`
- Instalador tradicional de Windows
- Se instala en `C:\Program Files\AliceQL`

### Instalador NSIS
- `src-tauri/target/release/bundle/nsis/AliceQL_0.1.0_x64-setup.exe`
- Instalador más moderno y personalizable
- Incluye opción de desinstalación

## Solucionar Problemas Comunes

### Error: "no se puede abrir el archivo 'msvcrt.lib'"

Este es el error actual que estás experimentando. Significa que las Build Tools de Visual Studio no están configuradas correctamente.

**Solución**:
1. Abre "Visual Studio Installer"
2. Clic en "Modify" en tu instalación de Visual Studio
3. Verifica que esté seleccionado: **Desktop development with C++**
4. En "Installation details" a la derecha, verifica:
   - ✅ MSVC v143 - VS 2022 C++ x64/x86 build tools
   - ✅ Windows 11 SDK (10.0.26100.0) o la versión más reciente disponible
5. Clic en "Modify" para instalar los componentes faltantes
6. Reiniciar el sistema
7. Intentar nuevamente: `npm run tauri build`

### Error: "linking with `link.exe` failed"

Similar al anterior, relacionado con las Build Tools de Visual Studio.

### Error de Permisos

Si ves errores de permisos:
```powershell
# Ejecutar PowerShell como Administrador
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### Build Lento

La primera compilación puede tomar 5-10 minutos porque Cargo (Rust) compila todas las dependencias.
Las compilaciones subsecuentes serán mucho más rápidas (1-2 minutos).

## Comandos Útiles

### Limpiar Builds Anteriores
```powershell
# Limpiar frontend
npm run clean  # (si existe el script)
Remove-Item -Recurse -Force dist

# Limpiar backend Rust
cd src-tauri
cargo clean
cd ..
```

### Build de Desarrollo (sin optimizaciones)
```powershell
npm run tauri build -- --debug
```

Genera un build más rápido pero con archivos más grandes, útil para pruebas.

### Verificar la Configuración de Tauri
```powershell
npm run tauri info
```

Muestra información del sistema y configuración de Tauri.

## Configuración del Instalador

La configuración del instalador está en `src-tauri/tauri.conf.json`:

```json
{
  "productName": "AliceQL",
  "version": "0.1.0",
  "identifier": "com.aliceql.app",
  "bundle": {
    "active": true,
    "targets": "all",
    "icon": [
      "icons/32x32.png",
      "icons/128x128.png",
      "icons/icon.ico"
    ]
  }
}
```

### Cambiar Versión
Actualiza el campo `version` en `src-tauri/tauri.conf.json` y `package.json`.

### Cambiar Nombre
Actualiza el campo `productName` en `src-tauri/tauri.conf.json`.

### Cambiar Icono
Reemplaza los archivos en `src-tauri/icons/`.

## Distribución

### Tamaño del Instalador
- NSIS Setup: ~25-35 MB
- MSI Installer: ~25-35 MB
- Portable .exe: ~25-35 MB

### Requisitos del Usuario Final
- Windows 10 1809 o superior (64-bit)
- WebView2 (generalmente ya instalado)
- ~100 MB de espacio en disco

## Próximos Pasos

1. **Configurar Auto-Update**: Implementar actualizaciones automáticas usando Tauri Updater
2. **Code Signing**: Firmar el instalador con un certificado digital para evitar advertencias de Windows
3. **CI/CD**: Configurar GitHub Actions para builds automáticos
4. **Multi-plataforma**: Generar instaladores para macOS (.dmg) y Linux (.deb, .AppImage)

## Recursos

- [Documentación de Tauri](https://tauri.app/)
- [Tauri Bundle Targets](https://tauri.app/v1/guides/building/)
- [Windows Build Tools](https://visualstudio.microsoft.com/downloads/)
- [Rust Book](https://doc.rust-lang.org/book/)

---

**Nota**: Una vez que hayas configurado correctamente las Build Tools de Visual Studio y reiniciado tu sistema, el comando `npm run tauri build` debería funcionar sin problemas.
