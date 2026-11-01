# Estrategia y Guía de Pruebas (Testing Guidelines)

## 1. Pirámide de Pruebas

Para mantener la velocidad de desarrollo y la máxima fiabilidad en una aplicación de escritorio, **Data Weaver** adopta la siguiente estrategia de pruebas:

```text
       / \
      / E2E \       <-- Pruebas de integración visuales en escritorio (Tauri)
     /───────\
    / Integr. \     <-- Pruebas de integración de Features (React Testing Library)
   /───────────\
  /  Unitarias  \   <-- Pruebas de Hooks, Stores, Parsers y Utilidades (Vitest)
 /───────────────\
```

1. **Pruebas Unitarias (Base):**
   - Funciones utilitarias (`formatters.ts`, `cn.ts`, `errorHandling.ts`).
   - Parsers de sintaxis SQL y generadores de consultas.
   - Stores de Zustand y reducers puros.
2. **Pruebas de Integración de Componentes:**
   - Comportamiento de modales (`ConnectionModal`) con simulación de eventos de usuario (`@testing-library/user-event`).
   - Renderizado del árbol de esquema (`SchemaTree`) y filtrado en caliente.
3. **Pruebas de Backend en Rust:**
   - Pruebas unitarias con `cargo test` para serialización de modelos y mapeo de tipos SQL a JSON.

---

## 2. Herramientas Estándar

* **Test Runner:** [Vitest](https://vitest.dev/) (integrado nativamente con la configuración de Vite del proyecto).
* **Component Testing:** `@testing-library/react` y `@testing-library/user-event`.
* **Asserters:** `expect` de Vitest con extensiones de `@testing-library/jest-dom`.

---

## 3. Mocking de la Capa de Plataforma

Al probar componentes de React que interactúan con bases de datos, **nunca** se debe intentar conectar a un servidor real durante las pruebas unitarias.

Gracias a la abstracción de `databaseService`, se utiliza un mock tipado:

```typescript
import { vi } from 'vitest';
import { databaseService } from '@/services/platform/databaseService';

export const mockDatabaseService = {
  testConnection: vi.spyOn(databaseService, 'testConnection').mockResolvedValue('Conexión exitosa'),
  getSchema: vi.spyOn(databaseService, 'getSchema').mockResolvedValue([
    {
      name: 'public',
      tables: [
        {
          schema: 'public',
          name: 'users',
          is_view: false,
          columns: [
            { name: 'id', data_type: 'integer', is_nullable: false, is_primary_key: true },
            { name: 'email', data_type: 'varchar', is_nullable: false, is_primary_key: false },
          ],
        },
      ],
      routines: [],
    },
  ]),
  executeQuery: vi.spyOn(databaseService, 'executeQuery').mockResolvedValue({
    columns: ['id', 'email'],
    rows: [[1, 'admin@example.com']],
    rows_affected: 1,
    execution_time_ms: 8,
  }),
};
```

---

## 4. Definición de Hecho (Definition of Done - DoD)

Una funcionalidad nueva o refactorización solo se considera terminada cuando:

1. **TypeScript Compila sin Errores:** `npm run build` completa sin advertencias ni uso de `any`.
2. **Pruebas Unitarias Pasan:** Las pruebas relevantes de stores, utilidades y componentes pasan con éxito.
3. **Diseño Consistente:** Se respetan los tokens del sistema de diseño (Dark Mode y Light Mode).
4. **Estados de Feedback Implementados:** Se manejan adecuadamente los 3 estados obligatorios: **Cargando (Loading)**, **Error** y **Vacío (Empty State)**.
5. **Cero Dependencias Circulares.**

