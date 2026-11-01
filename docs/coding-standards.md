# Estándares de Programación y Código Limpio

Este documento establece las reglas obligatorias de desarrollo para el proyecto **Data Weaver**. Todo código nuevo debe cumplir estrictamente estas directrices.

---

## 1. Estándares de TypeScript

El proyecto opera con TypeScript en modo estricto (`strict: true`).

### 1.1. Prohibición Absoluta de `any`
* Está terminantemente prohibido utilizar el tipo `any`.
* Si un tipo es genuinamente desconocido antes de su validación, utiliza `unknown` y realiza un estrechamiento de tipos (type narrowing) mediante type guards o validación con `zod`.
* Para valores dinámicos provenientes de consultas a bases de datos que admiten cualquier primitivo serializable, utiliza una unión explícita:
  ```ts
  export type DbValue = string | number | boolean | null | Record<string, unknown> | unknown[];
  ```

### 1.2. Tipado Explícito en Contratos Públicos
* Todas las funciones exportadas, métodos de servicios y custom hooks deben declarar explícitamente sus tipos de retorno.
* Evita depender de la inferencia en los límites de los módulos (interfaces públicas).

### 1.3. Modelos de Dominio vs. Modelos de Transporte (DTOs)
* Mantén separados los tipos que representan el dominio de la aplicación (`ConnectionConfig`) de las respuestas crudas de transporte (`RawTauriQueryResult`).

### 1.4. Inmutabilidad y Modificadores
* Prefiere `readonly` para arrays y propiedades de estado que no deban mutarse directamente:
  ```ts
  interface QueryTab {
    readonly id: string;
    readonly title: string;
    readonly query: string;
  }
  ```

---

## 2. Estándares de React

### 2.1. Componentes Funcionales Puros
* Todos los componentes deben ser funcionales con tipado de `props` claro mediante `interface`.
* No utilices `React.FC` a menos que sea estrictamente necesario para generics complejos. Declara las props directamente:
  ```tsx
  interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
    isLoading?: boolean;
  }

  export function Button({ variant = 'primary', size = 'md', isLoading, children, className, ...props }: ButtonProps) {
    // ...
  }
  ```

### 2.2. Lógica Fuera de la Vista
* Si un componente supera las 150 líneas debido a manejo de estado, cálculos o peticiones, extrae la lógica a un hook personalizado (`use[FeatureName].ts`).
* El componente debe enfocarse en la estructura visual y la experiencia de usuario.

### 2.3. Manejo Cuidadoso de Efectos (`useEffect`)
* No utilices `useEffect` para sincronizar estados que pueden derivarse durante el renderizado.
* Limpia siempre suscripciones, timers o listeners de eventos nativos en la función de retorno del efecto.

### 2.4. Composición de Componentes
* Favorece el paso de componentes secundarios mediante `children` o render props en lugar de configuraciones masivas con decenas de props booleanas.

---

## 3. Convenciones de Nomenclatura

| Elemento | Convención | Ejemplo | Justificación |
| :--- | :--- | :--- | :--- |
| **Componentes** | `PascalCase.tsx` | `ConnectionModal.tsx`, `DataGrid.tsx` | Estándar universal de componentes React. |
| **Custom Hooks** | `camelCase.ts` | `useConnections.ts`, `useSqlCompletion.ts` | Prefijo obligatorio `use` según las reglas de React. |
| **Servicios** | `camelCase.ts` | `databaseService.ts`, `storageService.ts` | Expresan una instancia o módulo de servicio funcional. |
| **Stores (Zustand)** | `camelCase.ts` | `useConnectionStore.ts`, `useAppStore.ts` | Al ser hooks de consumo, inician con el prefijo `use`. |
| **Tipos e Interfaces**| `PascalCase.ts` | `ConnectionConfig.ts`, `QueryResult.ts` | Facilita distinguir tipos de variables ordinarias. |
| **Constantes** | `UPPER_SNAKE_CASE` | `DEFAULT_PORT_POSTGRES`, `MAX_TABS` | Denota valores inmutables globales. |
| **Funciones utilitarias**| `camelCase.ts` | `formatExecutionTime()`, `parseConnectionString()` | Verbos claros que describen la acción. |
| **Carpetas** | `kebab-case/` | `schema-explorer/`, `query-editor/` | Compatibilidad universal entre sistemas de archivos (Windows, Linux, macOS). |

---

## 4. Reglas de Limpieza y Calidad

1. **Cero Warnings en Build:**
   El código no debe generar advertencias de TypeScript (`tsc`) ni de Vite durante el empaquetado.
2. **Imports Limpios:**
   No dejes imports no utilizados. Agrupa las importaciones en orden lógico:
   - 1º: Dependencias externas de React y librerías (`react`, `lucide-react`, `zustand`).
   - 2º: Componentes y utilidades compartidas (`@/components`, `@/utils`).
   - 3º: Servicios y stores (`@/services`, `@/stores`).
   - 4º: Tipos e interfaces (`@/types`).
   - 5º: Estilos locales o assets.
3. **Manejo Explícito de Asincronía:**
   Usa siempre `async/await` con bloques `try/catch` bien estructurados en la capa de servicios o hooks, jamás ignores promesas rechazadas.

