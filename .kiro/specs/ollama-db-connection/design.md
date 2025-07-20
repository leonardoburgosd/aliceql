# Diseño para la Integración con Ollama

## Visión General

Este documento describe el diseño técnico para integrar Ollama con la aplicación Alice Query, permitiendo generar consultas SQL utilizando inteligencia artificial basada en el esquema de la base de datos conectada. La integración aprovechará la arquitectura existente de Next.js y se integrará con el sistema actual de conexiones a bases de datos.

## Arquitectura

### Arquitectura de Alto Nivel

```mermaid
graph TB
    UI[Interfaz de Usuario] --> OC[Ollama Client]
    UI --> SE[SQL Editor Existente]
    OC --> OS[Ollama Service]
    OS --> OA[Ollama API Local]
    SE --> DB[Base de Datos]
    OS --> SC[Schema Context]
    SC --> DB
    OS --> QG[Query Generator]
    QG --> QV[Query Validator]
```

### Componentes Principales

1. **Ollama Client Component**: Interfaz de usuario para interactuar con Ollama
2. **Ollama Service**: Servicio que maneja la comunicación con Ollama
3. **Schema Context Provider**: Proporciona contexto del esquema de la base de datos
4. **Query Generator**: Genera consultas SQL basadas en entrada de lenguaje natural
5. **Query Validator**: Valida y mejora las consultas generadas

## Componentes e Interfaces

### 1. Tipos de Datos

```typescript
// Nuevos tipos para Ollama
export interface OllamaModel {
  name: string;
  size: number;
  digest: string;
  modified_at: string;
  details?: {
    format: string;
    family: string;
    families: string[];
    parameter_size: string;
    quantization_level: string;
  };
}

export interface OllamaConnection {
  isConnected: boolean;
  host: string;
  port: number;
  availableModels: OllamaModel[];
  selectedModel: string | null;
}

export interface QueryRequest {
  naturalLanguage: string;
  context: DatabaseSchema;
  connection: Connection;
  selectedModel: string;
}

export interface QueryResponse {
  generatedSQL: string;
  explanation: string;
  confidence: number;
  suggestions?: string[];
}

export interface QueryHistory {
  id: string;
  naturalLanguage: string;
  generatedSQL: string;
  finalSQL: string;
  wasModified: boolean;
  timestamp: Date;
  connectionId: string;
}
```

### 2. Ollama Service

```typescript
class OllamaService {
  private baseUrl: string;
  private selectedModel: string | null;

  // Métodos principales
  async checkConnection(): Promise<boolean>
  async getAvailableModels(): Promise<OllamaModel[]>
  async selectModel(modelName: string): Promise<void>
  async generateQuery(request: QueryRequest): Promise<QueryResponse>
  async streamQuery(request: QueryRequest): AsyncGenerator<string>
  
  // Métodos de utilidad
  private buildPrompt(naturalLanguage: string, schema: DatabaseSchema): string
  private parseResponse(response: string): QueryResponse
  private validateSQL(sql: string, schema: DatabaseSchema): boolean
}
```

### 3. Schema Context Provider

```typescript
class SchemaContextProvider {
  private connection: Connection;
  private cachedSchema: DatabaseSchema | null;

  async getSchema(): Promise<DatabaseSchema>
  async refreshSchema(): Promise<void>
  buildContextString(): string
  getRelevantTables(query: string): Table[]
  
  private formatSchemaForPrompt(schema: DatabaseSchema): string
  private identifyRelevantEntities(naturalLanguage: string): string[]
}
```

### 4. Componentes de UI

#### OllamaConnectionPanel
```typescript
interface OllamaConnectionPanelProps {
  onConnectionChange: (connected: boolean) => void;
}

// Funcionalidades:
// - Mostrar estado de conexión con Ollama
// - Listar modelos disponibles
// - Permitir selección de modelo
// - Mostrar información del modelo seleccionado
```

#### NaturalLanguageQueryInput
```typescript
interface NaturalLanguageQueryInputProps {
  onQueryGenerated: (sql: string, explanation: string) => void;
  isLoading: boolean;
  disabled: boolean;
}

// Funcionalidades:
// - Input para consultas en lenguaje natural
// - Botón para generar SQL
// - Mostrar progreso de generación
// - Historial de consultas recientes
```

#### QueryReviewDialog
```typescript
interface QueryReviewDialogProps {
  generatedSQL: string;
  explanation: string;
  onAccept: (sql: string) => void;
  onEdit: (sql: string) => void;
  onReject: () => void;
}

// Funcionalidades:
// - Mostrar SQL generado con syntax highlighting
// - Mostrar explicación de la consulta
// - Permitir edición antes de ejecutar
// - Opciones para aceptar, editar o rechazar
```

## Modelos de Datos

### Configuración de Ollama
```typescript
interface OllamaConfig {
  host: string;
  port: number;
  timeout: number;
  defaultModel: string;
  autoConnect: boolean;
  enableHistory: boolean;
  maxHistoryItems: number;
}
```

### Almacenamiento Local
- **ollama-config**: Configuración de conexión a Ollama
- **ollama-history**: Historial de consultas generadas
- **ollama-models**: Cache de modelos disponibles
- **ollama-preferences**: Preferencias del usuario (modelo favorito, etc.)

## Manejo de Errores

### Tipos de Errores
1. **ConnectionError**: Ollama no está disponible o no responde
2. **ModelError**: Modelo no disponible o no cargado
3. **GenerationError**: Error al generar la consulta SQL
4. **ValidationError**: SQL generado no es válido
5. **SchemaError**: Error al obtener el esquema de la base de datos

### Estrategias de Recuperación
- **Retry Logic**: Reintentos automáticos para errores de conexión
- **Fallback Models**: Usar modelo alternativo si el seleccionado falla
- **Graceful Degradation**: Continuar funcionando sin IA si Ollama no está disponible
- **User Feedback**: Mensajes claros sobre errores y posibles soluciones

## Estrategia de Pruebas

### Pruebas Unitarias
- **OllamaService**: Pruebas de conexión, generación de consultas, manejo de errores
- **SchemaContextProvider**: Pruebas de obtención y formateo de esquemas
- **Query Validation**: Pruebas de validación de SQL generado

### Pruebas de Integración
- **End-to-End Flow**: Desde entrada de lenguaje natural hasta ejecución de SQL
- **Database Integration**: Pruebas con diferentes tipos de bases de datos
- **Error Scenarios**: Pruebas de manejo de errores y recuperación

### Pruebas de UI
- **Component Testing**: Pruebas de componentes individuales
- **User Interaction**: Pruebas de flujos de usuario completos
- **Accessibility**: Pruebas de accesibilidad para usuarios con discapacidades

## Consideraciones de Seguridad

### Protección de Datos
- **Schema Filtering**: Filtrar información sensible del esquema antes de enviar a Ollama
- **Query Sanitization**: Validar y sanitizar consultas generadas
- **Local Processing**: Asegurar que los datos no salgan del entorno local
- **Audit Trail**: Registrar todas las interacciones con Ollama para auditoría

### Validación de Consultas
- **SQL Injection Prevention**: Validar consultas generadas contra patrones maliciosos
- **Permission Checking**: Verificar que las consultas respeten los permisos del usuario
- **Resource Limits**: Limitar consultas que puedan consumir demasiados recursos

## Integración con la Arquitectura Existente

### Modificaciones al SQL Editor
- Agregar botón "Generar con IA" junto a los botones existentes
- Integrar panel de Ollama en la interfaz actual
- Mantener compatibilidad con el flujo de trabajo existente

### Extensión del Sistema de Conexiones
- Agregar estado de Ollama al contexto de conexiones
- Integrar verificación de Ollama en el proceso de conexión
- Mantener configuración de Ollama por conexión si es necesario

### API Routes Adicionales
- `/api/ollama/status`: Verificar estado de Ollama
- `/api/ollama/models`: Obtener modelos disponibles
- `/api/ollama/generate`: Generar consulta SQL
- `/api/ollama/validate`: Validar consulta generada

## Configuración y Despliegue

### Variables de Entorno
```env
OLLAMA_HOST=localhost
OLLAMA_PORT=11434
OLLAMA_TIMEOUT=30000
OLLAMA_DEFAULT_MODEL=llama2
ENABLE_OLLAMA=true
```

### Dependencias Adicionales
- **ollama**: Cliente oficial de Ollama para Node.js
- **sql-parser**: Para validación y análisis de SQL
- **monaco-editor**: Para mejor experiencia de edición de SQL (opcional)

### Configuración de Desarrollo
- Script para verificar instalación de Ollama
- Documentación de setup para desarrolladores
- Ejemplos de configuración para diferentes entornos