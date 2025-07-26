# AliceQL - Administrador SQL Inteligente

AliceQL es una aplicación completa de administración de bases de datos SQL que combina herramientas visuales tradicionales con inteligencia artificial local. Permite gestionar conexiones, explorar esquemas, visualizar diagramas, ejecutar consultas y generar SQL mediante IA usando Ollama.

## 🚀 Características Principales

### 🔗 Gestión de Conexiones
- **Conexiones múltiples**: Soporte para PostgreSQL y SQL Server
- **Persistencia local**: Almacenamiento seguro de configuraciones de conexión
- **Importación/Exportación**: Backup y restauración de conexiones
- **Conexión por string**: Soporte para connection strings
- **Pruebas de conexión**: Verificación automática de conectividad
- **Debug avanzado**: Herramientas de diagnóstico de conexiones

### 🗄️ Explorador de Esquemas
- **Navegación jerárquica**: Esquemas → Tablas → Columnas
- **Información detallada**: Tipos de datos, restricciones, índices
- **Procedimientos almacenados**: Visualización y gestión
- **Filtros avanzados**: Búsqueda y filtrado de objetos
- **Actualización en tiempo real**: Sincronización automática de cambios

### 📊 Diagramas de Base de Datos
- **Visualización interactiva**: Diagramas ERD arrastrables
- **Relaciones automáticas**: Detección de claves primarias y foráneas
- **Organización visual**: Drag & drop de tablas
- **Renderizado SVG**: Relaciones claras y escalables
- **Zoom y navegación**: Controles de vista avanzados

### 💻 Editor SQL Avanzado
- **Syntax highlighting**: Resaltado de sintaxis SQL
- **Ejecución de consultas**: Soporte para consultas completas y selecciones
- **Resultados tabulares**: Visualización clara de datos
- **Manejo de errores**: Mensajes informativos y sugerencias
- **Historial de consultas**: Registro de operaciones realizadas

### 🤖 Inteligencia Artificial con Ollama
- **Generación de SQL**: Consultas en lenguaje natural
- **Modelos locales**: Integración completa con Ollama
- **Contexto de esquema**: IA conoce la estructura de tu base de datos
- **Revisión de consultas**: Diálogo de confirmación antes de ejecutar
- **Historial de IA**: Aprendizaje de patrones de usuario
- **Optimización automática**: Sugerencias de mejora de consultas

### 📱 Aplicación de Escritorio (Electron)
- **Multiplataforma**: Windows, macOS y Linux
- **Menús nativos**: Integración con el sistema operativo
- **Almacenamiento persistente**: Configuraciones guardadas localmente
- **Auto-actualizaciones**: Sistema de actualizaciones automáticas
- **Diálogos de archivo**: Abrir/guardar archivos SQL nativos

## 🛠️ Stack Tecnológico

### Frontend
- **Next.js 15**: Framework React con App Router
- **React 18**: Biblioteca de interfaz de usuario
- **TypeScript**: Tipado estático completo
- **TailwindCSS**: Framework de estilos utilitarios
- **Radix UI**: Componentes accesibles y personalizables

### Backend y APIs
- **API Routes**: Endpoints RESTful de Next.js
- **PostgreSQL**: Driver `pg` para conexiones
- **SQL Server**: Driver `mssql` para conexiones
- **Ollama**: Cliente para modelos de IA local

### Inteligencia Artificial
- **Ollama**: Servidor local de modelos de lenguaje
- **Genkit**: Framework de IA de Google
- **Google AI**: Modelos de lenguaje avanzados
- **Cache inteligente**: Optimización de respuestas

### Aplicación de Escritorio
- **Electron**: Framework para aplicaciones de escritorio
- **Electron Builder**: Empaquetado y distribución
- **Electron Store**: Almacenamiento persistente
- **Electron Updater**: Sistema de actualizaciones

### Utilidades
- **React Hook Form**: Gestión de formularios
- **Zod**: Validación de esquemas
- **Lucide React**: Iconografía moderna
- **Recharts**: Gráficos y visualizaciones
- **XLSX**: Exportación a Excel
- **Crypto-JS**: Encriptación de datos sensibles

## 📁 Estructura del Proyecto

```
aliceql/
├── src/
│   ├── app/                    # Páginas y API routes
│   │   ├── api/               # Endpoints RESTful
│   │   │   ├── ollama/        # APIs de IA
│   │   │   ├── schema/        # APIs de esquemas
│   │   │   ├── query/         # APIs de consultas
│   │   │   └── procedures/    # APIs de procedimientos
│   │   ├── dashboard/         # Panel principal
│   │   └── page.tsx           # Página de conexiones
│   ├── components/            # Componentes React
│   │   ├── dashboard/         # Componentes del dashboard
│   │   ├── ui/               # Componentes base (Radix UI)
│   │   └── electron/         # Componentes específicos de Electron
│   ├── hooks/                # Hooks personalizados
│   ├── lib/                  # Utilidades y servicios
│   └── ai/                   # Configuración de IA
├── electron/                 # Configuración de Electron
├── public/                   # Archivos estáticos
└── docs/                     # Documentación
```

## 🚀 Instalación y Uso

### Prerrequisitos
- **Node.js 18+**: Runtime de JavaScript
- **npm o yarn**: Gestor de paquetes
- **Ollama** (opcional): Para funcionalidades de IA

### Instalación

```bash
# Clonar el repositorio
git clone <repository-url>
cd aliceql

# Instalar dependencias
npm install

# Configurar variables de entorno (opcional)
cp .env.example .env.local
```

### Desarrollo

```bash
# Desarrollo web
npm run dev

# Desarrollo con Electron
npm run electron:dev

# Solo Electron (requiere build previo)
npm run electron
```

### Producción

```bash
# Construir aplicación web
npm run build

# Construir aplicación de escritorio
npm run electron:dist

# Construir para todas las plataformas
npm run electron:dist-all
```

## 🤖 Configuración de Ollama

### Instalación de Ollama
1. Descargar desde [ollama.ai](https://ollama.ai)
2. Instalar y ejecutar el servidor
3. Descargar un modelo: `ollama pull llama2`

### Configuración en AliceQL
1. Abrir la aplicación
2. Hacer clic en "Conectar a Ollama"
3. Seleccionar modelo preferido
4. Configurar opciones avanzadas si es necesario

## 📊 Funcionalidades Avanzadas

### Sistema de Historial y Aprendizaje
- **Análisis de patrones**: Identificación de consultas frecuentes
- **Sugerencias inteligentes**: Recomendaciones basadas en uso
- **Mejora automática**: Optimización de consultas existentes
- **Contexto histórico**: IA aprende de interacciones previas

### Configuración de Privacidad
- **Filtros de esquema**: Control de información compartida con IA
- **Patrones sensibles**: Detección automática de datos confidenciales
- **Configuración granular**: Personalización por conexión
- **Auditoría completa**: Registro de todas las interacciones

### Optimizaciones de Rendimiento
- **Cache inteligente**: Almacenamiento de respuestas de IA
- **Carga diferida**: Componentes cargados bajo demanda
- **Optimización de prompts**: Reducción de tokens enviados
- **Estrategias de recuperación**: Manejo robusto de errores

### Herramientas de Exportación
- **Múltiples formatos**: CSV, Excel, JSON
- **Resultados personalizados**: Selección de columnas y filtros
- **Configuración de exportación**: Opciones avanzadas
- **Archivos SQL**: Guardado y carga de scripts

## 🎨 Personalización

### Temas y Estilos
- **Inspirado en VS Code**: Paleta de colores oscura
- **Fuentes optimizadas**: Inter para texto, Source Code Pro para código
- **Componentes personalizables**: Sistema de diseño consistente
- **Responsive design**: Adaptación a diferentes tamaños de pantalla

### Atajos de Teclado
- **Navegación rápida**: Atajos para funciones comunes
- **Editor SQL**: Comandos de edición avanzados
- **IA**: Atajos para generación de consultas
- **Personalización**: Configuración de atajos propios

## 🧪 Pruebas

```bash
# Ejecutar pruebas unitarias
npm test

# Ejecutar pruebas de integración
npm run test:integration

# Ejecutar pruebas E2E
npm run test:e2e
```

## 📚 Documentación

- **Blueprint**: Especificaciones del proyecto
- **Optimización Ollama**: Guía de optimización de IA
- **Troubleshooting**: Solución de problemas comunes
- **Electron Setup**: Configuración de aplicación de escritorio

## 🤝 Contribución

1. Fork el proyecto
2. Crear rama de feature (`git checkout -b feature/AmazingFeature`)
3. Commit cambios (`git commit -m 'Add AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abrir Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Ver el archivo `LICENSE` para más detalles.

## 🆘 Soporte

- **Issues**: Reportar bugs en GitHub Issues
- **Documentación**: Consultar la carpeta `docs/`
- **Comunidad**: Unirse a las discusiones del proyecto

---

**AliceQL** - Potencia tu trabajo con bases de datos usando inteligencia artificial local.
