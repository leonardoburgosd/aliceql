/**
 * OllamaService with recovery strategies
 * Wraps the OllamaService with automatic error recovery
 */

import { OllamaService } from './ollama-service';
import { OllamaRecoveryManager } from './ollama-recovery-strategies';
import { OllamaError, OllamaConnectionError, OllamaModelError, OllamaGenerationError } from './ollama-error-handling';
import { OllamaModel, OllamaConnection, QueryRequest, QueryResponse, QueryHistory } from './types';

/**
 * OllamaService wrapper with automatic error recovery
 */
export class OllamaServiceWithRecovery {
  private ollamaService: OllamaService;
  private recoveryManager: OllamaRecoveryManager;
  
  constructor(ollamaService?: OllamaService) {
    this.ollamaService = ollamaService || new OllamaService();
    this.recoveryManager = new OllamaRecoveryManager(this.ollamaService);
  }
  
  /**
   * Configure recovery strategies
   */
  configureRecovery(config: {
    fallbackModels?: string[];
    maxRetries?: number;
    retryDelay?: number;
    useCache?: boolean;
  }) {
    this.recoveryManager.setConfig(config);
  }
  
  /**
   * Check connection to Ollama with automatic recovery
   */
  async checkConnection(): Promise<boolean> {
    return await this.recoveryManager.withRecovery(
      () => this.ollamaService.checkConnection()
    );
  }
  
  /**
   * Get available models with automatic recovery
   */
  async getAvailableModels(): Promise<OllamaModel[]> {
    return await this.recoveryManager.withRecovery(
      () => this.ollamaService.getAvailableModels()
    );
  }
  
  /**
   * Select model with automatic recovery
   */
  async selectModel(modelName: string): Promise<void> {
    return await this.recoveryManager.withRecovery(
      () => this.ollamaService.selectModel(modelName)
    );
  }
  
  /**
   * Generate query with automatic recovery
   */
  async generateQuery(
    request: QueryRequest, 
    queryHistory?: QueryHistory[], 
    learningConfig?: {
      enableLearning: boolean;
      learningThreshold: number;
      applyPatterns: boolean;
    },
    advancedConfig?: {
      temperature: number;
      topP: number;
      topK: number;
      repeatPenalty: number;
      presencePenalty: number;
      frequencyPenalty: number;
      seed: number | null;
      numPredict: number;
      numCtx: number;
      debugMode: boolean;
    }
  ): Promise<QueryResponse> {
    return await this.recoveryManager.withRecovery(
      () => this.ollamaService.generateQuery(request, queryHistory, learningConfig, advancedConfig)
    );
  }
  
  /**
   * Stream query with automatic recovery
   * Note: Streaming with recovery is more complex, so we implement a custom recovery strategy
   */
  async *streamQuery(
    request: QueryRequest,
    advancedConfig?: {
      temperature: number;
      topP: number;
      topK: number;
      repeatPenalty: number;
      presencePenalty: number;
      frequencyPenalty: number;
      seed: number | null;
      numPredict: number;
      numCtx: number;
      debugMode: boolean;
    }
  ): AsyncGenerator<string> {
    try {
      // First try with normal streaming
      const stream = this.ollamaService.streamQuery(request, advancedConfig);
      for await (const chunk of stream) {
        yield chunk;
      }
    } catch (error) {
      console.error('Streaming failed, falling back to non-streaming generation:', error);
      
      // If streaming fails, fall back to non-streaming generation
      try {
        const response = await this.generateQuery(request, undefined, undefined, advancedConfig);
        yield response.generatedSQL;
      } catch (fallbackError) {
        console.error('Fallback generation also failed:', fallbackError);
        throw fallbackError;
      }
    }
  }
  
  // Delegate other methods to the underlying service
  getSelectedModel(): string | null {
    return this.ollamaService.getSelectedModel();
  }
  
  getConnectionStatus(): boolean {
    return this.ollamaService.getConnectionStatus();
  }
  
  getCachedModels(): OllamaModel[] {
    return this.ollamaService.getCachedModels();
  }
  
  getConnectionInfo(): OllamaConnection {
    return this.ollamaService.getConnectionInfo();
  }
}

/**
 * Factory function to create an OllamaService with recovery
 */
export function createOllamaServiceWithRecovery(config?: {
  fallbackModels?: string[];
  maxRetries?: number;
  retryDelay?: number;
  useCache?: boolean;
}): OllamaServiceWithRecovery {
  const service = new OllamaServiceWithRecovery();
  
  if (config) {
    service.configureRecovery(config);
  }
  
  return service;
}