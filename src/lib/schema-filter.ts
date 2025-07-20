/**
 * Schema Filter for filtering sensitive information from database schemas
 * Implements security measures to protect sensitive data when sharing schema with AI models
 */

import { DatabaseSchema, Table, Column, Relation } from './types';

/**
 * Configuration for schema filtering
 */
export interface SchemaFilterConfig {
  // Tables to completely exclude from schema
  excludedTables?: string[];
  
  // Columns to exclude from schema (format: "table.column" or "*.column" for all tables)
  excludedColumns?: string[];
  
  // Sensitive column name patterns to mask (e.g., "password", "secret", etc.)
  sensitiveColumnPatterns?: RegExp[];
  
  // Whether to include sample data in schema
  includeSampleData?: boolean;
  
  // Maximum number of tables to include in schema
  maxTables?: number;
  
  // Whether to include stored procedures in schema
  includeStoredProcedures?: boolean;
  
  // Whether to include relation information
  includeRelations?: boolean;
}

/**
 * Default configuration for schema filtering
 */
const DEFAULT_FILTER_CONFIG: SchemaFilterConfig = {
  excludedTables: [],
  excludedColumns: [],
  sensitiveColumnPatterns: [
    /password/i,
    /secret/i,
    /token/i,
    /key/i,
    /hash/i,
    /salt/i,
    /credential/i,
    /ssn/i,
    /social.*security/i,
    /credit.*card/i,
    /card.*number/i,
    /cvv/i,
    /passphrase/i,
    /private/i,
  ],
  includeSampleData: false,
  maxTables: 100,
  includeStoredProcedures: true,
  includeRelations: true,
};

/**
 * Audit log entry for schema filtering
 */
export interface SchemaFilterAuditLog {
  timestamp: Date;
  originalSchemaSize: {
    tables: number;
    columns: number;
    relations: number;
    procedures: number;
  };
  filteredSchemaSize: {
    tables: number;
    columns: number;
    relations: number;
    procedures: number;
  };
  excludedTables: string[];
  excludedColumns: string[];
  maskedColumns: string[];
  connectionId: string;
  userId?: string;
  purpose: string;
}

/**
 * Schema Filter class for filtering sensitive information from database schemas
 */
export class SchemaFilter {
  private config: SchemaFilterConfig;
  private auditLogs: SchemaFilterAuditLog[] = [];
  
  /**
   * Creates a new SchemaFilter instance
   * @param config Optional configuration for schema filtering
   */
  constructor(config?: Partial<SchemaFilterConfig>) {
    this.config = {
      ...DEFAULT_FILTER_CONFIG,
      ...config,
    };
  }
  
  /**
   * Filters sensitive information from a database schema
   * @param schema The database schema to filter
   * @param connectionId Connection ID for audit logging
   * @param purpose Purpose of filtering for audit logging
   * @param userId Optional user ID for audit logging
   * @returns Filtered database schema
   */
  filterSchema(
    schema: DatabaseSchema,
    connectionId: string,
    purpose: string,
    userId?: string
  ): DatabaseSchema {
    if (!schema) {
      return {
        tables: [],
        relations: [],
        procedures: [],
      };
    }
    
    // Create audit log entry
    const auditLog: SchemaFilterAuditLog = {
      timestamp: new Date(),
      originalSchemaSize: {
        tables: schema.tables.length,
        columns: schema.tables.reduce((sum, table) => sum + table.columns.length, 0),
        relations: schema.relations.length,
        procedures: schema.procedures.length,
      },
      filteredSchemaSize: {
        tables: 0,
        columns: 0,
        relations: 0,
        procedures: 0,
      },
      excludedTables: [],
      excludedColumns: [],
      maskedColumns: [],
      connectionId,
      userId,
      purpose,
    };
    
    // Filter tables
    const filteredTables = this.filterTables(schema.tables, auditLog);
    
    // Filter relations
    const filteredRelations = this.config.includeRelations
      ? this.filterRelations(schema.relations, filteredTables, auditLog)
      : [];
    
    // Filter stored procedures
    const filteredProcedures = this.config.includeStoredProcedures
      ? schema.procedures.slice(0, this.config.maxTables || 100)
      : [];
    
    // Update audit log with filtered schema size
    auditLog.filteredSchemaSize = {
      tables: filteredTables.length,
      columns: filteredTables.reduce((sum, table) => sum + table.columns.length, 0),
      relations: filteredRelations.length,
      procedures: filteredProcedures.length,
    };
    
    // Add audit log to history
    this.auditLogs.push(auditLog);
    
    // Log filtering activity
    this.logFilteringActivity(auditLog);
    
    return {
      tables: filteredTables,
      relations: filteredRelations,
      procedures: filteredProcedures,
    };
  }
  
  /**
   * Gets the audit logs for schema filtering
   * @returns Array of audit logs
   */
  getAuditLogs(): SchemaFilterAuditLog[] {
    return [...this.auditLogs];
  }
  
  /**
   * Updates the filter configuration
   * @param config New configuration (partial)
   */
  updateConfig(config: Partial<SchemaFilterConfig>): void {
    this.config = {
      ...this.config,
      ...config,
    };
  }
  
  /**
   * Filters tables from the schema
   * @param tables Tables to filter
   * @param auditLog Audit log to update
   * @returns Filtered tables
   */
  private filterTables(tables: Table[], auditLog: SchemaFilterAuditLog): Table[] {
    if (!tables || !Array.isArray(tables)) {
      return [];
    }
    
    // Apply table limit
    const limitedTables = tables.slice(0, this.config.maxTables || 100);
    
    return limitedTables
      .filter(table => {
        // Check if table should be excluded
        const shouldExclude = this.config.excludedTables?.some(
          excludedTable => 
            excludedTable.toLowerCase() === table.name.toLowerCase() ||
            excludedTable.toLowerCase() === `${table.schema}.${table.name}`.toLowerCase()
        );
        
        if (shouldExclude) {
          auditLog.excludedTables.push(`${table.schema}.${table.name}`);
          return false;
        }
        
        return true;
      })
      .map(table => {
        // Filter columns in the table
        const filteredColumns = this.filterColumns(table, auditLog);
        
        return {
          ...table,
          columns: filteredColumns,
        };
      });
  }
  
  /**
   * Filters columns from a table
   * @param table Table containing columns to filter
   * @param auditLog Audit log to update
   * @returns Filtered columns
   */
  private filterColumns(table: Table, auditLog: SchemaFilterAuditLog): Column[] {
    if (!table.columns || !Array.isArray(table.columns)) {
      return [];
    }
    
    return table.columns.filter(column => {
      // Check if column should be excluded
      const fullColumnName = `${table.schema}.${table.name}.${column.name}`;
      const shouldExclude = this.config.excludedColumns?.some(
        excludedColumn => {
          if (excludedColumn.includes('.')) {
            // Format: "table.column" or "schema.table.column"
            const parts = excludedColumn.toLowerCase().split('.');
            if (parts.length === 2) {
              return (
                parts[0].toLowerCase() === table.name.toLowerCase() && 
                parts[1].toLowerCase() === column.name.toLowerCase()
              );
            } else if (parts.length === 3) {
              return (
                parts[0].toLowerCase() === table.schema.toLowerCase() &&
                parts[1].toLowerCase() === table.name.toLowerCase() && 
                parts[2].toLowerCase() === column.name.toLowerCase()
              );
            }
          } else if (excludedColumn.startsWith('*.')) {
            // Format: "*.column" (exclude from all tables)
            const columnPattern = excludedColumn.substring(2).toLowerCase();
            return column.name.toLowerCase() === columnPattern;
          }
          return false;
        }
      );
      
      if (shouldExclude) {
        auditLog.excludedColumns.push(fullColumnName);
        return false;
      }
      
      // Check if column should be masked (sensitive data)
      const isSensitive = this.config.sensitiveColumnPatterns?.some(
        pattern => pattern.test(column.name.toLowerCase())
      );
      
      if (isSensitive) {
        auditLog.maskedColumns.push(fullColumnName);
        // We don't exclude sensitive columns, but mask their type
        column.type = 'sensitive_data';
      }
      
      return true;
    });
  }
  
  /**
   * Filters relations from the schema
   * @param relations Relations to filter
   * @param filteredTables Tables that passed filtering
   * @param auditLog Audit log to update
   * @returns Filtered relations
   */
  private filterRelations(relations: Relation[], filteredTables: Table[], auditLog: SchemaFilterAuditLog): Relation[] {
    if (!relations || !Array.isArray(relations)) {
      return [];
    }
    
    // Only include relations between tables that are included in the filtered schema
    const tableNames = new Set(filteredTables.map(table => `${table.schema}.${table.name}`.toLowerCase()));
    
    return relations.filter(relation => {
      const fromTableFull = relation.fromTable.toLowerCase();
      const toTableFull = relation.toTable.toLowerCase();
      
      return tableNames.has(fromTableFull) && tableNames.has(toTableFull);
    });
  }
  
  /**
   * Logs filtering activity for auditing purposes
   * @param auditLog Audit log entry
   */
  private logFilteringActivity(auditLog: SchemaFilterAuditLog): void {
    console.log('[SCHEMA_FILTER_AUDIT]', JSON.stringify({
      timestamp: auditLog.timestamp,
      connectionId: auditLog.connectionId,
      userId: auditLog.userId || 'unknown',
      purpose: auditLog.purpose,
      originalSize: auditLog.originalSchemaSize,
      filteredSize: auditLog.filteredSchemaSize,
      excludedTablesCount: auditLog.excludedTables.length,
      excludedColumnsCount: auditLog.excludedColumns.length,
      maskedColumnsCount: auditLog.maskedColumns.length,
    }));
  }
}