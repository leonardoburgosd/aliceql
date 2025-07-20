/**
 * Ollama Recovery Strategies
 * Provides strategies for recovering from Ollama-related errors
 */

import { OllamaError, OllamaConnectionError, OllamaModelError, OllamaGenerationError, RecoveryStrategy, RetryUtil } from './ollama-error-handling';
import { OllamaService } from './ollama-service';
import { QueryRequest } from './types';

/**
 * Manager for implementing recovery strategies for Ollama errors
 */
export class OllamaRecoveryManager {
  private ollamaService: OllamaService;
  private fallbackModels: string[] = ['llama3', 'mistral', 'gemma'];
  private maxRetries: number = 3;
  private retryDelay: number = 1000;
  private useCache: boolean = true;
  
  constructor(ollamaService: OllamaService) {
    this.ollamaService = ollamaService;
  }
  
  /**
   * Sets configuration for recovery strategies
   */
  setConfig(config: {
    fallbackModels?: string[];
    maxRetries?: number;
    retryDelay?: number;
    useCache?: boolean;
  }) {
    if (config.fallbackModels) this.fallbackModels = config.fallbackModels;
    if (config.maxRetries !== undefined) this.maxRetries = config.maxRetries;
    if (config.retryDelay !== undefined) this.retryDelay = config.retryDelay;
    if (config.useCache !== undefined) this.useCache = config.useCache;
  }
  
  /**
   * Executes a function with appropriate recovery strategy based on error type
   * @param fn The function to execute
   * @returns The result of the function
   */
  async withRecovery<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (!(error instanceof OllamaError)) {
        throw error;
      }
      
      console.log(`Applying recovery strategy for error: ${error.name}`);
      
      // Get recovery strategy for this error
      const strategy = this.getRecoveryStrategy(error);
      
      if (!strategy.shouldRetry) {
        throw error;
      }
      
      // Apply recovery strategy based on error type
      if (error instanceof OllamaConnectionError) {
        return await this.recoverFromConnectionError(fn, error, strategy);
      } else if (error instanceof OllamaModelError) {
        return await this.recoverFromModelError(fn, error, strategy);
      } else if (error instanceof OllamaGenerationError) {
        return await this.recoverFromGenerationError(fn, error, strategy);
      } else {
        // For other error types, just use basic retry
        return await this.basicRetry(fn, error, strategy);
      }
    }
  }
  
  /**
   * Gets a recovery strategy for the given error
   */
  private getRecoveryStrategy(error: OllamaError): RecoveryStrategy {
    // Use the built-in recovery strategy from the error handler
    return {
      shouldRetry: true,
      retryCount: this.maxRetries,
      retryDelay: this.retryDelay,
      fallbackAction: 'none',
      degradeGracefully: true,
      userMessage: "Intentando recuperarse del error...",
    };
  }
  
  /**
   * Recovers from connection errors
   */
  private async recoverFromConnectionError<T>(
    fn: () => Promise<T>, 
    error: OllamaConnectionError,
    strategy: RecoveryStrategy
  ): Promise<T> {
    console.log('Attempting to recover from connection error...');
    
    // Try to reconnect
    try {
      await RetryUtil.withRetry(
        () => this.ollamaService.checkConnection(),
        {
          maxRetries: strategy.retryCount,
          retryDelay: strategy.retryDelay,
          onRetry: (attempt) => {
            console.log(`Reconnection attempt ${attempt}/${strategy.retryCount}...`);
          }
        }
      );
      
      // If reconnection successful, retry the original function
      return await fn();
    } catch (reconnectError) {
      console.error('Failed to reconnect to Ollama:', reconnectError);
      
      if (strategy.degradeGracefully) {
        // Return a degraded response or throw a more specific error
        throw new OllamaConnectionError(
          'Failed to recover from connection error. Service is currently unavailable.',
          error,
          [
            'El servicio de Ollama no está disponible en este momento.',
            'Verifica que Ollama esté instalado y ejecutándose.',
            'Intenta nuevamente más tarde.'
          ]
        );
      } else {
        throw error;
      }
    }
  }
  
  /**
   * Recovers from model errors
   */
  private async recoverFromModelError<T>(
    fn: () => Promise<T>, 
    error: OllamaModelError,
    strategy: RecoveryStrategy
  ): Promise<T> {
    console.log('Attempting to recover from model error...');
    
    // Get current model
    const currentModel = this.ollamaService.getSelectedModel();
    
    // Try alternative models
    for (const model of this.fallbackModels) {
      // Skip the current model
      if (model === currentModel) continue;
      
      try {
        console.log(`Trying alternative model: ${model}...`);
        await this.ollamaService.selectModel(model);
        
        // If model selection successful, retry the original function
        return await fn();
      } catch (modelError) {
        console.error(`Failed to use alternative model ${model}:`, modelError);
        // Continue to next model
      }
    }
    
    // If all models failed, throw error
    throw new OllamaModelError(
      'Failed to recover using alternative models.',
      error,
      [
        'No se pudo utilizar ningún modelo alternativo.',
        'Verifica que tengas al menos un modelo instalado en Ollama.',
        'Intenta descargar un modelo usando "ollama pull llama3" u otro modelo.'
      ]
    );
  }
  
  /**
   * Recovers from generation errors
   */
  private async recoverFromGenerationError<T>(
    fn: () => Promise<T>, 
    error: OllamaGenerationError,
    strategy: RecoveryStrategy
  ): Promise<T> {
    console.log('Attempting to recover from generation error...');
    
    // Try with basic retry first
    try {
      return await RetryUtil.withRetry(
        fn,
        {
          maxRetries: strategy.retryCount,
          retryDelay: strategy.retryDelay,
          onRetry: (attempt) => {
            console.log(`Generation retry attempt ${attempt}/${strategy.retryCount}...`);
          }
        }
      );
    } catch (retryError) {
      console.error('Failed to recover with retries:', retryError);
      
      // If retries failed and this is a query generation, try simplifying
      if (this.isQueryGenerationFunction(fn)) {
        try {
          console.log('Trying with simplified query parameters...');
          return await this.retryWithSimplifiedParameters(fn as any);
        } catch (simplifyError) {
          console.error('Failed to recover with simplified parameters:', simplifyError);
        }
      }
      
      // If all recovery attempts failed
      throw new OllamaGenerationError(
        'Failed to recover from generation error after multiple attempts.',
        error,
        [
          'No se pudo generar la consulta después de varios intentos.',
          'Intenta reformular tu consulta en lenguaje natural.',
          'Proporciona más contexto o detalles en tu consulta.',
          'Prueba con un modelo diferente.'
        ]
      );
    }
  }
  
  /**
   * Basic retry strategy
   */
  private async basicRetry<T>(
    fn: () => Promise<T>, 
    error: OllamaError,
    strategy: RecoveryStrategy
  ): Promise<T> {
    return await RetryUtil.withRetry(
      fn,
      {
        maxRetries: strategy.retryCount,
        retryDelay: strategy.retryDelay,
        onRetry: (attempt) => {
          console.log(`Retry attempt ${attempt}/${strategy.retryCount}...`);
        }
      }
    );
  }
  
  /**
   * Checks if a function is likely a query generation function
   */
  private isQueryGenerationFunction(fn: Function): boolean {
    // This is a heuristic - in a real implementation we would have a better way to identify function types
    const fnString = fn.toString().toLowerCase();
    return fnString.includes('query') && fnString.includes('generate');
  }
  
  /**
   * Retries with simplified parameters for query generation
   */
  private async retryWithSimplifiedParameters(
    fn: (request: QueryRequest, ...args: any[]) => Promise<any>
  ): Promise<any> {
    // This is a placeholder implementation
    // In a real implementation, we would extract the request from the function and simplify it
    throw new Error('Not implemented');
  }
}

/**
 * Decorator for adding recovery strategies to OllamaService methods
 */
export function withRecovery<T>(
  target: any,
  propertyKey: string,
  descriptor: PropertyDescriptor
): PropertyDescriptor {
  const originalMethod = descriptor.value;
  
  descriptor.value = async function(...args: any[]) {
    const recoveryManager = new OllamaRecoveryManager(this);
    
    return await recoveryManager.withRecovery(() => originalMethod.apply(this, args));
  };
  
  return descriptor;
}