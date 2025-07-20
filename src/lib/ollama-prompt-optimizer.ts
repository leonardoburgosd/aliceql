/**
 * Ollama Prompt Optimizer
 * Optimizes prompts to reduce token usage while maintaining quality
 */

import { DatabaseSchema, Table, QueryHistory } from './types';

/**
 * Configuration for prompt optimization
 */
export interface PromptOptimizerConfig {
  maxSchemaSize: number;
  maxTableColumns: number;
  maxRelations: number;
  maxHistoryItems: number;
  includeTableSamples: boolean;
  compressInstructions: boolean;
}

/**
 * Optimizes prompts for Ollama to reduce token usage
 */
export class OllamaPromptOptimizer {
  private config: PromptOptimizerConfig;
  
  constructor(config?: Partial<PromptOptimizerConfig>) {
    this.config = {
      maxSchemaSize: 10, // Maximum number of tables to include in schema
      maxTableColumns: 15, // Maximum number of columns per table
      maxRelations: 20, // Maximum number of relations to include
      maxHistoryItems: 3, // Maximum number of history items to include
      includeTableSamples: false, // Whether to include sample data
      compressInstructions: true, // Whether to use compressed instructions
      ...config
    };
  }
  
  /**
   * Sets the optimizer configuration
   */
  setConfig(config: Partial<PromptOptimizerConfig>): void {
    this.config = { ...this.config, ...config };
  }
  
  /**
   * Optimizes a prompt for SQL generation
   */
  optimizeGenerationPrompt(
    naturalLanguage: string,
    schema: DatabaseSchema,
    relevantTables: Table[],
    queryHistory?: QueryHistory[]
  ): string {
    // Start with optimized instructions
    let prompt = this.getOptimizedInstructions();
    
    // Add optimized schema context
    prompt += this.getOptimizedSchemaContext(schema, relevantTables);
    
    // Add relevant tables section if available
    if (relevantTables.length > 0) {
      prompt += `\nRELEVANT TABLES FOR THIS QUERY:
${relevantTables.slice(0, this.config.maxSchemaSize).map(table => `- ${table.schema}.${table.name}`).join('\n')}

`;
    }
    
    // Add query history context if available
    if (queryHistory && queryHistory.length > 0) {
      const historyContext = this.getOptimizedHistoryContext(naturalLanguage, queryHistory);
      if (historyContext) {
        prompt += historyContext + '\n\n';
      }
    }
    
    // Add the natural language query and response format
    prompt += `NATURAL LANGUAGE QUERY: ${naturalLanguage}

RESPONSE FORMAT (must be valid JSON):
{
  "sql": "SELECT ... FROM ... WHERE ...",
  "explanation": "Brief explanation of what this query does and why",
  "confidence": 85
}

Generate the SQL query now:`;

    return prompt;
  }
  
  /**
   * Gets optimized instructions for the prompt
   */
  private getOptimizedInstructions(): string {
    if (this.config.compressInstructions) {
      // Compressed instructions to save tokens
      return `You are an SQL expert. Convert natural language to valid SQL.
RULES:
- Generate ONLY valid SQL
- Use proper syntax
- Include JOINs when needed
- Use meaningful aliases
- Return valid JSON

`;
    } else {
      // Full instructions
      return `You are an expert SQL developer. Your task is to convert natural language queries into precise SQL statements.

IMPORTANT INSTRUCTIONS:
- Generate ONLY valid SQL that can be executed directly
- Use proper SQL syntax for the database type
- Include appropriate JOINs when querying multiple tables
- Use meaningful aliases for readability
- Consider performance implications
- Return your response as valid JSON

`;
    }
  }
  
  /**
   * Gets optimized schema context for the prompt
   */
  private getOptimizedSchemaContext(schema: DatabaseSchema, relevantTables: Table[]): string {
    let schemaText = 'DATABASE SCHEMA:\n';
    
    // Prioritize relevant tables
    const relevantTableNames = new Set(relevantTables.map(table => table.name));
    const prioritizedTables = [
      ...relevantTables,
      ...schema.tables.filter(table => !relevantTableNames.has(table.name))
    ];
    
    // Limit the number of tables
    const tablesToInclude = prioritizedTables.slice(0, this.config.maxSchemaSize);
    
    tablesToInclude.forEach(table => {
      schemaText += `Table: ${table.schema}.${table.name}\n`;
      
      // Limit the number of columns
      const columnsToInclude = table.columns.slice(0, this.config.maxTableColumns);
      
      columnsToInclude.forEach(column => {
        const keyInfo = column.isPrimaryKey ? ' (PK)' : column.isForeignKey ? ' (FK)' : '';
        schemaText += `  - ${column.name}: ${column.type}${keyInfo}\n`;
      });
      
      // Indicate if columns were truncated
      if (table.columns.length > this.config.maxTableColumns) {
        schemaText += `  - ... and ${table.columns.length - this.config.maxTableColumns} more columns\n`;
      }
      
      schemaText += '\n';
    });
    
    // Indicate if tables were truncated
    if (schema.tables.length > this.config.maxSchemaSize) {
      schemaText += `... and ${schema.tables.length - this.config.maxSchemaSize} more tables\n\n`;
    }
    
    // Add relations, but limit them
    if (schema.relations.length > 0) {
      schemaText += 'Relations:\n';
      
      // Prioritize relations between relevant tables
      const relevantRelations = schema.relations.filter(relation => 
        relevantTableNames.has(relation.fromTable) || relevantTableNames.has(relation.toTable)
      );
      
      const otherRelations = schema.relations.filter(relation => 
        !relevantTableNames.has(relation.fromTable) && !relevantTableNames.has(relation.toTable)
      );
      
      const relationsToInclude = [
        ...relevantRelations,
        ...otherRelations
      ].slice(0, this.config.maxRelations);
      
      relationsToInclude.forEach(relation => {
        schemaText += `  - ${relation.fromTable}.${relation.fromColumn} -> ${relation.toTable}.${relation.toColumn}\n`;
      });
      
      // Indicate if relations were truncated
      if (schema.relations.length > this.config.maxRelations) {
        schemaText += `  - ... and ${schema.relations.length - this.config.maxRelations} more relations\n`;
      }
    }
    
    return schemaText;
  }
  
  /**
   * Gets optimized history context for the prompt
   */
  private getOptimizedHistoryContext(naturalLanguage: string, history: QueryHistory[]): string {
    // Find similar queries in history
    const similarQueries = this.findSimilarQueries(naturalLanguage, history, this.config.maxHistoryItems);
    
    if (similarQueries.length === 0) {
      return '';
    }
    
    // Build context from similar queries
    let context = 'QUERY HISTORY CONTEXT:\n';
    
    similarQueries.forEach((query, index) => {
      context += `Example ${index + 1}:\n`;
      context += `- Query: "${query.naturalLanguage}"\n`;
      
      // If query was modified, include both versions
      if (query.wasModified) {
        context += `- Generated: ${this.truncateSQL(query.generatedSQL)}\n`;
        context += `- Modified: ${this.truncateSQL(query.finalSQL)}\n`;
      } else {
        context += `- SQL: ${this.truncateSQL(query.generatedSQL)}\n`;
      }
    });
    
    return context;
  }
  
  /**
   * Finds similar queries in history
   */
  private findSimilarQueries(
    naturalLanguage: string, 
    history: QueryHistory[], 
    limit: number = 3
  ): QueryHistory[] {
    // Extract keywords from the current query
    const keywords = this.extractKeywords(naturalLanguage);
    
    if (keywords.length === 0) {
      return [];
    }
    
    // Calculate similarity scores
    const scoredQueries = history.map(query => {
      const queryKeywords = this.extractKeywords(query.naturalLanguage);
      const similarity = this.calculateSimilarity(keywords, queryKeywords);
      return { query, similarity };
    });
    
    // Sort by similarity and return top matches
    return scoredQueries
      .sort((a, b) => b.similarity - a.similarity)
      .filter(item => item.similarity > 0.2) // Minimum similarity threshold
      .slice(0, limit)
      .map(item => item.query);
  }
  
  /**
   * Extracts keywords from text
   */
  private extractKeywords(text: string): string[] {
    // Simple keyword extraction - remove common words and punctuation
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !this.isStopWord(word))
      .filter(Boolean);
  }
  
  /**
   * Checks if a word is a stop word
   */
  private isStopWord(word: string): boolean {
    const stopWords = new Set([
      'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'have', 'has',
      'all', 'any', 'can', 'who', 'what', 'when', 'where', 'why', 'how', 'which',
      'show', 'get', 'find', 'list', 'give', 'tell', 'would', 'could', 'should',
      'want', 'need', 'like', 'will', 'may', 'many', 'much', 'some', 'such'
    ]);
    
    return stopWords.has(word);
  }
  
  /**
   * Calculates similarity between two sets of keywords
   */
  private calculateSimilarity(keywords1: string[], keywords2: string[]): number {
    if (keywords1.length === 0 || keywords2.length === 0) return 0;
    
    // Create sets for intersection operations
    const set1 = new Set(keywords1);
    const set2 = new Set(keywords2);
    
    // Calculate intersection
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    
    // Jaccard coefficient: intersection size / union size
    const union = new Set([...set1, ...set2]);
    
    return intersection.size / union.size;
  }
  
  /**
   * Truncates SQL to a reasonable length for inclusion in prompts
   */
  private truncateSQL(sql: string): string {
    if (sql.length <= 100) return sql;
    return sql.substring(0, 97) + '...';
  }
}

// Create a singleton instance
export const promptOptimizer = new OllamaPromptOptimizer();