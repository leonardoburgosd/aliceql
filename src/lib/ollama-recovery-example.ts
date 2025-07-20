/**
 * Example usage of Ollama recovery strategies
 * This file demonstrates how to use the recovery strategies in a real application
 */

import { createOllamaServiceWithRecovery } from './ollama-service-with-recovery';
import { OllamaError, OllamaConnectionError, OllamaModelError, OllamaGenerationError } from './ollama-error-handling';
import { QueryRequest } from './types';

/**
 * Example function demonstrating how to use the OllamaService with recovery
 */
export async function generateSqlWithRecovery(
  naturalLanguage: string,
  databaseSchema: any,
  connection: any
): Promise<string> {
  // Create OllamaService with recovery
  const ollamaService = createOllamaServiceWithRecovery({
    fallbackModels: ['llama3', 'mistral', 'gemma'],
    maxRetries: 3,
    retryDelay: 1000,
    useCache: true,
  });
  
  try {
    // Connect to Ollama with automatic recovery
    await ollamaService.checkConnection();
    
    // Get available models with automatic recovery
    const models = await ollamaService.getAvailableModels();
    
    // Select the first available model with automatic recovery
    if (models.length > 0) {
      await ollamaService.selectModel(models[0].name);
    } else {
      throw new OllamaModelError('No models available');
    }
    
    // Create query request
    const request: QueryRequest = {
      naturalLanguage,
      context: databaseSchema,
      connection,
      selectedModel: ollamaService.getSelectedModel() || '',
    };
    
    // Generate SQL with automatic recovery
    const response = await ollamaService.generateQuery(request);
    
    return response.generatedSQL;
  } catch (error) {
    // Even with recovery strategies, some errors might still occur
    // Handle them gracefully here
    if (error instanceof OllamaError) {
      console.error(`Error type: ${error.name}`);
      console.error(`Error message: ${error.message}`);
      console.error(`User-friendly message: ${error.getUserFriendlyMessage()}`);
      console.error(`Suggestions: ${error.getSuggestions().join(', ')}`);
      
      // Return a fallback response
      return `-- Error generating SQL: ${error.getUserFriendlyMessage()}\n-- Please try again with a different query`;
    }
    
    // For unknown errors, rethrow
    throw error;
  }
}

/**
 * Example function demonstrating how to use streaming with recovery
 */
export async function streamSqlWithRecovery(
  naturalLanguage: string,
  databaseSchema: any,
  connection: any,
  onChunk: (chunk: string) => void
): Promise<void> {
  // Create OllamaService with recovery
  const ollamaService = createOllamaServiceWithRecovery({
    fallbackModels: ['llama3', 'mistral', 'gemma'],
    maxRetries: 2,
    retryDelay: 500,
  });
  
  try {
    // Connect and select model
    await ollamaService.checkConnection();
    const models = await ollamaService.getAvailableModels();
    
    if (models.length > 0) {
      await ollamaService.selectModel(models[0].name);
    } else {
      throw new OllamaModelError('No models available');
    }
    
    // Create query request
    const request: QueryRequest = {
      naturalLanguage,
      context: databaseSchema,
      connection,
      selectedModel: ollamaService.getSelectedModel() || '',
    };
    
    // Stream SQL with automatic recovery
    const stream = ollamaService.streamQuery(request);
    
    for await (const chunk of stream) {
      onChunk(chunk);
    }
  } catch (error) {
    // Handle errors gracefully
    if (error instanceof OllamaError) {
      onChunk(`\n-- Error: ${error.getUserFriendlyMessage()}`);
    } else {
      onChunk(`\n-- Unknown error occurred`);
      throw error;
    }
  }
}