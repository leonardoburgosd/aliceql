# Estructura del Proyecto y Organización de Carpetas

## 1. Visión General del Árbol de Directorios

El proyecto **Data Weaver** sigue una arquitectura orientada a funcionalidades (**Feature-Based**) para el frontend de React y una arquitectura modular por capas para el backend de Rust en Tauri 2.

```text
aliceql/
├── docs/                           # Documentación técnica, arquitectónica y guías
│   ├── architecture.md             # Principios y visión arquitectónica
│   ├── project-structure.md        # Este documento (mapa del proyecto)
│   ├── coding-standards.md         # Estándares de TypeScript y React
│   ├── component-guidelines.md     # Guía de componentes y reutilización
│   ├── state-management.md         # Gestión de estados con Zustand y React
│   ├── styling-guidelines.md       # Uso de Tailwind CSS v4 y utilidades
│   ├── design-system.md            # Especificación exhaustiva del sistema de diseño
│   ├── tauri-integration.md        # Abstracción y capabilities de Tauri 2
│   ├── testing-guidelines.md       # Estrategia de pruebas unitarias y de integración
│   ├── implementation-instructions.md # MANUAL OBLIGATORIO para nuevas implementaciones
│   ├── decisions/                  # Architecture Decision Records (ADRs)
│   │   └── README.md
│   ├── blueprint.md                # Requerimientos originales
│   └── troubleshooting.md          # Guía de diagnóstico y soporte
│
├── src/                            # Código fuente Frontend (React + TS + Tailwind)
│   ├── app/                        # Capa de inicialización de la aplicación
│   │   ├── App.tsx                 # Raíz visual del frontend y layout de paneles
│   │   ├── providers/              # Proveedores de contexto globales (Theme, Modal)
│   │   ├── layouts/                # Estructuras de layout (MainLayout, Header, StatusBar)
│   │   └── config/                 # Constantes de configuración de la app
│   │
│   ├── assets/                     # Recursos estáticos
│   │   ├── icons/                  # Iconos SVG personalizados
│   │   └── styles/                 # Estilos globales y tokens CSS (App.css)
│   │
│   ├── components/                 # Componentes compartidos y reutilizables
│   │   ├── ui/                     # Primitivos atómicos (Button, Input, Badge, Dialog)
│   │   ├── layout/                 # Componentes de distribución (Splitter, TabsBar)
│   │   ├── feedback/               # Estados de carga, alertas, empty states, toasts
│   │   └── common/                 # Componentes compuestos agnósticos
│   │
│   ├── features/                   # Módulos organizados por funcionalidad
│   │   ├── connection/             # Gestión de conexiones (MySQL/Postgres/MSSQL)
│   │   │   ├── components/         # Modales de conexión, formularios, tarjetas
│   │   │   ├── hooks/              # useConnections, useTestConnection
│   │   │   ├── services/           # connectionStorageService
│   │   │   ├── stores/             # useConnectionStore
│   │   │   ├── types/              # ConnectionConfig, DatabaseType
│   │   │   └── index.ts            # API pública expuesta de la feature
│   │   │
│   │   ├── schema-explorer/        # Navegación del catálogo y esquema de base de datos
│   │   │   ├── components/         # SchemaTree, TableNode, ColumnNode, ObjectActions
│   │   │   ├── hooks/              # useSchemaData, useObjectFilter
│   │   │   ├── stores/             # useSchemaStore
│   │   │   ├── types/              # SchemaInfo, TableInfo, ColumnInfo, RoutineInfo
│   │   │   └── index.ts            # API pública expuesta
│   │   │
│   │   ├── query-editor/           # Editor SQL con Monaco e IntelliSense
│   │   │   ├── components/         # MonacoSqlEditor, EditorToolbar, TabHeader
│   │   │   ├── hooks/              # useSqlCompletion, useEditorShortcuts
│   │   │   ├── stores/             # useQueryTabsStore
│   │   │   ├── types/              # QueryTab, CompletionContext
│   │   │   └── index.ts            # API pública expuesta
│   │   │
│   │   └── data-viewer/            # Visualización y exportación de datos
│   │       ├── components/         # DataGrid, MetricsBar, CellRenderer, ExportMenu
│   │       ├── hooks/              # useDataGridFilter, useExportData
│   │       ├── types/              # QueryResult, GridColumnDefinition
│   │       └── index.ts            # API pública expuesta
│   │
│   ├── hooks/                      # Custom hooks utilitarios globales
│   │   ├── useDebounce.ts          # Debounce para búsquedas en caliente
│   │   ├── useLocalStorage.ts      # Enlace tipado con almacenamiento local
│   │   └── useResizable.ts         # Hook para paneles ajustables con ratón
│   │
│   ├── services/                   # Capa de infraestructura y servicios externos
│   │   ├── platform/               # Adaptadores a las capacidades de Tauri 2
│   │   │   ├── databaseService.ts  # Abstracción tipada de comandos Rust
│   │   │   ├── windowService.ts    # Gestión de ventana nativa (min/max/close)
│   │   │   └── notificationService.ts # Notificaciones nativas
│   │   └── storage/                # Persistencia local o cifrada
│   │       └── storageService.ts   # Adaptador de almacenamiento
│   │
│   ├── stores/                     # Stores globales compartidos
│   │   └── useAppStore.ts          # Estado general de UI, layout y preferencias
│   │
│   ├── types/                      # Contratos y tipos globales compartidos
│   │   ├── common.ts               # Tipos básicos utilitarios
│   │   └── database.ts             # Entidades compartidas entre backend y frontend
│   │
│   ├── utils/                      # Funciones utilitarias puras
│   │   ├── cn.ts                   # Combinador clsx + tailwind-merge
│   │   ├── formatters.ts           # Formateo de bytes, números, tiempos y fechas
│   │   └── errorHandling.ts        # Parseo y normalización de errores
│   │
│   ├── main.tsx                    # Punto de entrada de React en el DOM
│   └── vite-env.d.ts               # Declaración de tipos de Vite
│
├── src-tauri/                      # Backend Nativo en Rust (Tauri 2)
│   ├── src/
│   │   ├── commands/               # Handlers de comandos expuestos al frontend
│   │   │   ├── mod.rs              # Registro de submódulos
│   │   │   ├── connection.rs       # test_connection, list_databases
│   │   │   ├── schema.rs           # get_schema
│   │   │   └── query.rs            # execute_query
│   │   │
│   │   ├── services/               # Lógica de conexión a motores de bases de datos
│   │   │   ├── mod.rs              # Exportación de drivers
│   │   │   ├── postgres.rs         # Cliente asíncrono con sqlx
│   │   │   └── sqlserver.rs        # Cliente asíncrono TDS con tiberius
│   │   │
│   │   ├── models/                 # Estructuras de datos serializables (serde)
│   │   │   ├── mod.rs              # Exportación de modelos
│   │   │   ├── connection.rs       # ConnectionConfig, DatabaseType
│   │   │   ├── schema.rs           # SchemaInfo, TableInfo, ColumnInfo, RoutineInfo
│   │   │   └── query.rs            # QueryResult
│   │   │
│   │   ├── errors/                 # Tipos de errores tipados
│   │   │   ├── mod.rs
│   │   │   └── app_error.rs        # Conversión de errores de driver a cadenas seguras
│   │   │
│   │   ├── lib.rs                  # Constructor de la aplicación Tauri y plugins
│   │   └── main.rs                 # Entry point binario de Windows
│   │
│   ├── capabilities/               # Políticas de seguridad y permisos de Tauri 2
│   │   └── default.json            # Permisos de ventanas, opener y comandos
│   │
│   ├── Cargo.toml                  # Dependencias y manifiesto de Rust
│   └── tauri.conf.json             # Configuración de Tauri 2 (ventana, iconos, build)
│
├── public/                         # Assets estáticos servidos directamente
├── package.json                    # Scripts y dependencias npm
├── tsconfig.json                   # Configuración del compilador de TypeScript
└── vite.config.ts                  # Configuración de empaquetado con Vite y Tailwind
```

---

## 2. Reglas de Importación entre Capas

Para evitar dependencias circulares y mantener el código desacoplado:

1. **Aislamiento de Features:**
   * Una feature (`features/A`) **NUNCA** puede importar rutas internas de otra feature (`features/B/components/InternalChild.tsx`).
   * Si `features/A` requiere interactuar con `features/B`, debe hacerlo a través del archivo de barril público `features/B/index.ts` o mediante un store global compartido.
2. **Componentes UI Primitivos:**
   * `components/ui/` es completamente agnóstico al negocio. No puede importar de `features/`, ni de `stores/`, ni de `services/platform/`.
3. **Capa de Servicios:**
   * `services/` no debe contener JSX ni dependencias de React (hooks o componentes). Son clases o funciones puras de TypeScript.
4. **Acceso a Tauri IPC:**
   * Únicamente la carpeta `services/platform/` tiene permiso para importar `@tauri-apps/api/core`. Los componentes de React llaman a `databaseService`, no a `invoke`.

