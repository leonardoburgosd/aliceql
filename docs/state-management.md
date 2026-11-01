# Gestión de Estado - Arquitectura con Zustand y React

## 1. Filosofía de Estados

Para evitar complejidad innecesaria y cuellos de botella de rendimiento, **Data Weaver** categoriza el estado de la aplicación en tres niveles bien delimitados:

```text
┌─────────────────────────────────────────────────────────────┐
│ 1. Estado Local de Componente (React useState / useRef)     │
│    - Toggle de acordeón en un nodo de tabla                │
│    - Valor transitorio de un input o filtro                │
│    - Posición del cursor en Monaco                         │
├─────────────────────────────────────────────────────────────┤
│ 2. Estado Global de Funcionalidad (Zustand Stores)          │
│    - Conexión activa y lista de conexiones guardadas        │
│    - Pestañas de consulta SQL y sus resultados             │
│    - Catálogo del esquema cargado                          │
├─────────────────────────────────────────────────────────────┤
│ 3. Estado de Configuración y Preferencias (Zustand Persist) │
│    - Tema visual (Dark / Light)                            │
│    - Ancho de paneles y layout colapsado                   │
│    - Última conexión seleccionada                          │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Reglas de Decisión: ¿Cuándo utilizar Zustand?

### ✅ Utilizar Zustand para:
1. Estados que deben ser compartidos entre múltiples componentes o paneles sin relación jerárquica directa (por ejemplo, el `Sidebar` seleccionando una tabla y abriendo una nueva pestaña en el `QueryEditor`).
2. Datos que deben persistir al cambiar de vista o colapsar paneles.
3. Caché de respuestas o resultados en memoria durante la sesión.

### ❌ NO utilizar Zustand para:
1. Estados efímeros que solo interesan a un componente individual (ej. si un tooltip está visible o el texto temporal de un campo antes de enviar).
2. Formularios simples (utilizar estado local).
3. "Almacenar todo por si acaso". Cada store debe tener una responsabilidad de negocio acotada.

---

## 3. Estructura de Stores del Proyecto

Cada store de Zustand reside en su correspondiente feature o en `src/stores/` si es transversal:

### 3.1. `useConnectionStore` (`src/features/connection/stores/useConnectionStore.ts`)
* **Responsabilidad:** Administrar las credenciales y perfiles de conexión a bases de datos guardadas, así como la conexión actualmente activa.
* **Estado:**
  - `connections: ConnectionConfig[]`
  - `activeConnection: ConnectionConfig | null`
  - `isTesting: boolean`
  - `testResult: { success: boolean; message: string } | null`
* **Acciones:**
  - `loadConnections(): void`
  - `selectConnection(conn: ConnectionConfig): void`
  - `saveConnection(conn: ConnectionConfig): void`
  - `deleteConnection(id: string): void`

### 3.2. `useSchemaStore` (`src/features/schema-explorer/stores/useSchemaStore.ts`)
* **Responsabilidad:** Administrar el árbol jerárquico de esquemas, tablas, columnas y procedimientos de la base de datos conectada.
* **Estado:**
  - `schemas: SchemaInfo[]`
  - `isLoading: boolean`
  - `error: string | null`
  - `filterText: string`
* **Acciones:**
  - `fetchSchema(config: ConnectionConfig): Promise<void>`
  - `setFilterText(query: string): void`
  - `clearSchema(): void`

### 3.3. `useQueryTabsStore` (`src/features/query-editor/stores/useQueryTabsStore.ts`)
* **Responsabilidad:** Controlar las pestañas de edición SQL abiertas, la consulta actual y el historial de resultados.
* **Estado:**
  - `tabs: QueryTab[]`
  - `activeTabId: string`
* **Acciones:**
  - `addTab(query?: string, title?: string): string`
  - `closeTab(id: string): void`
  - `setActiveTab(id: string): void`
  - `updateQuery(id: string, query: string): void`
  - `setTabResult(id: string, result: QueryResult): void`
  - `setTabError(id: string, error: string): void`
  - `setTabRunning(id: string, isRunning: boolean): void`

### 3.4. `useAppStore` (`src/stores/useAppStore.ts`)
* **Responsabilidad:** Configuración de la interfaz, preferencias visuales y estado de los paneles.
* **Estado:**
  - `theme: 'dark' | 'light'`
  - `sidebarWidth: number`
  - `bottomPanelHeight: number`
  - `isBottomPanelMaximized: boolean`
  - `activeActivityItem: 'explorer' | 'diagram' | 'settings'`

---

## 4. Patrones de Rendimiento en Zustand

Para evitar re-renderizados innecesarios en la interfaz, **siempre** consume stores utilizando selectores atómicos específicos en lugar de extraer todo el store:

```tsx
// ❌ INCORRECTO: Re-renderiza cada vez que CUALQUIER propiedad del store cambie
const { tabs, activeTabId, updateQuery } = useQueryTabsStore();

// ✅ CORRECTO: Solo se suscribe a los valores que este componente realmente utiliza
const activeTabId = useQueryTabsStore((state) => state.activeTabId);
const updateQuery = useQueryTabsStore((state) => state.updateQuery);
```

