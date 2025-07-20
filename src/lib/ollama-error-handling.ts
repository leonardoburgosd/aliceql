/**
 * Ollama Error Handling System
 * Provides specialized error classes and utilities for handling Ollama-related errors
 */

/**
 * Base class for all Ollama-related errors
 */
export class OllamaError extends Error {
  constructor(
    message: string, 
    public cause?: Error,
    public errorCode?: string,
    public userMessage?: string,
    public suggestions?: string[]
  ) {
    super(message);
    this.name = 'OllamaError';
  }

  /**
   * Gets a user-friendly message for this error
   */
  getUserFriendlyMessage(): string {
    return this.userMessage || this.message;
  }

  /**
   * Gets suggestions for resolving this error
   */
  getSuggestions(): string[] {
    return this.suggestions || [];
  }
}

/**
 * Error thrown when connection to Ollama fails
 */
export class OllamaConnectionError extends OllamaError {
  constructor(
    message: string, 
    cause?: Error,
    suggestions?: string[]
  ) {
    const userMessage = "No se pudo conectar con Ollama. Por favor, verifica que Ollama esté instalado y ejecutándose.";
    const defaultSuggestions = [
      "Asegúrate de que Ollama esté instalado en tu sistema",
      "Verifica que el servicio de Ollama esté en ejecución",
      "Comprueba la configuración de host y puerto en la configuración",
      "Verifica que no haya un firewall bloqueando la conexión"
    ];

    super(
      message, 
      cause, 
      'OLLAMA_CONNECTION_ERROR',
      userMessage,
      suggestions || defaultSuggestions
    );
    this.name = 'OllamaConnectionError';
  }

  /**
   * Creates a specific connection error based on the cause
   */
  static fromCause(cause: Error): OllamaConnectionError {
    const errorMessage = cause.message.toLowerCase();
    
    if (errorMessage.includes('econnrefused')) {
      return new OllamaConnectionError(
        `Connection refused: ${cause.message}`,
        cause,
        [
          "Ollama no está ejecutándose. Inicia el servicio de Ollama",
          "Verifica que el puerto configurado (por defecto 11434) sea correcto",
          "Asegúrate de que no haya otro servicio usando el mismo puerto"
        ]
      );
    }
    
    if (errorMessage.includes('timeout') || errorMessage.includes('timed out')) {
      return new OllamaConnectionError(
        `Connection timed out: ${cause.message}`,
        cause,
        [
          "La conexión con Ollama está tardando demasiado. Puede que esté sobrecargado",
          "Intenta aumentar el tiempo de espera en la configuración",
          "Reinicia el servicio de Ollama"
        ]
      );
    }
    
    if (errorMessage.includes('network') || errorMessage.includes('dns')) {
      return new OllamaConnectionError(
        `Network error: ${cause.message}`,
        cause,
        [
          "Hay un problema de red. Verifica tu conexión a internet",
          "Si estás usando una URL personalizada, asegúrate de que sea correcta",
          "Comprueba que no haya restricciones de red que bloqueen la conexión"
        ]
      );
    }
    
    // Default case
    return new OllamaConnectionError(
      `Failed to connect to Ollama: ${cause.message}`,
      cause
    );
  }
}

/**
 * Error thrown when there's an issue with Ollama models
 */
export class OllamaModelError extends OllamaError {
  constructor(
    message: string, 
    cause?: Error,
    suggestions?: string[]
  ) {
    const userMessage = "Hubo un problema con el modelo de Ollama seleccionado.";
    const defaultSuggestions = [
      "Verifica que el modelo esté correctamente instalado",
      "Intenta descargar nuevamente el modelo",
      "Prueba con un modelo diferente",
      "Asegúrate de tener suficiente espacio en disco"
    ];

    super(
      message, 
      cause, 
      'OLLAMA_MODEL_ERROR',
      userMessage,
      suggestions || defaultSuggestions
    );
    this.name = 'OllamaModelError';
  }

  /**
   * Creates a specific model error based on the cause and model name
   */
  static fromCause(cause: Error, modelName?: string): OllamaModelError {
    const errorMessage = cause?.message?.toLowerCase() || '';
    
    if (errorMessage.includes('not found') || errorMessage.includes('no such model')) {
      return new OllamaModelError(
        `Model ${modelName || ''} not found: ${cause.message}`,
        cause,
        [
          `El modelo "${modelName || 'seleccionado'}" no está instalado en Ollama`,
          "Ejecuta 'ollama pull nombredelmodelo' para descargar el modelo",
          "Verifica que el nombre del modelo sea correcto",
          "Consulta los modelos disponibles en https://ollama.com/library"
        ]
      );
    }
    
    if (errorMessage.includes('memory') || errorMessage.includes('resources')) {
      return new OllamaModelError(
        `Insufficient resources for model ${modelName || ''}: ${cause.message}`,
        cause,
        [
          "El modelo requiere más recursos de los disponibles en tu sistema",
          "Intenta con un modelo más pequeño o cuantizado",
          "Cierra otras aplicaciones para liberar memoria",
          "Verifica los requisitos de hardware del modelo"
        ]
      );
    }
    
    if (errorMessage.includes('load') || errorMessage.includes('loading')) {
      return new OllamaModelError(
        `Failed to load model ${modelName || ''}: ${cause.message}`,
        cause,
        [
          "Hubo un problema al cargar el modelo",
          "Intenta reiniciar el servicio de Ollama",
          "Verifica que el modelo no esté corrupto",
          "Considera descargar nuevamente el modelo"
        ]
      );
    }
    
    // Default case
    return new OllamaModelError(
      `Model error with ${modelName || 'selected model'}: ${cause.message}`,
      cause
    );
  }
}

/**
 * Error thrown when query generation fails
 */
export class OllamaGenerationError extends OllamaError {
  constructor(
    message: string, 
    cause?: Error,
    suggestions?: string[]
  ) {
    const userMessage = "No se pudo generar la consulta SQL. Hubo un problema durante la generación.";
    const defaultSuggestions = [
      "Intenta reformular tu consulta en lenguaje natural",
      "Proporciona más contexto o detalles en tu consulta",
      "Prueba con un modelo diferente",
      "Verifica que el esquema de la base de datos sea correcto"
    ];

    super(
      message, 
      cause, 
      'OLLAMA_GENERATION_ERROR',
      userMessage,
      suggestions || defaultSuggestions
    );
    this.name = 'OllamaGenerationError';
  }

  /**
   * Creates a specific generation error based on the cause and query details
   */
  static fromCause(cause: Error, query?: string): OllamaGenerationError {
    const errorMessage = cause?.message?.toLowerCase() || '';
    
    if (errorMessage.includes('timeout') || errorMessage.includes('timed out')) {
      return new OllamaGenerationError(
        `Generation timed out: ${cause.message}`,
        cause,
        [
          "La generación de la consulta tardó demasiado tiempo",
          "Intenta con una consulta más simple",
          "Aumenta el tiempo de espera en la configuración",
          "Prueba con un modelo más pequeño y rápido"
        ]
      );
    }
    
    if (errorMessage.includes('context') || errorMessage.includes('token')) {
      return new OllamaGenerationError(
        `Context length exceeded: ${cause.message}`,
        cause,
        [
          "El esquema de la base de datos es demasiado grande para el contexto del modelo",
          "Intenta filtrar las tablas relevantes en lugar de enviar todo el esquema",
          "Usa un modelo con mayor capacidad de contexto",
          "Simplifica la consulta o divide en consultas más pequeñas"
        ]
      );
    }
    
    if (errorMessage.includes('parse') || errorMessage.includes('json') || errorMessage.includes('format')) {
      return new OllamaGenerationError(
        `Response parsing error: ${cause.message}`,
        cause,
        [
          "El modelo generó una respuesta con formato incorrecto",
          "Intenta con un modelo diferente",
          "Reformula la consulta para ser más específico",
          "Verifica que el prompt esté correctamente formateado"
        ]
      );
    }
    
    if (errorMessage.includes('empty') || errorMessage.includes('no sql')) {
      return new OllamaGenerationError(
        `Empty SQL generated: ${cause.message}`,
        cause,
        [
          "El modelo no pudo generar SQL para tu consulta",
          "Intenta ser más específico en tu consulta",
          "Proporciona más contexto sobre lo que necesitas",
          "Verifica que la consulta sea compatible con el esquema proporcionado"
        ]
      );
    }
    
    // Default case
    return new OllamaGenerationError(
      `Failed to generate SQL: ${cause.message}`,
      cause
    );
  }
}

/**
 * Error thrown when there's an issue with the database schema
 */
export class OllamaSchemaError extends OllamaError {
  constructor(
    message: string, 
    cause?: Error,
    suggestions?: string[]
  ) {
    const userMessage = "Hubo un problema con el esquema de la base de datos.";
    const defaultSuggestions = [
      "Verifica la conexión a la base de datos",
      "Asegúrate de tener permisos para acceder al esquema",
      "Intenta refrescar el esquema manualmente",
      "Comprueba que la base de datos esté disponible"
    ];

    super(
      message, 
      cause, 
      'OLLAMA_SCHEMA_ERROR',
      userMessage,
      suggestions || defaultSuggestions
    );
    this.name = 'OllamaSchemaError';
  }
}

/**
 * Error thrown when there's a validation issue with generated SQL
 */
export class OllamaValidationError extends OllamaError {
  constructor(
    message: string, 
    public validationErrors: string[],
    cause?: Error,
    suggestions?: string[]
  ) {
    const userMessage = "La consulta SQL generada no es válida.";
    const defaultSuggestions = [
      "Revisa los errores de validación específicos",
      "Intenta reformular tu consulta en lenguaje natural",
      "Proporciona más contexto o detalles en tu consulta",
      "Prueba con un modelo diferente"
    ];

    super(
      message, 
      cause, 
      'OLLAMA_VALIDATION_ERROR',
      userMessage,
      suggestions || defaultSuggestions
    );
    this.name = 'OllamaValidationError';
    
    // Add validation errors to suggestions if not provided
    if (!suggestions && validationErrors.length > 0) {
      this.suggestions = [
        ...defaultSuggestions,
        "Errores específicos:",
        ...validationErrors.map(err => `  - ${err}`)
      ];
    }
  }
}

/**
 * Error thrown when there's a security issue with generated SQL
 */
export class OllamaSecurityError extends OllamaError {
  constructor(
    message: string, 
    public securityIssues: { description: string, severity: string }[],
    cause?: Error
  ) {
    const userMessage = "La consulta SQL generada contiene problemas de seguridad.";
    const suggestions = [
      "La consulta generada contiene operaciones potencialmente peligrosas",
      "Intenta reformular tu consulta para evitar operaciones sensibles",
      "Revisa los problemas de seguridad específicos:",
      ...securityIssues.map(issue => `  - ${issue.description} (${issue.severity})`)
    ];

    super(
      message, 
      cause, 
      'OLLAMA_SECURITY_ERROR',
      userMessage,
      suggestions
    );
    this.name = 'OllamaSecurityError';
  }
}

/**
 * Utility class for handling Ollama errors
 */
export class OllamaErrorHandler {
  /**
   * Handles an error by converting it to an appropriate OllamaError
   * @param error The error to handle
   * @param context Additional context for error handling
   * @returns An appropriate OllamaError
   */
  static handleError(error: any, context?: { 
    modelName?: string, 
    query?: string,
    operation?: 'connect' | 'model' | 'generate' | 'schema' | 'validate'
  }): OllamaError {
    // If it's already an OllamaError, return it
    if (error instanceof OllamaError) {
      return error;
    }
    
    // Convert based on context and error message
    const operation = context?.operation || this.guessOperation(error);
    
    switch (operation) {
      case 'connect':
        return OllamaConnectionError.fromCause(error);
      
      case 'model':
        return OllamaModelError.fromCause(error, context?.modelName);
      
      case 'generate':
        return OllamaGenerationError.fromCause(error, context?.query);
      
      case 'schema':
        return new OllamaSchemaError(`Schema error: ${error.message}`, error);
      
      case 'validate':
        return new OllamaValidationError(
          `Validation error: ${error.message}`, 
          Array.isArray(error.errors) ? error.errors : [error.message],
          error
        );
      
      default:
        // Generic OllamaError for unknown cases
        return new OllamaError(
          `Ollama error: ${error.message}`, 
          error,
          'OLLAMA_UNKNOWN_ERROR',
          "Ocurrió un error inesperado con Ollama.",
          ["Intenta nuevamente", "Si el problema persiste, reinicia la aplicación"]
        );
    }
  }
  
  /**
   * Attempts to guess the operation type from the error
   */
  private static guessOperation(error: Error): 'connect' | 'model' | 'generate' | 'schema' | 'validate' {
    const message = error.message.toLowerCase();
    
    if (message.includes('connect') || message.includes('connection') || 
        message.includes('network') || message.includes('econnrefused')) {
      return 'connect';
    }
    
    if (message.includes('model') || message.includes('not found') || 
        message.includes('no such model')) {
      return 'model';
    }
    
    if (message.includes('generate') || message.includes('generation') || 
        message.includes('response') || message.includes('sql')) {
      return 'generate';
    }
    
    if (message.includes('schema') || message.includes('database') || 
        message.includes('table') || message.includes('column')) {
      return 'schema';
    }
    
    if (message.includes('valid') || message.includes('syntax') || 
        message.includes('parse')) {
      return 'validate';
    }
    
    return 'generate'; // Default to generate as most common
  }
  
  /**
   * Creates a recovery strategy for the given error
   * @param error The error to create a recovery strategy for
   * @returns A recovery strategy object
   */
  static createRecoveryStrategy(error: OllamaError): RecoveryStrategy {
    if (error instanceof OllamaConnectionError) {
      return {
        shouldRetry: true,
        retryCount: 3,
        retryDelay: 1000,
        fallbackAction: 'reconnect',
        degradeGracefully: true,
        userMessage: "Intentando reconectar con Ollama...",
      };
    }
    
    if (error instanceof OllamaModelError) {
      return {
        shouldRetry: true,
        retryCount: 2,
        retryDelay: 500,
        fallbackAction: 'alternative_model',
        degradeGracefully: true,
        userMessage: "Intentando cargar un modelo alternativo...",
      };
    }
    
    if (error instanceof OllamaGenerationError) {
      return {
        shouldRetry: true,
        retryCount: 2,
        retryDelay: 1000,
        fallbackAction: 'simplify_query',
        degradeGracefully: true,
        userMessage: "Intentando generar nuevamente con parámetros ajustados...",
      };
    }
    
    if (error instanceof OllamaSchemaError) {
      return {
        shouldRetry: true,
        retryCount: 1,
        retryDelay: 1000,
        fallbackAction: 'use_cache',
        degradeGracefully: true,
        userMessage: "Intentando usar esquema en caché...",
      };
    }
    
    // Default strategy
    return {
      shouldRetry: false,
      retryCount: 0,
      retryDelay: 0,
      fallbackAction: 'none',
      degradeGracefully: true,
      userMessage: "No se pudo recuperar del error.",
    };
  }
}

/**
 * Recovery strategy for handling errors
 */
export interface RecoveryStrategy {
  shouldRetry: boolean;
  retryCount: number;
  retryDelay: number;
  fallbackAction: 'none' | 'reconnect' | 'alternative_model' | 'simplify_query' | 'use_cache';
  degradeGracefully: boolean;
  userMessage: string;
}

/**
 * Utility for implementing retry logic
 */
export class RetryUtil {
  /**
   * Executes a function with retry logic
   * @param fn The function to execute
   * @param options Retry options
   * @returns The result of the function
   */
  static async withRetry<T>(
    fn: () => Promise<T>,
    options: {
      maxRetries?: number;
      retryDelay?: number;
      onRetry?: (attempt: number, error: Error) => void;
      shouldRetry?: (error: Error) => boolean;
    } = {}
  ): Promise<T> {
    const maxRetries = options.maxRetries || 3;
    const retryDelay = options.retryDelay || 1000;
    const onRetry = options.onRetry || (() => {});
    const shouldRetry = options.shouldRetry || (() => true);
    
    let lastError: Error;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        if (attempt < maxRetries && shouldRetry(lastError)) {
          onRetry(attempt + 1, lastError);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
        } else {
          break;
        }
      }
    }
    
    throw lastError!;
  }
}