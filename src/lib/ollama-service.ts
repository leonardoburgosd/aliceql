import { Ollama } from 'ollama';
import { OllamaModel, OllamaConnection, QueryRequest, QueryResponse, DatabaseSchema, Table, QueryHistory } from './types';
import { getOllamaConfig } from './ollama-config';
import { QueryHistoryAnalyzer } from './query-history-analyzer';
import { SQLValidator } from './sql-validator';
import { 
  OllamaError,
  OllamaConnectionError, 
  OllamaModelError, 
  OllamaGenerationError,
  OllamaValidationError,
  OllamaSecurityError,
  OllamaErrorHandler,
  RetryUtil
} from './ollama-error-handling';
import { queryResponseCache } from './ollama-response-cache';
import { promptOptimizer } from './ollama-prompt-optimizer';

// Re-export error classes for external use
export {
  OllamaError,
  OllamaConnectionError,
  OllamaModelError,
  OllamaGenerationError,
  OllamaValidationError,
  OllamaSecurityError,
};

export class OllamaService {
  private ollama: Ollama;
  private config = getOllamaConfig();
  private selectedModel: string | null = null;
  private connectionStatus: boolean = false;
  private availableModels: OllamaModel[] = [];

  constructor() {
    this.ollama = new Ollama({
      host: `http://${this.config.host}:${this.config.port}`,
    });
  }

  async checkConnection(): Promise<boolean> {
    try {
      // Use RetryUtil for automatic retry with exponential backoff
      const response = await RetryUtil.withRetry(
        () => this.ollama.list(),
        {
          maxRetries: 2,
          retryDelay: 500,
          onRetry: (attempt) => {
            console.log(`Retrying connection to Ollama (attempt ${attempt})...`);
          },
          shouldRetry: (error) => {
            // Only retry on network errors, not on "model not found" errors
            const errorMsg = error.message.toLowerCase();
            return errorMsg.includes('network') || 
                   errorMsg.includes('econnrefused') || 
                   errorMsg.includes('timeout');
          }
        }
      );
      
      this.connectionStatus = true;
      this.availableModels = response.models.map(model => ({
        name: model.name,
        size: model.size,
        digest: model.digest,
        modified_at: model.modified_at.toString(),
        details: model.details ? {
          format: model.details.format,
          family: model.details.family,
          families: model.details.families || [],
          parameter_size: model.details.parameter_size,
          quantization_level: model.details.quantization_level,
        } : undefined,
      }));
      return true;
    } catch (error) {
      this.connectionStatus = false;
      this.availableModels = [];
      console.error('Failed to connect to Ollama:', error);
      
      // Use the error handler to create a specific connection error
      throw OllamaConnectionError.fromCause(
        error instanceof Error ? error : new Error(String(error))
      );
    }
  }

  async getAvailableModels(): Promise<OllamaModel[]> {
    try {
      // Use RetryUtil for automatic retry
      const response = await RetryUtil.withRetry(
        () => this.ollama.list(),
        {
          maxRetries: 2,
          retryDelay: 500,
          onRetry: (attempt) => {
            console.log(`Retrying to get available models (attempt ${attempt})...`);
          }
        }
      );
      
      const models = response.models.map(model => ({
        name: model.name,
        size: model.size,
        digest: model.digest,
        modified_at: model.modified_at.toString(),
        details: model.details ? {
          format: model.details.format,
          family: model.details.family,
          families: model.details.families || [],
          parameter_size: model.details.parameter_size,
          quantization_level: model.details.quantization_level,
        } : undefined,
      }));
      
      this.availableModels = models;
      return models;
    } catch (error) {
      console.error('Failed to get available models:', error);
      
      // Use the error handler to create a specific connection error
      throw OllamaErrorHandler.handleError(error, { operation: 'connect' });
    }
  }

  async selectModel(modelName: string): Promise<void> {
    try {
      // Check if model exists in available models
      if (this.availableModels.length === 0) {
        await this.getAvailableModels();
      }
      
      const modelExists = this.availableModels.some(model => model.name === modelName);
      if (!modelExists) {
        throw OllamaModelError.fromCause(
          new Error(`Model '${modelName}' is not available`),
          modelName
        );
      }

      // Test the model by making a simple generation request with retry logic
      await RetryUtil.withRetry(
        () => this.ollama.generate({
          model: modelName,
          prompt: 'Test connection',
          stream: false,
        }),
        {
          maxRetries: 2,
          retryDelay: 1000,
          onRetry: (attempt) => {
            console.log(`Retrying to load model '${modelName}' (attempt ${attempt})...`);
          }
        }
      );

      this.selectedModel = modelName;
    } catch (error) {
      if (error instanceof OllamaModelError) {
        throw error;
      }
      console.error('Failed to select model:', error);
      throw OllamaModelError.fromCause(
        error instanceof Error ? error : new Error(String(error)),
        modelName
      );
    }
  }

  getSelectedModel(): string | null {
    return this.selectedModel;
  }

  getConnectionStatus(): boolean {
    return this.connectionStatus;
  }

  getCachedModels(): OllamaModel[] {
    return this.availableModels;
  }

  getConnectionInfo(): OllamaConnection {
    return {
      isConnected: this.connectionStatus,
      host: this.config.host,
      port: this.config.port,
      availableModels: this.availableModels,
      selectedModel: this.selectedModel,
    };
  }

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
      useCache: boolean;
    }
  ): Promise<QueryResponse> {
    if (!this.selectedModel) {
      throw OllamaModelError.fromCause(
        new Error('No model selected'),
        'none'
      );
    }

    if (!this.connectionStatus) {
      throw OllamaConnectionError.fromCause(
        new Error('Not connected to Ollama')
      );
    }
    
    // Check cache first if caching is enabled
    const useCaching = advancedConfig?.useCache !== false;
    if (useCaching) {
      const cachedResponse = queryResponseCache.getQueryResponse(request);
      if (cachedResponse) {
        console.log('Using cached response for query');
        return cachedResponse;
      }
    }

    // Identify relevant tables for the query
    const relevantTables = this.identifyRelevantTables(request.naturalLanguage, request.context);
    
    // Build optimized prompt with query history context if available
    const prompt = promptOptimizer.optimizeGenerationPrompt(
      request.naturalLanguage,
      request.context,
      relevantTables,
      queryHistory
    );
    
    // Get advanced configuration from localStorage if available
    let modelOptions = {
      temperature: 0.1, // Lower temperature for more consistent SQL generation
      top_p: 0.9,
    };
    
    // If advanced config is provided, use it
    if (advancedConfig) {
      modelOptions = {
        temperature: advancedConfig.temperature,
        top_p: advancedConfig.topP,
        ...(advancedConfig.topK && { top_k: advancedConfig.topK }),
        ...(advancedConfig.repeatPenalty && { repeat_penalty: advancedConfig.repeatPenalty }),
        ...(advancedConfig.presencePenalty && { presence_penalty: advancedConfig.presencePenalty }),
        ...(advancedConfig.frequencyPenalty && { frequency_penalty: advancedConfig.frequencyPenalty }),
        ...(advancedConfig.seed && { seed: advancedConfig.seed }),
        ...(advancedConfig.numPredict && { num_predict: advancedConfig.numPredict }),
        ...(advancedConfig.numCtx && { num_ctx: advancedConfig.numCtx }),
      };
      
      // Log debug information if debug mode is enabled
      if (advancedConfig.debugMode) {
        console.log('Ollama generate request:', {
          model: this.selectedModel,
          prompt,
          options: modelOptions
        });
      }
    }
    
    try {
      // Use RetryUtil for automatic retry with generation
      const response = await RetryUtil.withRetry(
        () => this.ollama.generate({
          model: this.selectedModel!,
          prompt,
          stream: false,
          options: modelOptions,
        }),
        {
          maxRetries: 2,
          retryDelay: 1000,
          onRetry: (attempt) => {
            console.log(`Retrying query generation (attempt ${attempt})...`);
          },
          shouldRetry: (error) => {
            // Only retry on timeout or temporary errors
            const errorMsg = error.message.toLowerCase();
            return errorMsg.includes('timeout') || 
                   errorMsg.includes('temporary') ||
                   errorMsg.includes('network');
          }
        }
      );

      const queryResponse = this.parseResponse(response.response);
      
      // Basic SQL validation
      if (!queryResponse.generatedSQL.trim()) {
        throw OllamaGenerationError.fromCause(
          new Error('Generated SQL is empty'),
          request.naturalLanguage
        );
      }

      // If we have query history, analyze it and add suggestions
      if (queryHistory && queryHistory.length > 0) {
        const analysis = QueryHistoryAnalyzer.analyzeModifications(queryHistory);
        if (analysis.suggestions.length > 0) {
          queryResponse.suggestions = [
            ...(queryResponse.suggestions || []),
            ...analysis.suggestions
          ];
        }
      }
      
      // Cache the successful response if caching is enabled
      if (useCaching) {
        queryResponseCache.cacheQueryResponse(request, queryResponse);
      }

      return queryResponse;
    } catch (error) {
      console.error('Failed to generate query:', error);
      
      if (error instanceof OllamaError) {
        throw error;
      }
      
      // Use the error handler to create a specific generation error
      throw OllamaGenerationError.fromCause(
        error instanceof Error ? error : new Error(String(error)),
        request.naturalLanguage
      );
    }
  }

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
      useCache: boolean;
    }
  ): AsyncGenerator<string> {
    if (!this.selectedModel) {
      throw OllamaModelError.fromCause(
        new Error('No model selected'),
        'none'
      );
    }

    if (!this.connectionStatus) {
      throw OllamaConnectionError.fromCause(
        new Error('Not connected to Ollama')
      );
    }

    // Identify relevant tables for the query
    const relevantTables = this.identifyRelevantTables(request.naturalLanguage, request.context);
    
    // Build optimized prompt
    const prompt = promptOptimizer.optimizeGenerationPrompt(
      request.naturalLanguage,
      request.context,
      relevantTables
    );
    
    // Get advanced configuration from localStorage if available
    let modelOptions = {
      temperature: 0.1, // Lower temperature for more consistent SQL generation
      top_p: 0.9,
    };
    
    // If advanced config is provided, use it
    if (advancedConfig) {
      modelOptions = {
        temperature: advancedConfig.temperature,
        top_p: advancedConfig.topP,
        ...(advancedConfig.topK && { top_k: advancedConfig.topK }),
        ...(advancedConfig.repeatPenalty && { repeat_penalty: advancedConfig.repeatPenalty }),
        ...(advancedConfig.presencePenalty && { presence_penalty: advancedConfig.presencePenalty }),
        ...(advancedConfig.frequencyPenalty && { frequency_penalty: advancedConfig.frequencyPenalty }),
        ...(advancedConfig.seed && { seed: advancedConfig.seed }),
        ...(advancedConfig.numPredict && { num_predict: advancedConfig.numPredict }),
        ...(advancedConfig.numCtx && { num_ctx: advancedConfig.numCtx }),
      };
      
      // Log debug information if debug mode is enabled
      if (advancedConfig.debugMode) {
        console.log('Ollama stream request:', {
          model: this.selectedModel,
          prompt,
          options: modelOptions
        });
      }
    }
    
    try {
      // For streaming, we don't use RetryUtil since it's not suitable for generators
      // Instead, we'll implement a simple retry mechanism if needed in the future
      const stream = await this.ollama.generate({
        model: this.selectedModel,
        prompt,
        stream: true,
        options: modelOptions,
      });

      let fullResponse = '';
      for await (const chunk of stream) {
        if (chunk.response) {
          fullResponse += chunk.response;
          yield chunk.response;
        }
      }
      
      // Cache the full response if caching is enabled
      const useCaching = advancedConfig?.useCache !== false;
      if (useCaching) {
        try {
          const parsedResponse = this.parseResponse(fullResponse);
          queryResponseCache.cacheQueryResponse(request, parsedResponse);
        } catch (error) {
          // Ignore caching errors during streaming
          console.warn('Failed to cache streaming response:', error);
        }
      }
    } catch (error) {
      console.error('Failed to stream query generation:', error);
      
      if (error instanceof OllamaError) {
        throw error;
      }
      
      throw OllamaGenerationError.fromCause(
        error instanceof Error ? error : new Error(String(error)),
        request.naturalLanguage
      );
    }
  }

  /**
   * Identifies relevant tables for a natural language query
   * This method is kept public to be used by the prompt optimizer
   */
  identifyRelevantTables(naturalLanguage: string, schema: DatabaseSchema): Table[] {
    const query = naturalLanguage.toLowerCase();
    const relevantTables: Table[] = [];
    
    // Simple keyword matching to identify relevant tables
    schema.tables.forEach(table => {
      const tableName = table.name.toLowerCase();
      const tableWords = tableName.split('_');
      
      // Check if table name or its parts appear in the query
      if (query.includes(tableName) || tableWords.some(word => query.includes(word))) {
        relevantTables.push(table);
      }
      
      // Check if any column names appear in the query
      table.columns.forEach(column => {
        const columnName = column.name.toLowerCase();
        if (query.includes(columnName)) {
          if (!relevantTables.some(t => t.name === table.name)) {
            relevantTables.push(table);
          }
        }
      });
    });
    
    return relevantTables;
  }

  private parseResponse(response: string): QueryResponse {
    try {
      // Try to extract JSON from the response if it's wrapped in other text
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      const jsonString = jsonMatch ? jsonMatch[0] : response;
      
      const parsed = JSON.parse(jsonString);
      
      const queryResponse: QueryResponse = {
        generatedSQL: parsed.sql || parsed.query || '',
        explanation: parsed.explanation || parsed.description || 'Generated SQL query',
        confidence: Math.min(Math.max(parsed.confidence || 50, 0), 100),
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
      };

      // Basic SQL validation
      if (queryResponse.generatedSQL) {
        queryResponse.generatedSQL = this.validateAndCleanSQL(queryResponse.generatedSQL);
      }

      return queryResponse;
    } catch (error) {
      // Enhanced fallback parsing
      const cleanedResponse = response.trim();
      
      // Try to extract SQL from common patterns
      const sqlPatterns = [
        /SELECT[\s\S]*?(?:;|$)/i,
        /INSERT[\s\S]*?(?:;|$)/i,
        /UPDATE[\s\S]*?(?:;|$)/i,
        /DELETE[\s\S]*?(?:;|$)/i,
        /WITH[\s\S]*?(?:;|$)/i,
      ];

      let extractedSQL = cleanedResponse;
      for (const pattern of sqlPatterns) {
        const match = cleanedResponse.match(pattern);
        if (match) {
          extractedSQL = match[0].replace(/;$/, '').trim();
          break;
        }
      }

      return {
        generatedSQL: this.validateAndCleanSQL(extractedSQL),
        explanation: 'Generated SQL query (parsed from response)',
        confidence: 30,
        suggestions: [],
      };
    }
  }

  private validateAndCleanSQL(sql: string): string {
    if (!sql || typeof sql !== 'string') {
      return '';
    }

    // Check if the response looks like SQL at all
    const sqlKeywords = /\b(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|WITH|SHOW|DESCRIBE|EXPLAIN)\b/i;
    if (!sqlKeywords.test(sql)) {
      // If it doesn't look like SQL, return it as-is (might be analysis or explanation)
      return sql.trim();
    }

    try {
      // Use the imported SQLValidator for comprehensive validation
      const validationResult = SQLValidator.validateSQL(sql);
      
      // If there are critical security issues, throw a security error
      const criticalIssues = validationResult.securityIssues.filter(
        issue => issue.severity === 'critical' || issue.severity === 'high'
      );
      
      if (criticalIssues.length > 0) {
        throw new OllamaSecurityError(
          `Generated SQL contains potentially dangerous operations: ${criticalIssues[0].description}`,
          criticalIssues
        );
      }
      
      // If there are syntax errors, log them but don't throw (might be analysis)
      if (validationResult.errors.length > 0) {
        console.warn('SQL validation warnings:', validationResult.errors);
        // For non-SQL responses, return the original text
        if (!sqlKeywords.test(sql)) {
          return sql.trim();
        }
        // For SQL-like responses with errors, throw validation error
        throw new OllamaValidationError(
          `Generated SQL contains syntax errors: ${validationResult.errors.join(', ')}`,
          validationResult.errors
        );
      }
      
      // Return the sanitized SQL
      return validationResult.sanitizedSQL;
    } catch (error) {
      // If validation fails completely, check if it's actually SQL
      if (sqlKeywords.test(sql)) {
        // If it looks like SQL but validation failed, re-throw the error
        throw error;
      } else {
        // If it doesn't look like SQL, return it as-is (probably analysis text)
        return sql.trim();
      }
    }
  }
}