import type { QueryHistory } from './types';
import { QueryHistoryAnalyzer } from './query-history-analyzer';

/**
 * Represents a learning insight derived from query history analysis
 */
export interface LearningInsight {
  type: string;
  description: string;
  confidence: number;
  suggestion: string;
  examples?: {
    before: string;
    after: string;
  }[];
}

/**
 * System for improving query generation based on user history and patterns
 */
export class QueryImprovementSystem {
  /**
   * Analyzes user modification patterns to generate learning insights
   * @param history Array of query history items
   * @returns Learning insights based on user modifications
   */
  static generateLearningInsights(history: QueryHistory[]): LearningInsight[] {
    if (!history || history.length < 3) {
      return [];
    }

    const insights: LearningInsight[] = [];
    const { patterns } = QueryHistoryAnalyzer.analyzeModifications(history);

    // Convert patterns to learning insights
    patterns.forEach(pattern => {
      const examples = this.findExamplesForPattern(pattern.type, history);
      
      const insight: LearningInsight = {
        type: pattern.type,
        description: pattern.description,
        confidence: this.calculateConfidenceForPattern(pattern.type, history),
        suggestion: this.generateSuggestionForPattern(pattern),
        examples: examples
      };
      
      insights.push(insight);
    });

    return insights;
  }

  /**
   * Enhances a prompt with context from query history
   * @param naturalLanguage The natural language query
   * @param history Query history
   * @returns Enhanced prompt with historical context
   */
  static enhancePromptWithHistory(naturalLanguage: string, history: QueryHistory[]): string {
    if (!history || history.length === 0) {
      return naturalLanguage;
    }

    // Get context from query history analyzer
    const historyContext = QueryHistoryAnalyzer.extractContextForPrompt(naturalLanguage, history);
    
    if (!historyContext) {
      return naturalLanguage;
    }

    // Combine the natural language query with historical context
    return `${naturalLanguage}\n\n---\nContexto histórico para mejorar la generación:\n${historyContext}`;
  }

  /**
   * Suggests improvements for a generated SQL query based on history
   * @param generatedSQL The generated SQL query
   * @param naturalLanguage The natural language query
   * @param history Query history
   * @returns Suggested improvements
   */
  static suggestQueryImprovements(
    generatedSQL: string, 
    naturalLanguage: string, 
    history: QueryHistory[]
  ): string[] {
    if (!history || history.length < 3) {
      return [];
    }

    const suggestions: string[] = [];
    const insights = this.generateLearningInsights(history);
    
    // Filter insights with high confidence
    const relevantInsights = insights.filter(insight => insight.confidence > 0.6);
    
    // Generate specific suggestions based on the current query and insights
    if (this.containsSelectStar(generatedSQL) && this.hasColumnSelectionPatterns(insights)) {
      suggestions.push(
        "Considera especificar las columnas que necesitas en lugar de usar 'SELECT *'"
      );
    }
    
    if (!this.hasOrderByClause(generatedSQL) && this.hasOrderingPatterns(insights)) {
      suggestions.push(
        "Considera agregar una cláusula ORDER BY para ordenar los resultados"
      );
    }
    
    if (!this.hasLimitClause(generatedSQL) && this.hasLimitPatterns(insights)) {
      suggestions.push(
        "Considera agregar una cláusula LIMIT para controlar el número de resultados"
      );
    }
    
    // Add general suggestions from insights
    relevantInsights.forEach(insight => {
      if (!suggestions.includes(insight.suggestion)) {
        suggestions.push(insight.suggestion);
      }
    });
    
    return suggestions;
  }

  /**
   * Applies learned improvements to a generated SQL query
   * @param generatedSQL The generated SQL query
   * @param naturalLanguage The natural language query
   * @param history Query history
   * @returns Improved SQL query
   */
  static improveGeneratedQuery(
    generatedSQL: string, 
    naturalLanguage: string, 
    history: QueryHistory[]
  ): string {
    if (!history || history.length < 5) {
      return generatedSQL; // Not enough history to make confident improvements
    }

    let improvedSQL = generatedSQL;
    const insights = this.generateLearningInsights(history);
    
    // Only apply high-confidence improvements
    const highConfidenceInsights = insights.filter(insight => insight.confidence > 0.8);
    
    if (highConfidenceInsights.length === 0) {
      return generatedSQL;
    }
    
    // Apply improvements based on patterns
    highConfidenceInsights.forEach(insight => {
      switch (insight.type) {
        case 'column_selection':
          improvedSQL = this.improveColumnSelection(improvedSQL, history);
          break;
        case 'order_by':
          improvedSQL = this.improveOrderBy(improvedSQL, naturalLanguage, history);
          break;
        case 'limit_pagination':
          improvedSQL = this.improveLimit(improvedSQL, history);
          break;
        case 'join_pattern':
          improvedSQL = this.improveJoins(improvedSQL, history);
          break;
        // Add more improvement types as needed
      }
    });
    
    return improvedSQL;
  }

  /**
   * Finds examples of before/after for a specific pattern type
   */
  private static findExamplesForPattern(
    patternType: string, 
    history: QueryHistory[]
  ): { before: string; after: string }[] {
    const modifiedQueries = history.filter(item => item.wasModified);
    const examples: { before: string; after: string }[] = [];
    
    // Find examples based on pattern type
    switch (patternType) {
      case 'column_selection':
        // Find examples where column selection was modified
        for (const query of modifiedQueries) {
          const originalColumns = this.extractColumns(query.generatedSQL);
          const modifiedColumns = this.extractColumns(query.finalSQL);
          
          if (JSON.stringify(originalColumns) !== JSON.stringify(modifiedColumns)) {
            examples.push({
              before: this.extractSelectClause(query.generatedSQL),
              after: this.extractSelectClause(query.finalSQL)
            });
            
            if (examples.length >= 2) break; // Limit to 2 examples
          }
        }
        break;
        
      case 'order_by':
        // Find examples where ORDER BY was added or modified
        for (const query of modifiedQueries) {
          const originalOrderBy = this.extractOrderByClause(query.generatedSQL);
          const modifiedOrderBy = this.extractOrderByClause(query.finalSQL);
          
          if (originalOrderBy !== modifiedOrderBy) {
            examples.push({
              before: originalOrderBy || '(Sin ordenamiento)',
              after: modifiedOrderBy
            });
            
            if (examples.length >= 2) break;
          }
        }
        break;
        
      case 'limit_pagination':
        // Find examples where LIMIT was added or modified
        for (const query of modifiedQueries) {
          const originalLimit = this.extractLimitClause(query.generatedSQL);
          const modifiedLimit = this.extractLimitClause(query.finalSQL);
          
          if (originalLimit !== modifiedLimit) {
            examples.push({
              before: originalLimit || '(Sin límite)',
              after: modifiedLimit
            });
            
            if (examples.length >= 2) break;
          }
        }
        break;
        
      case 'join_pattern':
        // Find examples where JOINs were modified
        for (const query of modifiedQueries) {
          if (query.generatedSQL.includes('JOIN') || query.finalSQL.includes('JOIN')) {
            const originalJoins = this.extractJoinClauses(query.generatedSQL);
            const modifiedJoins = this.extractJoinClauses(query.finalSQL);
            
            if (JSON.stringify(originalJoins) !== JSON.stringify(modifiedJoins)) {
              examples.push({
                before: originalJoins.join('\n') || '(Sin joins)',
                after: modifiedJoins.join('\n')
              });
              
              if (examples.length >= 2) break;
            }
          }
        }
        break;
        
      // Add more pattern types as needed
    }
    
    return examples;
  }

  /**
   * Calculates confidence score for a pattern based on history
   */
  private static calculateConfidenceForPattern(patternType: string, history: QueryHistory[]): number {
    const modifiedQueries = history.filter(item => item.wasModified);
    
    if (modifiedQueries.length < 3) {
      return 0.3; // Low confidence with few examples
    }
    
    let matchingModifications = 0;
    
    switch (patternType) {
      case 'column_selection':
        // Count queries where column selection was modified
        matchingModifications = modifiedQueries.filter(query => {
          const originalColumns = this.extractColumns(query.generatedSQL);
          const modifiedColumns = this.extractColumns(query.finalSQL);
          return JSON.stringify(originalColumns) !== JSON.stringify(modifiedColumns);
        }).length;
        break;
        
      case 'order_by':
        // Count queries where ORDER BY was added or modified
        matchingModifications = modifiedQueries.filter(query => {
          const originalOrderBy = this.extractOrderByClause(query.generatedSQL);
          const modifiedOrderBy = this.extractOrderByClause(query.finalSQL);
          return originalOrderBy !== modifiedOrderBy;
        }).length;
        break;
        
      case 'limit_pagination':
        // Count queries where LIMIT was added or modified
        matchingModifications = modifiedQueries.filter(query => {
          const originalLimit = this.extractLimitClause(query.generatedSQL);
          const modifiedLimit = this.extractLimitClause(query.finalSQL);
          return originalLimit !== modifiedLimit;
        }).length;
        break;
        
      case 'join_pattern':
        // Count queries where JOINs were modified
        matchingModifications = modifiedQueries.filter(query => {
          const originalJoins = this.extractJoinClauses(query.generatedSQL);
          const modifiedJoins = this.extractJoinClauses(query.finalSQL);
          return JSON.stringify(originalJoins) !== JSON.stringify(modifiedJoins);
        }).length;
        break;
        
      // Add more pattern types as needed
    }
    
    // Calculate confidence based on frequency of pattern
    const frequency = matchingModifications / modifiedQueries.length;
    
    // Scale confidence: 
    // - Below 30% frequency: 0.3-0.5 confidence
    // - 30-60% frequency: 0.5-0.8 confidence
    // - Above 60% frequency: 0.8-0.95 confidence
    if (frequency < 0.3) {
      return 0.3 + (frequency / 0.3) * 0.2;
    } else if (frequency < 0.6) {
      return 0.5 + ((frequency - 0.3) / 0.3) * 0.3;
    } else {
      return 0.8 + ((frequency - 0.6) / 0.4) * 0.15;
    }
  }

  /**
   * Generates a suggestion based on a pattern
   */
  private static generateSuggestionForPattern(pattern: any): string {
    switch (pattern.type) {
      case 'table_usage':
        return `Considera revisar el esquema de las tablas ${pattern.tables?.join(', ')} para mejorar las consultas.`;
        
      case 'join_pattern':
        return 'Considera especificar las relaciones entre tablas de manera más clara en tus consultas.';
        
      case 'where_clause':
        return 'Considera ser más específico en las condiciones de filtrado en tus consultas.';
        
      case 'column_selection':
        return 'Considera especificar las columnas que necesitas en lugar de usar SELECT *.';
        
      case 'order_by':
        return 'Considera especificar el orden de los resultados en tus consultas.';
        
      case 'limit_pagination':
        return 'Considera limitar el número de resultados en tus consultas para mejorar el rendimiento.';
        
      case 'function_usage':
        return `Considera especificar el formato o cálculo deseado al usar funciones como ${pattern.functions?.join(', ')}.`;
        
      default:
        return 'Considera revisar y ajustar tus consultas basado en patrones anteriores.';
    }
  }

  /**
   * Improves column selection based on history
   */
  private static improveColumnSelection(sql: string, history: QueryHistory[]): string {
    // If query uses SELECT *, try to replace with specific columns
    if (this.containsSelectStar(sql)) {
      const tables = this.extractTablesFromSQL(sql);
      
      if (tables.length === 0) {
        return sql;
      }
      
      // Find similar queries in history that use the same tables
      const relevantQueries = history.filter(item => 
        item.wasModified && 
        tables.some(table => item.finalSQL.toLowerCase().includes(table.toLowerCase()))
      );
      
      if (relevantQueries.length === 0) {
        return sql;
      }
      
      // Get commonly selected columns for these tables
      const commonColumns = this.findCommonColumns(relevantQueries, tables);
      
      if (commonColumns.length > 0) {
        // Replace SELECT * with specific columns
        return sql.replace(/SELECT\s+\*/i, `SELECT ${commonColumns.join(', ')}`);
      }
    }
    
    return sql;
  }

  /**
   * Improves ORDER BY clause based on history and natural language
   */
  private static improveOrderBy(sql: string, naturalLanguage: string, history: QueryHistory[]): string {
    // If query doesn't have ORDER BY, try to add it
    if (!this.hasOrderByClause(sql)) {
      const tables = this.extractTablesFromSQL(sql);
      
      if (tables.length === 0) {
        return sql;
      }
      
      // Find similar queries in history that use the same tables and have ORDER BY
      const relevantQueries = history.filter(item => 
        item.wasModified && 
        tables.some(table => item.finalSQL.toLowerCase().includes(table.toLowerCase())) &&
        this.hasOrderByClause(item.finalSQL)
      );
      
      if (relevantQueries.length === 0) {
        return sql;
      }
      
      // Get common ORDER BY clauses
      const commonOrderBy = this.findCommonOrderBy(relevantQueries);
      
      if (commonOrderBy) {
        // Add ORDER BY clause
        return `${sql} ORDER BY ${commonOrderBy}`;
      }
    }
    
    return sql;
  }

  /**
   * Improves LIMIT clause based on history
   */
  private static improveLimit(sql: string, history: QueryHistory[]): string {
    // If query doesn't have LIMIT, try to add it
    if (!this.hasLimitClause(sql)) {
      // Find common LIMIT values in history
      const limitValues = history
        .filter(item => item.wasModified && this.hasLimitClause(item.finalSQL))
        .map(item => {
          const limitClause = this.extractLimitClause(item.finalSQL);
          const match = limitClause.match(/LIMIT\s+(\d+)/i);
          return match ? parseInt(match[1], 10) : null;
        })
        .filter(Boolean) as number[];
      
      if (limitValues.length >= 3) {
        // Calculate the most common limit value
        const limitCounts: Record<number, number> = {};
        let mostCommonLimit = 0;
        let maxCount = 0;
        
        limitValues.forEach(limit => {
          limitCounts[limit] = (limitCounts[limit] || 0) + 1;
          if (limitCounts[limit] > maxCount) {
            maxCount = limitCounts[limit];
            mostCommonLimit = limit;
          }
        });
        
        if (mostCommonLimit > 0) {
          // Add LIMIT clause
          return `${sql} LIMIT ${mostCommonLimit}`;
        }
      }
    }
    
    return sql;
  }

  /**
   * Improves JOIN clauses based on history
   */
  private static improveJoins(sql: string, history: QueryHistory[]): string {
    // This is a more complex improvement that would require deeper analysis
    // For now, we'll implement a simplified version
    
    // If the query already has JOINs, don't modify it
    if (sql.toUpperCase().includes('JOIN')) {
      return sql;
    }
    
    const tables = this.extractTablesFromSQL(sql);
    
    if (tables.length !== 1) {
      return sql; // Only try to add joins if there's a single table
    }
    
    const mainTable = tables[0];
    
    // Find queries in history that started with this table and had joins added
    const relevantQueries = history.filter(item => 
      item.wasModified && 
      this.extractTablesFromSQL(item.generatedSQL).includes(mainTable) &&
      !item.generatedSQL.toUpperCase().includes('JOIN') &&
      item.finalSQL.toUpperCase().includes('JOIN')
    );
    
    if (relevantQueries.length === 0) {
      return sql;
    }
    
    // This is a simplified implementation - a real one would analyze the joins more carefully
    // For now, we'll just return the original SQL as this requires more complex analysis
    return sql;
  }

  /**
   * Checks if the query contains SELECT *
   */
  private static containsSelectStar(sql: string): boolean {
    return /SELECT\s+\*/i.test(sql);
  }

  /**
   * Checks if the query has an ORDER BY clause
   */
  private static hasOrderByClause(sql: string): boolean {
    return /ORDER\s+BY/i.test(sql);
  }

  /**
   * Checks if the query has a LIMIT clause
   */
  private static hasLimitClause(sql: string): boolean {
    return /LIMIT/i.test(sql);
  }

  /**
   * Checks if insights contain column selection patterns
   */
  private static hasColumnSelectionPatterns(insights: LearningInsight[]): boolean {
    return insights.some(insight => insight.type === 'column_selection');
  }

  /**
   * Checks if insights contain ordering patterns
   */
  private static hasOrderingPatterns(insights: LearningInsight[]): boolean {
    return insights.some(insight => insight.type === 'order_by');
  }

  /**
   * Checks if insights contain limit patterns
   */
  private static hasLimitPatterns(insights: LearningInsight[]): boolean {
    return insights.some(insight => insight.type === 'limit_pagination');
  }

  /**
   * Extracts tables from SQL query
   */
  private static extractTablesFromSQL(sql: string): string[] {
    const fromRegex = /FROM\s+([^\s,;()]+)/gi;
    const joinRegex = /JOIN\s+([^\s,;()]+)/gi;
    
    const tables: string[] = [];
    let match;
    
    while ((match = fromRegex.exec(sql)) !== null) {
      tables.push(match[1].replace(/[`"'\[\]]/g, '').toLowerCase());
    }
    
    while ((match = joinRegex.exec(sql)) !== null) {
      tables.push(match[1].replace(/[`"'\[\]]/g, '').toLowerCase());
    }
    
    return [...new Set(tables)]; // Remove duplicates
  }

  /**
   * Extracts columns from SQL query
   */
  private static extractColumns(sql: string): string[] {
    const selectRegex = /SELECT\s+(.+?)\s+FROM/i;
    const match = sql.match(selectRegex);
    
    if (!match || match[1].trim() === '*') return [];
    
    return match[1]
      .split(',')
      .map(col => col.trim())
      .filter(Boolean);
  }

  /**
   * Extracts SELECT clause from SQL query
   */
  private static extractSelectClause(sql: string): string {
    const selectRegex = /SELECT\s+(.+?)\s+FROM/i;
    const match = sql.match(selectRegex);
    
    return match ? `SELECT ${match[1]}` : '';
  }

  /**
   * Extracts ORDER BY clause from SQL query
   */
  private static extractOrderByClause(sql: string): string {
    const orderByRegex = /ORDER\s+BY\s+([^(LIMIT|;)]+)/i;
    const match = sql.match(orderByRegex);
    
    return match ? `ORDER BY ${match[1].trim()}` : '';
  }

  /**
   * Extracts LIMIT clause from SQL query
   */
  private static extractLimitClause(sql: string): string {
    const limitRegex = /LIMIT\s+(\d+)(?:\s*,\s*(\d+))?/i;
    const match = sql.match(limitRegex);
    
    return match ? match[0].trim() : '';
  }

  /**
   * Extracts JOIN clauses from SQL query
   */
  private static extractJoinClauses(sql: string): string[] {
    const joinRegex = /(\w+\s+JOIN\s+[^(ON|WHERE)]+\s+ON\s+[^(WHERE|GROUP|ORDER|LIMIT)]+)/gi;
    const joins: string[] = [];
    let match;
    
    while ((match = joinRegex.exec(sql)) !== null) {
      joins.push(match[1].trim());
    }
    
    return joins;
  }

  /**
   * Finds common columns in queries for specific tables
   */
  private static findCommonColumns(queries: QueryHistory[], tables: string[]): string[] {
    // Extract columns from queries that use these tables
    const columnCounts: Record<string, number> = {};
    
    queries.forEach(query => {
      const columns = this.extractColumns(query.finalSQL);
      
      columns.forEach(col => {
        columnCounts[col] = (columnCounts[col] || 0) + 1;
      });
    });
    
    // Get columns that appear in at least 50% of queries
    const threshold = Math.max(1, Math.floor(queries.length * 0.5));
    
    return Object.entries(columnCounts)
      .filter(([_, count]) => count >= threshold)
      .map(([col]) => col);
  }

  /**
   * Finds common ORDER BY clauses in queries
   */
  private static findCommonOrderBy(queries: QueryHistory[]): string | null {
    const orderByClauses = queries
      .map(query => this.extractOrderByClause(query.finalSQL))
      .filter(Boolean);
    
    if (orderByClauses.length === 0) {
      return null;
    }
    
    // Count occurrences of each ORDER BY clause
    const clauseCounts: Record<string, number> = {};
    let mostCommonClause = '';
    let maxCount = 0;
    
    orderByClauses.forEach(clause => {
      const orderByPart = clause.replace(/ORDER\s+BY\s+/i, '').trim();
      clauseCounts[orderByPart] = (clauseCounts[orderByPart] || 0) + 1;
      
      if (clauseCounts[orderByPart] > maxCount) {
        maxCount = clauseCounts[orderByPart];
        mostCommonClause = orderByPart;
      }
    });
    
    return mostCommonClause || null;
  }
}