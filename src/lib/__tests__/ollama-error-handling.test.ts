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

describe('Ollama Error Handling', () => {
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
  });
  
  describe('OllamaConnectionError', () => {
    it('should create a connection error with default suggestions', () => {
      const error = new OllamaConnectionError('Failed to connect to Ollama');
      
      expect(error.name).toBe('OllamaConnectionError');
      expect(error.message).toBe('Failed to connect to Ollama');
      expect(error.errorCode).toBe('OLLAMA_CONNECTION_ERROR');
    });
  });
  
  describe('OllamaModelError', () => {
    it('should create a model error with default suggestions', () => {
      const error = new OllamaModelError('Model loading failed');
      
      expect(error.name).toBe('OllamaModelError');
      expect(error.message).toBe('Model loading failed');
      expect(error.errorCode).toBe('OLLAMA_MODEL_ERROR');
    });
  });
  
  describe('OllamaGenerationError', () => {
    it('should create a generation error with default suggestions', () => {
      const error = new OllamaGenerationError('Failed to generate SQL');
      
      expect(error.name).toBe('OllamaGenerationError');
      expect(error.message).toBe('Failed to generate SQL');
      expect(error.errorCode).toBe('OLLAMA_GENERATION_ERROR');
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
  });
});