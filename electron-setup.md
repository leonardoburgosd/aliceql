# 🖥️ SQL Administrator - Aplicación de Escritorio con Electron

## 📋 Configuración Completa

### 1. **Instalar Dependencias**

```bash
# Instalar dependencias de Electron
npm install --save-dev electron electron-builder concurrently wait-on cross-env
npm install --save electron-serve electron-store electron-updater
```

### 2. **Scripts Disponibles**

```bash
# Desarrollo - Solo Next.js (web)
npm run dev

# Desarrollo - Electron + Next.js
npm run electron:dev

# Solo Electron (requiere build previo)
npm run electron

# Construir para distribución
npm run electron:pack    # Solo empaqueta (para pruebas)
npm run electron:dist    # Crea instalador para tu plataforma
npm run electron:dist-all # Crea instaladores para todas las plataformas
```

### 3. **Desarrollo**

Para desarrollar la aplicación de escritorio:

```bash
# Terminal 1: Iniciar Next.js y Electron
npm run electron:dev
```

Esto hará:
1. Iniciará Next.js en http://localhost:3000
2. Esperará a que Next.js esté listo
3. Abrirá Electron apuntando a localhost:3000
4. Habilitará hot-reload para ambos

### 4. **Construcción y Distribución**

```bash
# 1. Construir la aplicación web
npm run build

# 2. Exportar archivos estáticos
npm run export

# 3. Crear instalador
npm run electron:dist
```

### 5. **Funcionalidades de Electron**

#### **Menús Nativos:**
- **Archivo** → Nueva Conexión, Abrir SQL, Guardar SQL, Salir
- **Editar** → Deshacer, Rehacer, Cortar, Copiar, Pegar
- **Ver** → Recargar, DevTools, Zoom, Pantalla Completa
- **Ventana** → Minimizar, Cerrar
- **Ayuda** → Acerca de

#### **Funcionalidades Nativas:**
- ✅ **Almacenamiento persistente** con electron-store
- ✅ **Diálogos de archivo** nativos (Abrir/Guardar SQL)
- ✅ **Auto-updater** para actualizaciones automáticas
- ✅ **Estado de ventana** persistente (tamaño, posición)
- ✅ **Menús contextuales** nativos
- ✅ **Indicador de versión** (Desktop vs Web)

#### **Integración con la App:**
- 🔗 **Detección automática** de entorno Electron
- 🔗 **Hooks personalizados** para funcionalidades nativas
- 🔗 **Componentes específicos** para Electron
- 🔗 **Fallbacks** para versión web

### 6. **Estructura de Archivos**

```
proyecto/
├── electron/
│   ├── main.js          # Proceso principal de Electron
│   └── preload.js       # Script de preload (seguridad)
├── src/
│   ├── hooks/
│   │   └── use-electron.ts      # Hook para detectar Electron
│   └── components/
│       └── electron/
│           ├── electron-menu-handler.tsx  # Manejo de menús
│           └── version-indicator.tsx      # Indicador de versión
├── public/
│   └── icon.png         # Icono de la aplicación
└── out/                 # Archivos exportados para Electron
```

### 7. **Configuración de Construcción**

La configuración en `package.json` incluye:

```json
{
  "build": {
    "appId": "com.sqlAdministrator.app",
    "productName": "SQL Administrator",
    "directories": { "output": "dist" },
    "files": ["out/**/*", "electron/**/*", "node_modules/**/*"],
    "mac": { "category": "public.app-category.developer-tools" },
    "win": { "target": "nsis" },
    "linux": { "target": "AppImage" }
  }
}
```

### 8. **Plataformas Soportadas**

- **Windows**: Instalador NSIS (.exe)
- **macOS**: Imagen de disco (.dmg) - Intel y Apple Silicon
- **Linux**: AppImage (.AppImage)

### 9. **Desarrollo vs Producción**

#### **Desarrollo:**
- Electron carga desde `http://localhost:3000`
- DevTools habilitadas automáticamente
- Hot reload completo
- Logs de debug visibles

#### **Producción:**
- Electron carga archivos estáticos desde `out/`
- DevTools deshabilitadas
- Auto-updater activo
- Optimizaciones de rendimiento

### 10. **Comandos Útiles**

```bash
# Limpiar y reconstruir
rm -rf out dist node_modules/.cache
npm run build && npm run export

# Probar build local
npm run electron:pack
# El ejecutable estará en dist/

# Debug de Electron
DEBUG=electron* npm run electron

# Ver logs de construcción
npm run electron:dist -- --publish=never
```

### 11. **Solución de Problemas**

#### **Error: "Cannot find module"**
```bash
npm install
npm run build
npm run export
```

#### **Electron no abre:**
```bash
# Verificar que Next.js esté corriendo
curl http://localhost:3000
# Luego iniciar Electron
npm run electron
```

#### **Build falla:**
```bash
# Limpiar caché
rm -rf .next out dist
npm run build
```

### 12. **Próximos Pasos**

1. **Reemplazar `public/icon.png`** con tu icono real (512x512px)
2. **Configurar auto-updater** con tu servidor de actualizaciones
3. **Personalizar menús** según tus necesidades
4. **Agregar más integraciones nativas** (notificaciones, etc.)

## 🚀 **¡Tu aplicación SQL Administrator ahora es una aplicación de escritorio completa!**

### **Funcionalidades Incluidas:**
- ✅ Editor SQL con sintaxis highlighting
- ✅ Diagramas de base de datos interactivos
- ✅ Conexiones a PostgreSQL y SQL Server
- ✅ Integración con Ollama para IA
- ✅ Menús nativos del sistema operativo
- ✅ Almacenamiento persistente
- ✅ Auto-actualizaciones
- ✅ Multiplataforma (Windows, macOS, Linux)