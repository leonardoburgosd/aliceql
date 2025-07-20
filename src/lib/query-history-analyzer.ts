import type { QueryHistory } from './types';

/**
 * Analyzes query history to find patterns in user modifications
 */
export class QueryHistoryAnalyzer {
  /**
   * Analyzes a set of query history items to find patterns in user modifications
   * @param history Array of query history items
   * @returns Analysis results with patterns and suggestions
   */
  static analyzeModifications(history: QueryHistory[]): {
    patterns: ModificationPattern[];
    suggestions: string[];
  } {
    // Filter to only include modified queries
    const modifiedQueries = history.filter(item => item.wasModified);
    
    if (modifiedQueries.length < 3) {
      return { patterns: [], suggestions: [] };
    }
    
    const patterns: ModificationPattern[] = [];
    const suggestions: string[] = [];
    
    // Analyze common table usage
    const tablePattern = this.analyzeTableUsage(modifiedQueries);
    if (tablePattern) {
      patterns.push(tablePattern);
      suggestions.push(
        `Las consultas sobre las tablas ${tablePattern.tables.join(', ')} suelen requerir ajustes. Considera revisar el esquema de estas tablas.`
      );
    }
    
    // Analyze join patterns
    const joinPattern = this.analyzeJoinPatterns(modifiedQueries);
    if (joinPattern) {
      patterns.push(joinPattern);
      suggestions.push(
        `Se detectaron modificaciones frecuentes en JOINs. Considera revisar las relaciones entre tablas.`
      );
    }
    
    // Analyze WHERE clause modifications
    const wherePattern = this.analyzeWhereClausePatterns(modifiedQueries);
    if (wherePattern) {
      patterns.push(wherePattern);
      suggestions.push(
        `Las condiciones WHERE suelen ser modificadas. Considera ser más específico en tus consultas en lenguaje natural.`
      );
    }
    
    // Analyze column selection patterns
    const columnPattern = this.analyzeColumnSelectionPatterns(modifiedQueries);
    if (columnPattern) {
      patterns.push(columnPattern);
      suggestions.push(
        `La selección de columnas suele ser modificada. Considera especificar las columnas importantes en tus consultas.`
      );
    }
    
    // Analyze order by and group by patterns
    const orderByPattern = this.analyzeOrderByPatterns(modifiedQueries);
    if (orderByPattern) {
      patterns.push(orderByPattern);
      suggestions.push(
        `El ordenamiento de resultados suele ser modificado. Considera especificar el orden deseado en tus consultas.`
      );
    }
    
    // Analyze limit and pagination patterns
    const limitPattern = this.analyzeLimitPatterns(modifiedQueries);
    if (limitPattern) {
      patterns.push(limitPattern);
      suggestions.push(
        `La limitación de resultados suele ser modificada. Considera especificar la cantidad de resultados deseados.`
      );
    }
    
    // Analyze common function usage patterns
    const functionPattern = this.analyzeFunctionUsagePatterns(modifiedQueries);
    if (functionPattern) {
      patterns.push(functionPattern);
      suggestions.push(
        `Se detectaron modificaciones frecuentes en funciones ${functionPattern.functions?.join(', ')}. Considera especificar el formato o cálculo deseado.`
      );
    }
    
    return { patterns, suggestions };
  }
  
  /**
   * Extracts context from query history to improve future query generation
   * @param naturalLanguage The current natural language query
   * @param history Array of query history items
   * @returns Context string to add to the prompt
   */
  static extractContextForPrompt(naturalLanguage: string, history: QueryHistory[]): string {
    // Find similar queries in history
    const similarQueries = this.findSimilarQueries(naturalLanguage, history, 3);
    
    if (similarQueries.length === 0) {
      return '';
    }
    
    // Build context from similar queries
    let context = 'Basado en consultas anteriores similares, ten en cuenta estos ejemplos:\n\n';
    
    similarQueries.forEach((query, index) => {
      context += `Ejemplo ${index + 1}:\n`;
      context += `- Consulta en lenguaje natural: "${query.naturalLanguage}"\n`;
      context += `- SQL generado: ${query.generatedSQL}\n`;
      
      if (query.wasModified) {
        context += `- SQL modificado por el usuario: ${query.finalSQL}\n`;
      }
      
      context += '\n';
    });
    
    // Add patterns and suggestions from analysis
    const analysis = this.analyzeModifications(history);
    if (analysis.suggestions.length > 0) {
      context += "Patrones detectados en modificaciones anteriores:\n";
      analysis.suggestions.forEach(suggestion => {
        context += `- ${suggestion}\n`;
      });
      context += '\n';
    }
    
    return context;
  }
  
  /**
   * Finds similar queries in history based on the current natural language query
   * @param naturalLanguage The current natural language query
   * @param history Array of query history items
   * @param limit Maximum number of similar queries to return
   * @returns Array of similar query history items
   */
  static findSimilarQueries(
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
   * Analyzes table usage patterns in modified queries
   */
  private static analyzeTableUsage(modifiedQueries: QueryHistory[]): ModificationPattern | null {
    // Extract table names from SQL queries
    const tableUsage: Record<string, { total: number, modified: number }> = {};
    
    modifiedQueries.forEach(query => {
      const tables = this.extractTablesFromSQL(query.generatedSQL);
      
      tables.forEach(table => {
        if (!tableUsage[table]) {
          tableUsage[table] = { total: 0, modified: 0 };
        }
        
        tableUsage[table].total++;
        tableUsage[table].modified++;
      });
    });
    
    // Find tables with high modification rates
    const problematicTables = Object.entries(tableUsage)
      .filter(([_, stats]) => stats.modified / stats.total > 0.7 && stats.total >= 3)
      .map(([table]) => table);
    
    if (problematicTables.length > 0) {
      return {
        type: 'table_usage',
        tables: problematicTables,
        description: `Frequent modifications involving tables: ${problematicTables.join(', ')}`
      };
    }
    
    return null;
  }
  
  /**
   * Analyzes join patterns in modified queries
   */
  private static analyzeJoinPatterns(modifiedQueries: QueryHistory[]): ModificationPattern | null {
    let joinModifications = 0;
    
    modifiedQueries.forEach(query => {
      const originalJoins = this.extractJoinsFromSQL(query.generatedSQL);
      const modifiedJoins = this.extractJoinsFromSQL(query.finalSQL);
      
      if (JSON.stringify(originalJoins) !== JSON.stringify(modifiedJoins)) {
        joinModifications++;
      }
    });
    
    if (joinModifications >= 3 && joinModifications / modifiedQueries.length > 0.5) {
      return {
        type: 'join_pattern',
        description: `${joinModifications} queries had JOIN modifications`
      };
    }
    
    return null;
  }
  
  /**
   * Analyzes WHERE clause patterns in modified queries
   */
  private static analyzeWhereClausePatterns(modifiedQueries: QueryHistory[]): ModificationPattern | null {
    let whereModifications = 0;
    
    modifiedQueries.forEach(query => {
      const originalWhere = this.extractWhereClauseFromSQL(query.generatedSQL);
      const modifiedWhere = this.extractWhereClauseFromSQL(query.finalSQL);
      
      if (originalWhere !== modifiedWhere) {
        whereModifications++;
      }
    });
    
    if (whereModifications >= 3 && whereModifications / modifiedQueries.length > 0.5) {
      return {
        type: 'where_clause',
        description: `${whereModifications} queries had WHERE clause modifications`
      };
    }
    
    return null;
  }
  
  /**
   * Analyzes column selection patterns in modified queries
   */
  private static analyzeColumnSelectionPatterns(modifiedQueries: QueryHistory[]): ModificationPattern | null {
    let columnSelectionModifications = 0;
    
    modifiedQueries.forEach(query => {
      const originalColumns = this.extractColumnsFromSQL(query.generatedSQL);
      const modifiedColumns = this.extractColumnsFromSQL(query.finalSQL);
      
      if (JSON.stringify(originalColumns) !== JSON.stringify(modifiedColumns)) {
        columnSelectionModifications++;
      }
    });
    
    if (columnSelectionModifications >= 3 && columnSelectionModifications / modifiedQueries.length > 0.5) {
      return {
        type: 'column_selection',
        description: `${columnSelectionModifications} queries had column selection modifications`
      };
    }
    
    return null;
  }
  
  /**
   * Analyzes ORDER BY patterns in modified queries
   */
  private static analyzeOrderByPatterns(modifiedQueries: QueryHistory[]): ModificationPattern | null {
    let orderByModifications = 0;
    
    modifiedQueries.forEach(query => {
      const originalOrderBy = this.extractOrderByFromSQL(query.generatedSQL);
      const modifiedOrderBy = this.extractOrderByFromSQL(query.finalSQL);
      
      if (JSON.stringify(originalOrderBy) !== JSON.stringify(modifiedOrderBy)) {
        orderByModifications++;
      }
    });
    
    if (orderByModifications >= 2 && orderByModifications / modifiedQueries.length > 0.4) {
      return {
        type: 'order_by',
        description: `${orderByModifications} queries had ORDER BY modifications`
      };
    }
    
    return null;
  }

  /**
   * Analyzes LIMIT and pagination patterns in modified queries
   */
  private static analyzeLimitPatterns(modifiedQueries: QueryHistory[]): ModificationPattern | null {
    let limitModifications = 0;
    
    modifiedQueries.forEach(query => {
      const originalLimit = this.extractLimitFromSQL(query.generatedSQL);
      const modifiedLimit = this.extractLimitFromSQL(query.finalSQL);
      
      if (originalLimit !== modifiedLimit) {
        limitModifications++;
      }
    });
    
    if (limitModifications >= 2 && limitModifications / modifiedQueries.length > 0.3) {
      return {
        type: 'limit_pagination',
        description: `${limitModifications} queries had LIMIT or pagination modifications`
      };
    }
    
    return null;
  }

  /**
   * Analyzes function usage patterns in modified queries
   */
  private static analyzeFunctionUsagePatterns(modifiedQueries: QueryHistory[]): ModificationPattern | null {
    const functionModifications: Record<string, number> = {};
    let totalFunctionModifications = 0;
    
    modifiedQueries.forEach(query => {
      const originalFunctions = this.extractFunctionsFromSQL(query.generatedSQL);
      const modifiedFunctions = this.extractFunctionsFromSQL(query.finalSQL);
      
      // Check for added, removed, or modified functions
      if (JSON.stringify(originalFunctions) !== JSON.stringify(modifiedFunctions)) {
        totalFunctionModifications++;
        
        // Track which functions were modified
        const allFunctions = [...new Set([...originalFunctions, ...modifiedFunctions])];
        allFunctions.forEach(func => {
          if (!functionModifications[func]) {
            functionModifications[func] = 0;
          }
          functionModifications[func]++;
        });
      }
    });
    
    if (totalFunctionModifications >= 2 && totalFunctionModifications / modifiedQueries.length > 0.3) {
      // Find most commonly modified functions
      const commonFunctions = Object.entries(functionModifications)
        .filter(([_, count]) => count >= 2)
        .map(([func]) => func);
      
      if (commonFunctions.length > 0) {
        return {
          type: 'function_usage',
          description: `${totalFunctionModifications} queries had function modifications`,
          functions: commonFunctions
        };
      }
    }
    
    return null;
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
   * Extracts JOIN clauses from SQL query
   */
  private static extractJoinsFromSQL(sql: string): string[] {
    const joinRegex = /(\w+\s+JOIN\s+[^(ON|WHERE)]+\s+ON\s+[^(WHERE|GROUP|ORDER|LIMIT)]+)/gi;
    const joins: string[] = [];
    let match;
    
    while ((match = joinRegex.exec(sql)) !== null) {
      joins.push(match[1].trim());
    }
    
    return joins;
  }
  
  /**
   * Extracts WHERE clause from SQL query
   */
  private static extractWhereClauseFromSQL(sql: string): string {
    const whereRegex = /WHERE\s+([^(GROUP|ORDER|LIMIT|;)]+)/i;
    const match = sql.match(whereRegex);
    
    return match ? match[1].trim() : '';
  }
  
  /**
   * Extracts selected columns from SQL query
   */
  private static extractColumnsFromSQL(sql: string): string[] {
    const selectRegex = /SELECT\s+(.+?)\s+FROM/i;
    const match = sql.match(selectRegex);
    
    if (!match) return [];
    
    return match[1]
      .split(',')
      .map(col => col.trim())
      .filter(Boolean);
  }
  
  /**
   * Extracts ORDER BY clause from SQL query
   */
  private static extractOrderByFromSQL(sql: string): string[] {
    const orderByRegex = /ORDER\s+BY\s+([^(LIMIT|;)]+)/i;
    const match = sql.match(orderByRegex);
    
    if (!match) return [];
    
    return match[1]
      .split(',')
      .map(col => col.trim())
      .filter(Boolean);
  }

  /**
   * Extracts LIMIT clause from SQL query
   */
  private static extractLimitFromSQL(sql: string): string {
    const limitRegex = /LIMIT\s+(\d+)(?:\s*,\s*(\d+))?/i;
    const match = sql.match(limitRegex);
    
    return match ? match[0].trim() : '';
  }

  /**
   * Extracts SQL functions from query
   */
  private static extractFunctionsFromSQL(sql: string): string[] {
    // Common SQL functions to look for
    const functionRegex = /(COUNT|SUM|AVG|MIN|MAX|COALESCE|CONCAT|DATE_FORMAT|TO_CHAR|EXTRACT|CAST|CONVERT|ROUND|FLOOR|CEILING|UPPER|LOWER|TRIM|SUBSTRING|DATEADD|DATEDIFF|YEAR|MONTH|DAY|HOUR|MINUTE|SECOND)\s*\(/gi;
    const functions: string[] = [];
    let match;
    
    while ((match = functionRegex.exec(sql)) !== null) {
      functions.push(match[1].toUpperCase());
    }
    
    return [...new Set(functions)]; // Remove duplicates
  }
  
  /**
   * Extracts keywords from text
   */
  private static extractKeywords(text: string): string[] {
    // List of common words to ignore (stop words)
    const stopWords = new Set([
      'a', 'al', 'algo', 'algunas', 'algunos', 'ante', 'antes', 'como', 'con', 'contra',
      'cual', 'cuando', 'de', 'del', 'desde', 'donde', 'durante', 'e', 'el', 'ella',
      'ellas', 'ellos', 'en', 'entre', 'era', 'erais', 'eran', 'eras', 'eres', 'es',
      'esa', 'esas', 'ese', 'eso', 'esos', 'esta', 'estaba', 'estabais', 'estaban',
      'estabas', 'estad', 'estada', 'estadas', 'estado', 'estados', 'estamos', 'estando',
      'estar', 'estaremos', 'estará', 'estarán', 'estarás', 'estaré', 'estaréis',
      'estaría', 'estaríais', 'estaríamos', 'estarían', 'estarías', 'estas', 'este',
      'estemos', 'esto', 'estos', 'estoy', 'estuve', 'estuviera', 'estuvierais',
      'estuvieran', 'estuvieras', 'estuvieron', 'estuviese', 'estuvieseis', 'estuviesen',
      'estuvieses', 'estuvimos', 'estuviste', 'estuvisteis', 'estuviéramos',
      'estuviésemos', 'estuvo', 'está', 'estábamos', 'estáis', 'están', 'estás', 'esté',
      'estéis', 'estén', 'estés', 'fue', 'fuera', 'fuerais', 'fueran', 'fueras',
      'fueron', 'fuese', 'fueseis', 'fuesen', 'fueses', 'fui', 'fuimos', 'fuiste',
      'fuisteis', 'fuéramos', 'fuésemos', 'ha', 'habida', 'habidas', 'habido', 'habidos',
      'habiendo', 'habremos', 'habrá', 'habrán', 'habrás', 'habré', 'habréis', 'habría',
      'habríais', 'habríamos', 'habrían', 'habrías', 'habéis', 'había', 'habíais',
      'habíamos', 'habían', 'habías', 'han', 'has', 'hasta', 'hay', 'haya', 'hayamos',
      'hayan', 'hayas', 'hayáis', 'he', 'hemos', 'hube', 'hubiera', 'hubierais',
      'hubieran', 'hubieras', 'hubieron', 'hubiese', 'hubieseis', 'hubiesen', 'hubieses',
      'hubimos', 'hubiste', 'hubisteis', 'hubiéramos', 'hubiésemos', 'hubo', 'la', 'las',
      'le', 'les', 'lo', 'los', 'me', 'mi', 'mis', 'mucho', 'muchos', 'muy', 'más',
      'mí', 'mía', 'mías', 'mío', 'míos', 'nada', 'ni', 'no', 'nos', 'nosotras',
      'nosotros', 'nuestra', 'nuestras', 'nuestro', 'nuestros', 'o', 'os', 'otra',
      'otras', 'otro', 'otros', 'para', 'pero', 'poco', 'por', 'porque', 'que',
      'quien', 'quienes', 'qué', 'se', 'sea', 'seamos', 'sean', 'seas', 'seremos',
      'será', 'serán', 'serás', 'seré', 'seréis', 'sería', 'seríais', 'seríamos',
      'serían', 'serías', 'seáis', 'si', 'sido', 'siendo', 'sin', 'sobre', 'sois',
      'somos', 'son', 'soy', 'su', 'sus', 'suya', 'suyas', 'suyo', 'suyos', 'sí', 'también',
      'tanto', 'te', 'tendremos', 'tendrá', 'tendrán', 'tendrás', 'tendré', 'tendréis',
      'tendría', 'tendríais', 'tendríamos', 'tendrían', 'tendrías', 'tened', 'tenemos',
      'tenga', 'tengamos', 'tengan', 'tengas', 'tengo', 'tengáis', 'tenida', 'tenidas',
      'tenido', 'tenidos', 'teniendo', 'tenéis', 'tenía', 'teníais', 'teníamos', 'tenían',
      'tenías', 'ti', 'tiene', 'tienen', 'tienes', 'todo', 'todos', 'tu', 'tus', 'tuve',
      'tuviera', 'tuvierais', 'tuvieran', 'tuvieras', 'tuvieron', 'tuviese', 'tuvieseis',
      'tuviesen', 'tuvieses', 'tuvimos', 'tuviste', 'tuvisteis', 'tuviéramos',
      'tuviésemos', 'tuvo', 'tuya', 'tuyas', 'tuyo', 'tuyos', 'tú', 'un', 'una', 'uno',
      'unos', 'vosotras', 'vosotros', 'vuestra', 'vuestras', 'vuestro', 'vuestros', 'y',
      'ya', 'yo', 'él', 'éramos',
      // English stop words
      'a', 'an', 'the', 'and', 'or', 'but', 'if', 'because', 'as', 'what', 'which',
      'this', 'that', 'these', 'those', 'then', 'just', 'so', 'than', 'such', 'both',
      'through', 'about', 'for', 'is', 'of', 'while', 'during', 'to', 'from', 'in',
      'out', 'on', 'off', 'over', 'under', 'again', 'further', 'then', 'once', 'here',
      'there', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few',
      'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own',
      'same', 'so', 'than', 'too', 'very', 'can', 'will', 'just', 'should', 'now'
    ]);

    // Split text into words and filter stop words
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Remove punctuation
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.has(word.toLowerCase()))
      .filter(Boolean);
  }
  
  /**
   * Calculates similarity between two sets of keywords
   */
  private static calculateSimilarity(keywords1: string[], keywords2: string[]): number {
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
}

/**
 * Represents a pattern detected in query modifications
 */
export interface ModificationPattern {
  type: 'table_usage' | 'join_pattern' | 'where_clause' | 'column_selection' | 'order_by' | 'limit_pagination' | 'function_usage' | 'other';
  description: string;
  tables?: string[];
  functions?: string[];
}