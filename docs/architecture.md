# Arquitectura General del Sistema - Data Weaver (AliceQL)

## 1. Visión y Objetivos

**Data Weaver** es una herramienta de escritorio de alto rendimiento para desarrolladores, analistas y administradores de bases de datos, diseñada para explorar, consultar, visualizar y gestionar múltiples motores de bases de datos relacionales (con soporte inicial para PostgreSQL y Microsoft SQL Server).

El sistema está construido como una aplicación híbrida moderna que combina:
* **Frontend:** React 19 + TypeScript + Tailwind CSS v4 + Zustand para una experiencia de usuario fluida, reactiva e intuitiva.
* **Backend:** Rust + Tauri 2 para máxima eficiencia de memoria, seguridad en el manejo de memoria y conexiones directas de red de baja latencia hacia los servidores de bases de datos mediante protocolos nativos (`sqlx` y `tiberius`).

---

## 2. Principios de Arquitectura

El diseño arquitectónico se fundamenta en principios sólidos de ingeniería de software:

1. **Feature-Based Architecture (Arquitectura basada en funcionalidades):**
   El código se organiza en torno a dominios de negocio o funcionalidades del usuario (`connection`, `schema-explorer`, `query-editor`, `data-viewer`), no por categorías técnicas genéricas. Cada funcionalidad encapsula sus propios componentes, hooks, stores, tipos y servicios.

2. **Separation of Concerns (Separación de responsabilidades):**
   * **Presentación (UI):** Renderiza la interfaz y delega acciones al estado o servicios.
   * **Gestión de Estado (Stores/Hooks):** Modela el estado reactivo, la caché y la coordinación entre componentes.
   * **Infraestructura y Servicios (Platform/API):** Abstrae la comunicación IPC de Tauri, el acceso al sistema operativo y el almacenamiento.
   * **Núcleo Nativo (Rust):** Ejecuta de forma segura las conexiones a bases de datos, pooling, streaming de datos y acceso al sistema de archivos.

3. **Dependency Inversion & Layer Isolation (Inversión de dependencias y aislamiento):**
   Los componentes de React **nunca** llaman directamente a las funciones nativas de Tauri (`invoke()`). En su lugar, consumen interfaces y servicios desacoplados (`platformService`, `databaseService`), permitiendo desacoplamiento total, capacidad de pruebas unitarias con mocks y adaptadores para pruebas en navegador.

4. **Composition over Inheritance (Composición sobre herencia):**
   Las vistas y componentes complejos se construyen mediante composición de piezas pequeñas y reutilizables (`Compound Components`, slots de contenido y children).

5. **Single Responsibility Principle (Responsabilidad única - SRP):**
   Cada módulo, componente, hook o función tiene una única razón para cambiar. Los componentes visuales no ejecutan consultas SQL ni procesan lógica de transformación de datos crudos.

6. **DRY (Don't Repeat Yourself):**
   La lógica compartida, los componentes de interfaz primitivos y las utilidades generales se centralizan en carpetas compartidas (`components/ui`, `utils`, `services/platform`), evitando la duplicación.

---

## 3. Diagrama de Arquitectura por Capas

```mermaid
flowchart TD
    subgraph Frontend["Frontend (React 19 + TypeScript + Tailwind CSS)"]
        subgraph AppLayer["App & Routing Layer"]
            App["App.tsx"]
            Providers["App Providers (Theme, Notifications)"]
            Layouts["App Layout (Titlebar, Activity Bar, Workspace)"]
        end

        subgraph FeaturesLayer["Features Layer (Feature-Based)"]
            F_Conn["Feature: Connection\n(Modal, Manager, List)"]
            F_Schema["Feature: Schema Explorer\n(Tree, Object Actions)"]
            F_Editor["Feature: Query Editor\n(Monaco, Tabs, IntelliSense)"]
            F_Data["Feature: Data Viewer\n(DataGrid, Export, Metrics)"]
        end

        subgraph SharedLayer["Shared & Foundation Layer"]
            UI_Components["components/ui & feedback\n(Button, Dialog, Badge, Tooltip)"]
            GlobalStores["stores/ (Global App State, Theme)"]
            PlatformServices["services/platform/\n(databaseService, windowService)"]
            Utils["utils/ (cn, formatters, errors)"]
        end
    end

    subgraph IPC["IPC Boundary (Tauri 2 IPC Bridge)"]
        IPC_Bridge["Tauri IPC Channel (invoke / events)"]
    end

    subgraph Backend["Backend Nativo (Rust - Tauri 2)"]
        subgraph TauriCommands["Commands Layer (src-tauri/src/commands/)"]
        Cmd_Conn["Connection Commands\n(test, list_dbs)"]
        Cmd_Schema["Schema Commands\n(get_schema)"]
        Cmd_Query["Query Commands\n(execute_query)"]
        end

        subgraph RustServices["Services Layer (src-tauri/src/services/)"]
            PG_Driver["PostgreSQL Driver\n(sqlx pool & TLS)"]
            MSSQL_Driver["SQL Server Driver\n(tiberius TDS & TLS)"]
        end

        subgraph RustModels["Models & Errors (src-tauri/src/models/)"]
            RustTypes["ConnectionConfig, SchemaInfo, QueryResult"]
        end
    end

    subgraph ExternalDBs["Motores de Bases de Datos"]
        PostgresDB[("PostgreSQL Server\n(Puerto 5432)")]
        SqlServerDB[("Microsoft SQL Server\n(Puerto 1433)")]
    end

    %% Relaciones
    App --> Layouts
    Layouts --> FeaturesLayer
    FeaturesLayer --> UI_Components
    FeaturesLayer --> GlobalStores
    FeaturesLayer --> PlatformServices
    PlatformServices --> IPC_Bridge
    IPC_Bridge --> TauriCommands
    TauriCommands --> RustServices
    RustServices --> PostgresDB
    RustServices --> SqlServerDB
```

---

## 4. Flujo de Datos y Ciclo de Vida de una Operación

Para mantener la previsibilidad y evitar estados inconsistentes, el flujo de datos sigue un ciclo unidireccional estricto:

```mermaid
sequenceDiagram
    autonumber
    actor Usuario
    participant UI as Vista / Feature Component
    participant Hook as Feature Hook / Store
    participant Service as Platform Service (databaseService)
    participant IPC as Tauri IPC (invoke)
    participant Rust as Rust Command & Core Driver
    participant DB as Motor de Base de Datos

    Usuario->>UI: Clic en "Ejecutar Consulta" (o Ctrl+Enter)
    UI->>Hook: executeQuery(tabId, sql)
    Hook->>Hook: Set isRunning = true, error = null
    Hook->>Service: databaseService.executeQuery(connConfig, sql)
    Service->>IPC: invoke('execute_query', { config, sql })
    IPC->>Rust: Comando execute_query en hilo asíncrono
    Rust->>DB: Envía query por TCP (TDS o PgProtocol)
    DB-->>Rust: Retorna Rows & Metadata
    Rust-->>IPC: Retorna QueryResult serializado en JSON
    IPC-->>Service: Promesa resuelta con QueryResult tipado
    Service-->>Hook: QueryResult tipado (Columnas, Filas, Tiempo)
    Hook->>Hook: Actualiza Tab State (result, isRunning=false)
    Hook-->>UI: Re-render reactivo optimizado (DataViewer muestra filas)
```

---

## 5. Decisiones Clave de Arquitectura

1. **Monaco Editor para SQL:**
   Se utiliza el editor Monaco como estándar de facto, registrando proveedores dinámicos de completado semántico (`registerCompletionItemProvider`) que conocen el esquema y tablas de la conexión activa.
2. **Abstracción IPC en TypeScript:**
   Ningún componente contiene la cadena `"execute_query"` o `invoke()`. Cualquier cambio de comando en Rust se propaga y refactoriza en un solo lugar (`services/platform/databaseService.ts`).
3. **Rust Drivers Asíncronos Multihilo:**
   Todas las operaciones de base de datos se ejecutan en el runtime asíncrono `tokio` en Rust, garantizando que la interfaz gráfica nunca se congele, incluso durante consultas pesadas o caídas de red.
4. **Zustand para Estado Global Liviano:**
   Permite compartir información entre paneles desacoplados (por ejemplo, el árbol de esquema enviando una plantilla de consulta al editor activo) sin recurrir a prop drilling ni re-renders innecesarios.

