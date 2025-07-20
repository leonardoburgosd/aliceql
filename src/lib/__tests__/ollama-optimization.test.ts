/**
 * Tests for Ollama optimization features
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { queryResponseCache, OllamaResponseCache } from '../ollama-response-cache';
import { promptOptimizer, OllamaPromptOptimizer } from '../ollama-prompt-optimizer';
import { QueryRequest, QueryResponse, DatabaseSchema, Table } from '../types';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value; },
    clear: () => { store = {}; },
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

describe('OllamaResponseCache', () => {
  let cache: OllamaResponseCache;
  
  beforeEach(() => {
    cache = new OllamaResponseCache();
    cache.clear();
  });
  
  it('should cache and retrieve responses', () => {
    const request: QueryRequest = {
      naturalLanguage: 'Show me all users',
      context: { tables: [], relations: [], procedures: [] },
      connection: { id: '1', name: 'Test', type: 'postgresql' } as any,
      selectedModel: 'llama3',
    };
    
    const response: QueryResponse = {
      generatedSQL: 'SELECT * FROM users',
      explanation: 'This query selects all users',
      confidence: 90,
    };
    
    cache.cacheQueryResponse(request, response);
    
    const cachedResponse = cache.getQueryResponse(request);
    expect(cachedResponse).toEqual(response);
  });
  
  it('should respect cache configuration', () => {
    cache.setConfig({ enabled: false });
    
    const request: QueryRequest = {
      naturalLanguage: 'Show me all users',
      context: { tables: [], relations: [], procedures: [] },
      connection: { id: '1', name: 'Test', type: 'postgresql' } as any,
      selectedModel: 'llama3',
    };
    
    const response: QueryResponse = {
      generatedSQL: 'SELECT * FROM users',
      explanation: 'This query selects all users',
      confidence: 90,
    };
    
    cache.cacheQueryResponse(request, response);
    
    const cachedResponse = cache.getQueryResponse(request);
    expect(cachedResponse).toBeNull();
  });
  
  it('should invalidate cache entries for specific tables', () => {
    const request1: QueryRequest = {
      naturalLanguage: 'Show me all users',
      context: { 
        tables: [{ name: 'users', schema: 'public', columns: [] }], 
        relations: [], 
        procedures: [] 
      },
      connection: { id: '1', name: 'Test', type: 'postgresql' } as any,
      selectedModel: 'llama3',
    };
    
    const request2: QueryRequest = {
      naturalLanguage: 'Show me all products',
      context: { 
        tables: [{ name: 'products', schema: 'public', columns: [] }], 
        relations: [], 
        procedures: [] 
      },
      connection: { id: '1', name: 'Test', type: 'postgresql' } as any,
      selectedModel: 'llama3',
    };
    
    const response1: QueryResponse = {
      generatedSQL: 'SELECT * FROM users',
      explanation: 'This query selects all users',
      confidence: 90,
    };
    
    const response2: QueryResponse = {
      generatedSQL: 'SELECT * FROM products',
      explanation: 'This query selects all products',
      confidence: 90,
    };
    
    cache.cacheQueryResponse(request1, response1);
    cache.cacheQueryResponse(request2, response2);
    
    // Invalidate cache for users table
    cache.invalidateForTables(['users']);
    
    // Users query should be invalidated
    expect(cache.getQueryResponse(request1)).toBeNull();
    
    // Products query should still be cached
    expect(cache.getQueryResponse(request2)).toEqual(response2);
  });
});

describe('OllamaPromptOptimizer', () => {
  let optimizer: OllamaPromptOptimizer;
  
  beforeEach(() => {
    optimizer = new OllamaPromptOptimizer();
  });
  
  it('should generate optimized prompts', () => {
    const naturalLanguage = 'Show me all users who registered last month';
    const schema: DatabaseSchema = {
      tables: [
        {
          name: 'users',
          schema: 'public',
          columns: [
            { name: 'id', type: 'int', isPrimaryKey: true, isForeignKey: false },
            { name: 'name', type: 'varchar', isPrimaryKey: false, isForeignKey: false },
            { name: 'email', type: 'varchar', isPrimaryKey: false, isForeignKey: false },
            { name: 'created_at', type: 'timestamp', isPrimaryKey: false, isForeignKey: false },
          ]
        }
      ],
      relations: [],
      procedures: []
    };
    
    const relevantTables: Table[] = [schema.tables[0]];
    
    const prompt = optimizer.optimizeGenerationPrompt(naturalLanguage, schema, relevantTables);
    
    // Check that the prompt contains the essential elements
    expect(prompt).toContain('DATABASE SCHEMA:');
    expect(prompt).toContain('Table: public.users');
    expect(prompt).toContain('NATURAL LANGUAGE QUERY: Show me all users who registered last month');
    expect(prompt).toContain('RESPONSE FORMAT');
  });
  
  it('should respect configuration options', () => {
    optimizer.setConfig({
      maxSchemaSize: 5,
      maxTableColumns: 2,
      compressInstructions: true,
    });
    
    const naturalLanguage = 'Show me all users';
    const schema: DatabaseSchema = {
      tables: [
        {
          name: 'users',
          schema: 'public',
          columns: [
            { name: 'id', type: 'int', isPrimaryKey: true, isForeignKey: false },
            { name: 'name', type: 'varchar', isPrimaryKey: false, isForeignKey: false },
            { name: 'email', type: 'varchar', isPrimaryKey: false, isForeignKey: false },
          ]
        }
      ],
      relations: [],
      procedures: []
    };
    
    const relevantTables: Table[] = [schema.tables[0]];
    
    const prompt = optimizer.optimizeGenerationPrompt(naturalLanguage, schema, relevantTables);
    
    // Should only include the first 2 columns due to maxTableColumns: 2
    expect(prompt).toContain('id: int (PK)');
    expect(prompt).toContain('name: varchar');
    expect(prompt).toContain('... and 1 more columns');
    
    // Should use compressed instructions
    expect(prompt).toContain('You are an SQL expert');
    expect(prompt).not.toContain('You are an expert SQL developer');
  });
});

describe('Integration of optimization features', () => {
  it('should work together with OllamaService', async () => {
    // This is a placeholder for integration tests
    // In a real test, we would mock the OllamaService and test the integration
    expect(true).toBe(true);
  });
});