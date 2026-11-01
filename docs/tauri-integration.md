# Integración con Tauri 2 - Arquitectura de Plataforma

## 1. Principio de Aislamiento de Plataforma

En **Data Weaver**, los componentes de React tienen estrictamente prohibido importar directamente `@tauri-apps/api/core` o invocar comandos de Rust mediante `invoke()`.

Toda la comunicación entre el proceso frontend (WebView2 en Windows) y el proceso nativo backend (Rust) se canaliza exclusivamente a través de la capa de servicios de plataforma:

```text
Componente React / Feature Hook
             │
             ▼
src/services/platform/databaseService.ts   <─── Capa de Abstracción Tipada
             │
             ▼
Tauri 2 IPC Bridge (invoke / listen)
             │
             ▼
src-tauri/src/commands/
```

### Justificación de esta regla:
1. **Tipado Fuerte de Extremo a Extremo:** Los nombres de comando (`'execute_query'`) no se escriben como strings dispersos por el código de UI.
2. **Capacidad de Mock y Pruebas:** Permite ejecutar pruebas unitarias con Vitest sin necesidad de levantar el binario nativo de Rust.
3. **Manejo Centralizado de Errores:** Convierte automáticamente las excepciones de IPC y fallos de Rust en errores comprensibles tipados para el usuario.

---

## 2. Implementación de la Capa de Servicios

### 2.1. Adaptador de Base de Datos (`src/services/platform/databaseService.ts`)

```typescript
import { invoke } from '@tauri-apps/api/core';
import { ConnectionConfig, QueryResult, SchemaInfo } from '@/types/database';

export interface IDatabaseService {
  testConnection(config: ConnectionConfig): Promise<string>;
  listDatabases(config: ConnectionConfig): Promise<string[]>;
  getSchema(config: ConnectionConfig): Promise<SchemaInfo[]>;
  executeQuery(config: ConnectionConfig, sql: string): Promise<QueryResult>;
}

export class TauriDatabaseService implements IDatabaseService {
  async testConnection(config: ConnectionConfig): Promise<string> {
    try {
      return await invoke<string>('test_connection', { config });
    } catch (err: unknown) {
      throw this.normalizeError(err);
    }
  }

  async listDatabases(config: ConnectionConfig): Promise<string[]> {
    try {
      return await invoke<string[]>('list_databases', { config });
    } catch (err: unknown) {
      throw this.normalizeError(err);
    }
  }

  async getSchema(config: ConnectionConfig): Promise<SchemaInfo[]> {
    try {
      return await invoke<SchemaInfo[]>('get_schema', { config });
    } catch (err: unknown) {
      throw this.normalizeError(err);
    }
  }

  async executeQuery(config: ConnectionConfig, sql: string): Promise<QueryResult> {
    try {
      return await invoke<QueryResult>('execute_query', { config, sql });
    } catch (err: unknown) {
      throw this.normalizeError(err);
    }
  }

  private normalizeError(err: unknown): Error {
    if (typeof err === 'string') return new Error(err);
    if (err instanceof Error) return err;
    return new Error('Error inesperado de comunicación con Tauri');
  }
}

export const databaseService = new TauriDatabaseService();
```

---

## 3. Configuración de Seguridad y Capabilities en Tauri 2

Tauri 2 implementa un modelo de seguridad basado en permisos declarativos (*capabilities*).

Archivo: `src-tauri/capabilities/default.json`:

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Capacidades predeterminadas de la aplicación Data Weaver",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "opener:default"
  ]
}
```

### Reglas de Mínimo Privilegio:
* **No habilitar permisos globales innecesarios:** Si la aplicación no necesita escribir archivos del sistema fuera de las exportaciones solicitadas por el usuario, no se conceden permisos de filesystem amplios.
* **Comandos Propios Autocontenidos:** Los comandos de bases de datos (`test_connection`, `get_schema`, etc.) residen en el backend en Rust sin requerir privilegios especiales del sistema operativo.

