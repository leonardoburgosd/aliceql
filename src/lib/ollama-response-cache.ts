/**
 * Ollama Response Cache
 * Provides caching functionality for Ollama responses to improve performance
 */

import { QueryRequest, QueryResponse } from './types';

/**
 * Cache entry with expiration
 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  hash: string;
}

/**
 * Cache configuration
 */
export interface OllamaCacheConfig {
  enabled: boolean;
  ttl: number; // Time to live in milliseconds
  maxEntries: number;
  hashFunction: (key: any) => string;
}

/**
 * Cache for Ollama responses
 */
export class OllamaResponseCache {
  private cache: Map<string, CacheEntry<any>> = new Map();
  private config: OllamaCacheConfig;
  
  constructor(config?: Partial<OllamaCacheConfig>) {
    this.config = {
      enabled: true,
      ttl: 30 * 60 * 1000, // 30 minutes default
      maxEntries: 100,
      hashFunction: this.defaultHashFunction.bind(this),
      ...config
    };
  }
  
  /**
   * Sets the cache configuration
   */
  setConfig(config: Partial<OllamaCacheConfig>): void {
    this.config = { ...this.config, ...config };
    
    // If cache is disabled, clear it
    if (!this.config.enabled) {
      this.clear();
    }
  }
  
  /**
   * Gets a value from the cache
   */
  get<T>(key: any): T | null {
    if (!this.config.enabled) return null;
    
    const hash = this.config.hashFunction(key);
    const entry = this.cache.get(hash);
    
    if (!entry) return null;
    
    // Check if entry is expired
    if (Date.now() - entry.timestamp > this.config.ttl) {
      this.cache.delete(hash);
      return null;
    }
    
    return entry.data as T;
  }
  
  /**
   * Sets a value in the cache
   */
  set<T>(key: any, value: T): void {
    if (!this.config.enabled) return;
    
    const hash = this.config.hashFunction(key);
    
    // Ensure we don't exceed max entries
    if (this.cache.size >= this.config.maxEntries) {
      this.evictOldest();
    }
    
    this.cache.set(hash, {
      data: value,
      timestamp: Date.now(),
      hash
    });
  }
  
  /**
   * Clears the cache
   */
  clear(): void {
    this.cache.clear();
  }
  
  /**
   * Gets the number of entries in the cache
   */
  size(): number {
    return this.cache.size;
  }
  
  /**
   * Evicts the oldest entry from the cache
   */
  private evictOldest(): void {
    let oldestKey: string | null = null;
    let oldestTimestamp = Infinity;
    
    for (const [key, entry] of this.cache.entries()) {
      if (entry.timestamp < oldestTimestamp) {
        oldestTimestamp = entry.timestamp;
        oldestKey = key;
      }
    }
    
    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }
  
  /**
   * Default hash function for cache keys
   */
  private defaultHashFunction(key: any): string {
    // For query requests, create a hash based on the natural language query and schema
    if (this.isQueryRequest(key)) {
      const request = key as QueryRequest;
      
      // Create a simplified schema representation for hashing
      const schemaHash = this.hashSchema(request.context);
      
      // Combine natural language query and schema hash
      return `${request.naturalLanguage.trim().toLowerCase()}_${schemaHash}_${request.selectedModel}`;
    }
    
    // For other types, use JSON.stringify
    try {
      return JSON.stringify(key);
    } catch (error) {
      // Fallback for non-serializable objects
      return String(key);
    }
  }
  
  /**
   * Checks if an object is a QueryRequest
   */
  private isQueryRequest(obj: any): boolean {
    return obj && 
           typeof obj === 'object' && 
           'naturalLanguage' in obj && 
           'context' in obj;
  }
  
  /**
   * Creates a hash for a database schema
   */
  private hashSchema(schema: any): string {
    if (!schema || !schema.tables) return 'no_schema';
    
    // Create a simplified representation of the schema for hashing
    const tableNames = schema.tables.map((table: any) => table.name).sort().join(',');
    const tableCount = schema.tables.length;
    const relationCount = schema.relations?.length || 0;
    
    return `tables:${tableCount}_relations:${relationCount}_${tableNames}`;
  }
}

/**
 * Specialized cache for query responses
 */
export class QueryResponseCache extends OllamaResponseCache {
  /**
   * Gets a cached query response
   */
  getQueryResponse(request: QueryRequest): QueryResponse | null {
    return this.get<QueryResponse>(request);
  }
  
  /**
   * Caches a query response
   */
  cacheQueryResponse(request: QueryRequest, response: QueryResponse): void {
    this.set(request, response);
  }
  
  /**
   * Invalidates cache entries related to specific tables
   */
  invalidateForTables(tableNames: string[]): void {
    if (!tableNames.length) return;
    
    const lowercaseTableNames = tableNames.map(name => name.toLowerCase());
    
    // Iterate through cache and remove entries that reference these tables
    for (const [hash, entry] of Array.from(this.cache.entries())) {
      if (lowercaseTableNames.some(tableName => hash.includes(tableName.toLowerCase()))) {
        this.cache.delete(hash);
      }
    }
  }
}

// Create a singleton instance
export const queryResponseCache = new QueryResponseCache();