import {
  OllamaError,
  OllamaConnectionError,
  OllamaModelError,
  OllamaGenerationError,
  OllamaSchemaError,
  OllamaValidationError,
  OllamaSecurityError,
  OllamaErrorHandler,
  RetryUtil
} from '../ollama-error-handling';

// Mock jest functions
jest.mock('../ollama-service', () => ({}));

describe('Ollama Error Handling System', () => {
  describe('Base OllamaError', () => {
    it('should create a base error with correct properties', () => {
      const cause = new Error('Original error');
      const error = new OllamaError(
        'Test error message',
        cause,
        'TEST_ERROR',
        'User-friendly message',
        ['Suggestion 1', 'Suggestion 2']
      );
      
      expect(error.name).toBe('OllamaError');
      expect(error.message).toBe('Test error message');
      expect(error.cause).toBe(cause);
      expect(error.errorCode).toBe('TEST_ERROR');
      expect(error.userMessage).toBe('User-friendly message');
      expect(error.suggestions).toEqual(['Suggestion 1', 'Suggestion 2']);
    });
    
    it('should provide user-friendly message and suggestions', () => {
      const error = new OllamaError(
        'Technical error message',
        undefined,
        'TEST_ERROR',
        'User-friendly message',
        ['Suggestion 1', 'Suggestion 2']
      );
      
      expect(error.getUserFriendlyMessage()).toBe('User-friendly message');
      expect(error.getSuggestions()).toEqual(['Suggestion 1', 'Suggestion 2']);
    });
    
    it('should fall back to technical message when user message is not provided', () => {
      const error = new OllamaError('Technical error message');
      expect(error.getUserFriendlyMessage()).toBe('Technical error message');
      expect(error.getSuggestions()).toEqual([]);
    });
  });
  
  describe('OllamaConnectionError', () => {
    it('should create a connection error with default suggestions', () => {
      const error = new OllamaConnectionError('Failed to connect to Ollama');
      
      expect(error.name).toBe('OllamaConnectionError');
      expect(error.message).toBe('Failed to connect to Ollama');
      expect(error.errorCode).toBe('OLLAMA_CONNECTION_ERROR');
      expect(error.userMessage).toBe('No se pudo conectar con Ollama. Por favor, verifica que Ollama esté instalado y ejecutándose.');
      expect(error.suggestions?.length).toBeGreaterThan(0);
    });
    
    it('should create specific connection error for ECONNREFUSED', () => {
      const cause = new Error('ECONNREFUSED');
      const error = OllamaConnectionError.fromCause(cause);
      
      expect(error.message).toContain('Connection refused');
      expect(error.cause).toBe(cause);
      expect(error.suggestions?.some(s => s.includes('no está ejecutándose'))).toBe(true);
    });
    
    it('should create specific connection error for timeout', () => {
      const cause = new Error('Request timed out');
      const error = OllamaConnectionError.fromCause(cause);
      
      expect(error.message).toContain('Connection timed out');
      expect(error.suggestions?.some(s => s.includes('tiempo de espera'))).toBe(true);
    });
  });
  
  describe('OllamaModelError', () => {
    it('should create a model error with default suggestions', () => {
      const error = new OllamaModelError('Model loading failed');
      
      expect(error.name).toBe('OllamaModelError');
      expect(error.message).toBe('Model loading failed');
      expect(error.errorCode).toBe('OLLAMA_MODEL_ERROR');
      expect(error.userMessage).toBe('Hubo un problema con el modelo de Ollama seleccionado.');
      expect(error.suggestions?.length).toBeGreaterThan(0);
    });
    
    it('should create specific model error for not found', () => {
      const cause = new Error('Model not found');
      const error = OllamaModelError.fromCause(cause, 'llama3');
      
      expect(error.message).toContain('Model llama3 not found');
      expect(error.suggestions?.some(s => s.includes('no está instalado'))).toBe(true);
    });
  });
  
  describe('OllamaGenerationError', () => {
    it('should create a generation error with default suggestions', () => {
      const error = new OllamaGenerationError('Failed to generate SQL');
      
      expect(error.name).toBe('OllamaGenerationError');
      expect(error.message).toBe('Failed to generate SQL');
      expect(error.errorCode).toBe('OLLAMA_GENERATION_ERROR');
      expect(error.userMessage).toBe('No se pudo generar la consulta SQL. Hubo un problema durante la generación.');
      expect(error.suggestions?.length).toBeGreaterThan(0);
    });
  });
  
  describe('OllamaValidationError', () => {
    it('should create a validation error with validation errors', () => {
      const validationErrors = ['Syntax error near FROM', 'Missing WHERE clause'];
      const error = new OllamaValidationError('SQL validation failed', validationErrors);
      
      expect(error.name).toBe('OllamaValidationError');
      expect(error.message).toBe('SQL validation failed');
      expect(error.errorCode).toBe('OLLAMA_VALIDATION_ERROR');
      expect(error.validationErrors).toEqual(validationErrors);
      expect(error.suggestions?.some(s => s.includes('Errores específicos'))).toBe(true);
    });
  });
  
  describe('OllamaErrorHandler', () => {
    it('should return OllamaError if already an OllamaError', () => {
      const originalError = new OllamaConnectionError('Original error');
      const handledError = OllamaErrorHandler.handleError(originalError);
      
      expect(handledError).toBe(originalError);
    });
    
    it('should convert generic error to OllamaConnectionError with connect context', () => {
      const error = new Error('Connection failed');
      const handledError = OllamaErrorHandler.handleError(error, { operation: 'connect' });
      
      expect(handledError instanceof OllamaConnectionError).toBe(true);
    });
    
    it('should create appropriate recovery strategy for different errors', () => {
      const connectionError = new OllamaConnectionError('Connection failed');
      const connectionStrategy = OllamaErrorHandler.createRecoveryStrategy(connectionError);
      expect(connectionStrategy.shouldRetry).toBe(true);
      expect(connectionStrategy.fallbackAction).toBe('reconnect');
      
      const modelError = new OllamaModelError('Model failed');
      const modelStrategy = OllamaErrorHandler.createRecoveryStrategy(modelError);
      expect(modelStrategy.shouldRetry).toBe(true);
      expect(modelStrategy.fallbackAction).toBe('alternative_model');
    });
  });
  
  describe('RetryUtil', () => {
    it('should retry failed operations', async () => {
      const mockFn = jest.fn()
        .mockRejectedValueOnce(new Error('Attempt 1 failed'))
        .mockRejectedValueOnce(new Error('Attempt 2 failed'))
        .mockResolvedValueOnce('Success');
      
      const onRetry = jest.fn();
      
      const result = await RetryUtil.withRetry(mockFn, {
        maxRetries: 2,
        retryDelay: 10,
        onRetry
      });
      
      expect(result).toBe('Success');
      expect(mockFn).toHaveBeenCalledTimes(3);
      expect(onRetry).toHaveBeenCalledTimes(2);
    });
    
    it('should throw after max retries', async () => {
      const mockFn = jest.fn()
        .mockRejectedValue(new Error('Always fails'));
      
      await expect(RetryUtil.withRetry(mockFn, {
        maxRetries: 2,
        retryDelay: 10
      })).rejects.toThrow('Always fails');
      
      expect(mockFn).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });
  });
});