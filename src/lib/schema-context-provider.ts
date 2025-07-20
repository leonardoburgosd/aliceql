import type { Connection, DatabaseSchema, Table, Column, Relation } from './types';
import { executePostgresQuery, executeSqlServerQuery } from './database-connections';
import { SchemaFilter, SchemaFilterConfig } from './schema-filter';

export interface SchemaContext {
  schema: DatabaseSchema;
  formattedForPrompt: string;
  relevantTables: Table[];
  lastUpdated: Date;
}

export class SchemaContextProvider {
  private connection: Connection;
  private cachedSchema: DatabaseSchema | null = null;
  private cacheTimestamp: Date | null = null;
  private readonly CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutos
  private schemaFilter: SchemaFilter;

  constructor(connection: Connection) {
    this.connection = connection;
    
    // Initialize schema filter with default configuration
    // Use connection-specific configuration if available
    const filterConfig: SchemaFilterConfig = {
      ...(connection.ollamaConfig?.schemaFilterConfig || {}),
    };
    
    // Try to get stored config from localStorage if we're in a browser environment
    if (typeof window !== 'undefined') {
      try {
        const storedConfigKey = `schema-filter-config-${connection.id}`;
        const storedConfig = window.localStorage.getItem(storedConfigKey);
        if (storedConfig) {
          const parsedConfig = JSON.parse(storedConfig);
          
          // Convert string patterns back to RegExp
          if (parsedConfig.sensitiveColumnPatterns && Array.isArray(parsedConfig.sensitiveColumnPatterns)) {
            parsedConfig.sensitiveColumnPatterns = parsedConfig.sensitiveColumnPatterns.map((pattern: any) => {
              if (typeof pattern === 'string' && pattern.startsWith('/') && pattern.endsWith('/i')) {
                const regexStr = pattern.slice(1, -2);
                return new RegExp(regexStr, 'i');
              }
              return pattern;
            });
          }
          
          // Merge with connection config
          Object.assign(filterConfig, parsedConfig);
        }
        
        // Check for privacy preferences
        const privacyPrefs = window.localStorage.getItem('ollama-privacy-preferences');
        if (privacyPrefs) {
          const parsedPrefs = JSON.parse(privacyPrefs);
          // Override sample data setting from privacy preferences
          if (parsedPrefs.dataSharing && parsedPrefs.dataSharing.includeSampleData !== undefined) {
            filterConfig.includeSampleData = parsedPrefs.dataSharing.includeSampleData;
          }
        }
      } catch (error) {
        console.error('Error loading schema filter config from localStorage:', error);
      }
    }
    
    this.schemaFilter = new SchemaFilter(filterConfig);
  }

  /**
   * Obtiene el esquema completo de la base de datos
   * Utiliza cache para mejorar rendimiento
   */
  async getSchema(): Promise<DatabaseSchema> {
    // Verificar si el cache es válido
    if (this.cachedSchema && this.cacheTimestamp) {
      const now = new Date();
      const cacheAge = now.getTime() - this.cacheTimestamp.getTime();
      
      if (cacheAge < this.CACHE_DURATION_MS) {
        console.log('Usando esquema desde cache');
        return this.cachedSchema;
      }
    }

    console.log('Obteniendo esquema fresco de la base de datos');
    
    try {
      const schema = await this.fetchSchemaFromDatabase();
      
      // Actualizar cache
      this.cachedSchema = schema;
      this.cacheTimestamp = new Date();
      
      return schema;
    } catch (error) {
      console.error('Error obteniendo esquema:', error);
      
      // Si hay cache disponible, usarlo como fallback
      if (this.cachedSchema) {
        console.log('Usando esquema desde cache como fallback');
        return this.cachedSchema;
      }
      
      throw error;
    }
  }

  /**
   * Refresca el esquema forzando una nueva consulta a la base de datos
   */
  async refreshSchema(): Promise<void> {
    this.cachedSchema = null;
    this.cacheTimestamp = null;
    await this.getSchema();
  }

  /**
   * Construye una cadena de contexto formateada para prompts de IA
   */
  async buildContextString(): Promise<string> {
    const schema = await this.getSchema();
    return this.formatSchemaForPrompt(schema);
  }

  /**
   * Identifica tablas relevantes basándose en una consulta en lenguaje natural
   */
  async getRelevantTables(naturalLanguageQuery: string): Promise<Table[]> {
    const schema = await this.getSchema();
    const queryLower = naturalLanguageQuery.toLowerCase();
    
    // Palabras clave para identificar tablas relevantes
    const relevantTables: Table[] = [];
    const addedTableNames = new Set<string>();
    
    // Buscar menciones directas de nombres de tabla
    for (const table of schema.tables) {
      const tableName = table.name.toLowerCase();
      const tableNameSingular = this.getSingularForm(tableName);
      
      if (queryLower.includes(tableName) || 
          queryLower.includes(tableNameSingular) ||
          queryLower.includes(table.name.toLowerCase().replace('_', ' '))) {
        relevantTables.push(table);
        addedTableNames.add(table.name);
      }
    }
    
    // Buscar menciones de columnas
    for (const table of schema.tables) {
      if (addedTableNames.has(table.name)) continue;
      
      for (const column of table.columns) {
        const columnName = column.name.toLowerCase();
        if (queryLower.includes(columnName) || 
            queryLower.includes(columnName.replace('_', ' '))) {
          relevantTables.push(table);
          addedTableNames.add(table.name);
          break;
        }
      }
    }
    
    // Si no se encontraron tablas específicas, incluir las más comunes
    if (relevantTables.length === 0) {
      // Priorizar tablas con nombres comunes o que parezcan principales
      const commonTablePatterns = ['user', 'customer', 'order', 'product', 'account', 'person'];
      
      for (const pattern of commonTablePatterns) {
        const matchingTables = schema.tables.filter(table => 
          table.name.toLowerCase().includes(pattern) && 
          !addedTableNames.has(table.name)
        );
        
        relevantTables.push(...matchingTables);
        matchingTables.forEach(table => addedTableNames.add(table.name));
        
        if (relevantTables.length >= 5) break; // Limitar a 5 tablas
      }
    }
    
    // Agregar tablas relacionadas
    const relatedTables = this.getRelatedTables(schema, relevantTables);
    for (const relatedTable of relatedTables) {
      if (!addedTableNames.has(relatedTable.name) && relevantTables.length < 10) {
        relevantTables.push(relatedTable);
        addedTableNames.add(relatedTable.name);
      }
    }
    
    return relevantTables;
  }

  /**
   * Obtiene el contexto completo para una consulta específica
   */
  async getContextForQuery(naturalLanguageQuery: string): Promise<SchemaContext> {
    const schema = await this.getSchema();
    const relevantTables = await this.getRelevantTables(naturalLanguageQuery);
    
    // Crear un esquema filtrado con solo las tablas relevantes
    const relevantSchema: DatabaseSchema = {
      tables: relevantTables,
      relations: schema.relations.filter(relation => 
        relevantTables.some(table => table.name === relation.fromTable) &&
        relevantTables.some(table => table.name === relation.toTable)
      ),
      procedures: schema.procedures.filter(proc =>
        relevantTables.some(table => 
          proc.sourceCode?.toLowerCase().includes(table.name.toLowerCase()) ||
          proc.name.toLowerCase().includes('get') ||
          proc.name.toLowerCase().includes('select')
        )
      )
    };
    
    // Apply security filtering to remove sensitive information
    const filteredSchema = this.schemaFilter.filterSchema(
      relevantSchema,
      this.connection.id,
      'ollama-query-generation',
      this.connection.ollamaConfig?.userId
    );
    
    return {
      schema: filteredSchema,
      formattedForPrompt: this.formatSchemaForPrompt(filteredSchema),
      relevantTables,
      lastUpdated: this.cacheTimestamp || new Date()
    };
  }

  /**
   * Obtiene el esquema desde la base de datos
   */
  private async fetchSchemaFromDatabase(): Promise<DatabaseSchema> {
    const tables = await this.fetchTables();
    const relations = await this.fetchRelations();
    const procedures = await this.fetchProcedures();
    
    return {
      tables,
      relations,
      procedures
    };
  }

  /**
   * Obtiene las tablas de la base de datos
   */
  private async fetchTables(): Promise<Table[]> {
    let query: string;
    
    if (this.connection.type === 'postgresql') {
      query = `
        SELECT 
          t.table_name,
          t.table_schema,
          c.column_name,
          c.data_type,
          c.is_nullable,
          CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_primary_key,
          CASE WHEN fk.column_name IS NOT NULL THEN true ELSE false END as is_foreign_key
        FROM information_schema.tables t
        LEFT JOIN information_schema.columns c ON t.table_name = c.table_name AND t.table_schema = c.table_schema
        LEFT JOIN (
          SELECT ku.table_name, ku.column_name, ku.table_schema
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage ku ON tc.constraint_name = ku.constraint_name
          WHERE tc.constraint_type = 'PRIMARY KEY'
        ) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name AND c.table_schema = pk.table_schema
        LEFT JOIN (
          SELECT ku.table_name, ku.column_name, ku.table_schema
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage ku ON tc.constraint_name = ku.constraint_name
          WHERE tc.constraint_type = 'FOREIGN KEY'
        ) fk ON c.table_name = fk.table_name AND c.column_name = fk.column_name AND c.table_schema = fk.table_schema
        WHERE t.table_type = 'BASE TABLE' AND t.table_schema NOT IN ('information_schema', 'pg_catalog')
        ORDER BY t.table_schema, t.table_name, c.ordinal_position;
      `;
    } else {
      // SQL Server
      query = `
        SELECT 
          t.TABLE_NAME as table_name,
          t.TABLE_SCHEMA as table_schema,
          c.COLUMN_NAME as column_name,
          c.DATA_TYPE as data_type,
          c.IS_NULLABLE as is_nullable,
          CASE WHEN pk.COLUMN_NAME IS NOT NULL THEN 1 ELSE 0 END as is_primary_key,
          CASE WHEN fk.COLUMN_NAME IS NOT NULL THEN 1 ELSE 0 END as is_foreign_key
        FROM INFORMATION_SCHEMA.TABLES t
        LEFT JOIN INFORMATION_SCHEMA.COLUMNS c ON t.TABLE_NAME = c.TABLE_NAME AND t.TABLE_SCHEMA = c.TABLE_SCHEMA
        LEFT JOIN (
          SELECT ku.TABLE_NAME, ku.COLUMN_NAME, ku.TABLE_SCHEMA
          FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
          JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE ku ON tc.CONSTRAINT_NAME = ku.CONSTRAINT_NAME
          WHERE tc.CONSTRAINT_TYPE = 'PRIMARY KEY'
        ) pk ON c.TABLE_NAME = pk.TABLE_NAME AND c.COLUMN_NAME = pk.COLUMN_NAME AND c.TABLE_SCHEMA = pk.TABLE_SCHEMA
        LEFT JOIN (
          SELECT ku.TABLE_NAME, ku.COLUMN_NAME, ku.TABLE_SCHEMA
          FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
          JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE ku ON tc.CONSTRAINT_NAME = ku.CONSTRAINT_NAME
          WHERE tc.CONSTRAINT_TYPE = 'FOREIGN KEY'
        ) fk ON c.TABLE_NAME = fk.TABLE_NAME AND c.COLUMN_NAME = fk.COLUMN_NAME AND c.TABLE_SCHEMA = fk.TABLE_SCHEMA
        WHERE t.TABLE_TYPE = 'BASE TABLE' AND t.TABLE_SCHEMA NOT IN ('information_schema', 'sys')
        ORDER BY t.TABLE_SCHEMA, t.TABLE_NAME, c.ORDINAL_POSITION;
      `;
    }
    
    const result = this.connection.type === 'postgresql' 
      ? await executePostgresQuery(this.connection, query)
      : await executeSqlServerQuery(this.connection, query);
    
    // Agrupar resultados por tabla
    const tablesMap = new Map<string, Table>();
    
    for (const row of result.rows) {
      const tableKey = `${row.table_schema}.${row.table_name}`;
      
      if (!tablesMap.has(tableKey)) {
        tablesMap.set(tableKey, {
          name: row.table_name,
          schema: row.table_schema,
          columns: []
        });
      }
      
      if (row.column_name) {
        const table = tablesMap.get(tableKey)!;
        table.columns.push({
          name: row.column_name,
          type: row.data_type,
          isPrimaryKey: Boolean(row.is_primary_key),
          isForeignKey: Boolean(row.is_foreign_key)
        });
      }
    }
    
    return Array.from(tablesMap.values());
  }

  /**
   * Obtiene las relaciones de la base de datos
   */
  private async fetchRelations(): Promise<Relation[]> {
    let query: string;
    
    if (this.connection.type === 'postgresql') {
      query = `
        SELECT
          tc.table_name as from_table,
          kcu.column_name as from_column,
          ccu.table_name as to_table,
          ccu.column_name as to_column
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY';
      `;
    } else {
      // SQL Server
      query = `
        SELECT
          OBJECT_NAME(fk.parent_object_id) as from_table,
          COL_NAME(fkc.parent_object_id, fkc.parent_column_id) as from_column,
          OBJECT_NAME(fk.referenced_object_id) as to_table,
          COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) as to_column
        FROM sys.foreign_keys fk
        JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id;
      `;
    }
    
    try {
      const result = this.connection.type === 'postgresql' 
        ? await executePostgresQuery(this.connection, query)
        : await executeSqlServerQuery(this.connection, query);
      
      return result.rows.map((row: any) => ({
        fromTable: row.from_table,
        fromColumn: row.from_column,
        toTable: row.to_table,
        toColumn: row.to_column
      }));
    } catch (error) {
      console.warn('Error obteniendo relaciones:', error);
      return [];
    }
  }

  /**
   * Obtiene los procedimientos almacenados de la base de datos
   */
  private async fetchProcedures(): Promise<any[]> {
    let query: string;
    
    if (this.connection.type === 'postgresql') {
      query = `
        SELECT 
          routine_name as name,
          routine_schema as schema,
          routine_definition as source_code
        FROM information_schema.routines
        WHERE routine_type = 'FUNCTION' AND routine_schema NOT IN ('information_schema', 'pg_catalog')
        ORDER BY routine_schema, routine_name;
      `;
    } else {
      // SQL Server - consulta más segura
      query = `
        SELECT 
          name,
          SCHEMA_NAME(schema_id) as [schema],
          create_date,
          modify_date
        FROM sys.procedures
        WHERE is_ms_shipped = 0
        ORDER BY schema_id, name;
      `;
    }
    
    try {
      const result = this.connection.type === 'postgresql' 
        ? await executePostgresQuery(this.connection, query)
        : await executeSqlServerQuery(this.connection, query);
      
      return result.rows.map((row: any) => ({
        name: row.name,
        schema: row.schema || 'dbo',
        sourceCode: row.source_code,
        createDate: row.create_date,
        modifyDate: row.modify_date
      }));
    } catch (error) {
      console.warn('Error obteniendo procedimientos:', error);
      return [];
    }
  }

  /**
   * Formatea el esquema para prompts de IA
   */
  private formatSchemaForPrompt(schema: DatabaseSchema): string {
    let prompt = "Database Schema:\n\n";
    
    // Agregar información de tablas
    if (schema.tables.length > 0) {
      prompt += "Tables:\n";
      for (const table of schema.tables) {
        prompt += `\n${table.schema}.${table.name}:\n`;
        for (const column of table.columns) {
          const constraints = [];
          if (column.isPrimaryKey) constraints.push("PK");
          if (column.isForeignKey) constraints.push("FK");
          const constraintStr = constraints.length > 0 ? ` (${constraints.join(", ")})` : "";
          prompt += `  - ${column.name}: ${column.type}${constraintStr}\n`;
        }
      }
    }
    
    // Agregar información de relaciones
    if (schema.relations.length > 0) {
      prompt += "\nRelationships:\n";
      for (const relation of schema.relations) {
        prompt += `- ${relation.fromTable}.${relation.fromColumn} -> ${relation.toTable}.${relation.toColumn}\n`;
      }
    }
    
    // Agregar información de procedimientos (solo nombres para no sobrecargar)
    if (schema.procedures.length > 0) {
      prompt += "\nStored Procedures:\n";
      for (const proc of schema.procedures.slice(0, 10)) { // Limitar a 10
        prompt += `- ${proc.schema}.${proc.name}\n`;
      }
      if (schema.procedures.length > 10) {
        prompt += `... and ${schema.procedures.length - 10} more procedures\n`;
      }
    }
    
    return prompt;
  }

  /**
   * Obtiene tablas relacionadas a través de foreign keys
   */
  private getRelatedTables(schema: DatabaseSchema, baseTables: Table[]): Table[] {
    const relatedTables: Table[] = [];
    const baseTableNames = new Set(baseTables.map(t => t.name));
    
    for (const relation of schema.relations) {
      if (baseTableNames.has(relation.fromTable)) {
        const relatedTable = schema.tables.find(t => t.name === relation.toTable);
        if (relatedTable && !baseTableNames.has(relatedTable.name)) {
          relatedTables.push(relatedTable);
        }
      }
      
      if (baseTableNames.has(relation.toTable)) {
        const relatedTable = schema.tables.find(t => t.name === relation.fromTable);
        if (relatedTable && !baseTableNames.has(relatedTable.name)) {
          relatedTables.push(relatedTable);
        }
      }
    }
    
    return relatedTables;
  }

  /**
   * Intenta obtener la forma singular de un nombre de tabla
   */
  private getSingularForm(tableName: string): string {
    if (tableName.endsWith('ies')) {
      return tableName.slice(0, -3) + 'y';
    }
    if (tableName.endsWith('s') && !tableName.endsWith('ss')) {
      return tableName.slice(0, -1);
    }
    return tableName;
  }
}