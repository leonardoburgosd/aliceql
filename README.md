# Data Weaver

Data Weaver es una aplicación web desarrollada con Next.js orientada a la administración visual y asistida de bases de datos SQL. Permite gestionar conexiones, explorar esquemas, visualizar diagramas, ejecutar consultas y generar SQL mediante IA.

## Arquitectura y Estructura del Proyecto

- **Next.js 15**: Framework principal para la construcción de la interfaz y el ruteo.
- **Componentización**: Uso intensivo de componentes reutilizables en `src/components/` y subcarpetas.
- **Estado persistente**: Uso de hooks personalizados y localStorage para persistencia de conexiones y preferencias.
- **Estilos**: TailwindCSS, fuentes personalizadas y tokens de color inspirados en VS Code.
- **Datos simulados**: Mock data para tablas, relaciones y procedimientos almacenados.
- **Integración IA**: Genkit + GoogleAI para generación asistida de SQL.

### Estructura de Carpetas

- `src/app/` — Entrypoints, layouts y páginas principales (conexiones, dashboard)
- `src/components/` — Componentes UI y funcionales (formularios, diagramas, editor, sidebar, dialogs)
- `src/hooks/` — Hooks personalizados (ej: `use-local-storage`)
- `src/lib/` — Tipos, utilidades y datos simulados
- `src/ai/` — Configuración de Genkit y modelos de IA

## Funcionalidades Principales

### 1. Gestión de Conexiones
- Formulario para crear, editar y eliminar conexiones a bases de datos PostgreSQL y SQL Server.
- Persistencia en localStorage (`useLocalStorage` hook).
- Selección de conexión activa y navegación al dashboard.

### 2. Explorador de Esquema y Procedimientos
- Sidebar con exploración jerárquica de esquemas, tablas y columnas.
- Visualización de procedimientos almacenados agrupados por esquema.
- Uso de datos simulados (`mockTables`, `mockStoredProcedures`).

### 3. Visualización de Diagrama de Base de Datos
- Renderizado interactivo de tablas y relaciones (mock).
- Drag & drop de tablas para organización visual.
- Detección de claves primarias y foráneas.
- Renderizado SVG de relaciones entre tablas.

### 4. Editor y Ejecución de SQL
- Editor de texto para consultas SQL con resultados tabulares.
- Simulación de ejecución y manejo de errores.
- Botón para ejecutar consulta completa (ejecución de selección pendiente).

### 5. Asistente SQL con IA
- Diálogo modal para describir consultas en lenguaje natural.
- Generación de SQL usando IA (Genkit + GoogleAI, ver `src/ai/genkit.ts`).
- Copia rápida del SQL generado al portapapeles.

### 6. Estado y Persistencia
- Uso de `useLocalStorage` para sincronizar estado entre pestañas y persistir conexiones.
- Reactividad ante cambios en el almacenamiento local.

### 7. Datos Simulados (Mock)
- Estructuras de tablas, relaciones y procedimientos almacenados para pruebas y visualización.
- Tipos definidos en `src/lib/types.ts`.

## Stack Tecnológico y Dependencias

- **Next.js 15**
- **React 18**
- **TailwindCSS**
- **Radix UI** (componentes accesibles)
- **Lucide React** (iconografía)
- **Genkit** y **@genkit-ai/googleai** (IA)
- **Zod** (validación de formularios)
- **React Hook Form**

## Lineamientos Visuales

- Paleta inspirada en VS Code (azul oscuro, gris, acentos teal)
- Fuentes: 'Inter' para texto, 'Source Code Pro' para código
- Layout con sidebar colapsable y tabs

## Instrucciones de Desarrollo y Ejecución

1. **Instalación de dependencias**

```bash
npm install
```

2. **Ejecución en modo desarrollo**

```bash
npm run dev
```

La app estará disponible en [http://localhost:9002](http://localhost:9002) por defecto.

3. **Ejecución del entorno de IA (opcional, para SQL Assist real)**

```bash
npm run genkit:dev
```

4. **Build de producción**

```bash
npm run build
npm start
```

## Notas
- Actualmente la app utiliza datos simulados para tablas, relaciones y procedimientos.
- La generación de SQL asistida por IA está simulada, pero la integración con Genkit está preparada para conectar con modelos reales.
- No se almacena información sensible de conexiones (contraseñas) en localStorage.

---

Para detalles de implementación, consulta los archivos en `src/` y la documentación interna de cada componente.
