import type { SqlDialect } from './dialects';
import type { SchemaInfo, TableInfo } from '../../../types/database';

export type ColumnKind = 'int' | 'text' | 'bool' | 'timestamp' | 'date' | 'decimal' | 'uuid' | 'other';

export interface CatalogColumn {
  readonly name: string;
  readonly kind: ColumnKind;
  readonly dataType: string; // tipo de dato original
  readonly nullable: boolean;
  readonly primaryKey?: boolean;
  readonly unique?: boolean;
  readonly foreignKey?: {
    readonly table: string;
    readonly column: string;
  };
}

export interface CatalogTable {
  readonly schema: string;
  readonly name: string;
  readonly isView: boolean;
  readonly columns: readonly CatalogColumn[];
}

export interface CatalogProcedure {
  readonly schema: string;
  readonly name: string;
  readonly routineType: string;
}

// Función para mapear tipos de datos de la BD a ColumnKind
function mapDataTypeToKind(dataType: string): ColumnKind {
  const normalized = dataType.toLowerCase();
  
  // Tipos enteros
  if (/^(int|integer|bigint|smallint|tinyint|number|serial|bigserial)/.test(normalized)) {
    return 'int';
  }
  
  // Tipos de texto
  if (/^(varchar|nvarchar|char|nchar|text|ntext|string)/.test(normalized)) {
    return 'text';
  }
  
  // Tipos booleanos
  if (/^(bool|boolean|bit)/.test(normalized)) {
    return 'bool';
  }
  
  // Tipos timestamp/datetime
  if (/^(timestamp|datetime|datetime2|datetimeoffset|timestamptz)/.test(normalized)) {
    return 'timestamp';
  }
  
  // Tipos de fecha
  if (/^(date)/.test(normalized)) {
    return 'date';
  }
  
  // Tipos numéricos/decimales
  if (/^(decimal|numeric|float|double|real|money|smallmoney)/.test(normalized)) {
    return 'decimal';
  }
  
  // UUID
  if (/^(uuid|uniqueidentifier|guid)/.test(normalized)) {
    return 'uuid';
  }
  
  return 'other';
}

// Convertir TableInfo a CatalogTable
function convertTableToCatalog(table: TableInfo): CatalogTable {
  return {
    schema: table.schema,
    name: table.name,
    isView: table.is_view,
    columns: table.columns.map((col): CatalogColumn => ({
      name: col.name,
      kind: mapDataTypeToKind(col.data_type),
      dataType: col.data_type,
      nullable: col.is_nullable,
      primaryKey: col.is_primary_key,
    })),
  };
}

// Clase para manejar el catálogo de esquemas de forma dinámica
export class SchemaCatalog {
  private tables: Map<string, CatalogTable> = new Map();
  private procedures: CatalogProcedure[] = [];

  constructor(schemas: SchemaInfo[]) {
    this.loadFromSchemas(schemas);
  }

  private loadFromSchemas(schemas: SchemaInfo[]): void {
    this.tables.clear();
    this.procedures = [];

    for (const schema of schemas) {
      // Agregar tablas y vistas
      for (const table of schema.tables) {
        const catalogTable = convertTableToCatalog(table);
        const key = `${catalogTable.schema}.${catalogTable.name}`.toLowerCase();
        this.tables.set(key, catalogTable);
        
        // También agregar solo por nombre de tabla para búsquedas rápidas
        const nameKey = catalogTable.name.toLowerCase();
        if (!this.tables.has(nameKey)) {
          this.tables.set(nameKey, catalogTable);
        }
      }

      // Agregar procedimientos almacenados
      for (const routine of schema.routines) {
        this.procedures.push({
          schema: routine.schema,
          name: routine.name,
          routineType: routine.routine_type,
        });
      }
    }
  }

  getAllTables(): CatalogTable[] {
    const seen = new Set<string>();
    const result: CatalogTable[] = [];
    
    for (const table of this.tables.values()) {
      const fullName = `${table.schema}.${table.name}`;
      if (!seen.has(fullName)) {
        seen.add(fullName);
        result.push(table);
      }
    }
    
    return result;
  }

  getAllProcedures(): CatalogProcedure[] {
    return this.procedures;
  }

  findTable(identifier: string): CatalogTable | undefined {
    const normalized = identifier.trim().toLowerCase();
    return this.tables.get(normalized);
  }

  findColumn(table: CatalogTable | undefined, name: string): CatalogColumn | undefined {
    if (!table) {
      return undefined;
    }

    const normalized = name.toLowerCase();
    return table.columns.find((column) => column.name.toLowerCase() === normalized);
  }

  findColumnOwner(name: string): { table: CatalogTable; column: CatalogColumn } | undefined {
    const normalized = name.toLowerCase();

    for (const table of this.getAllTables()) {
      const column = table.columns.find((item) => item.name.toLowerCase() === normalized);
      if (column) {
        return { table, column };
      }
    }

    return undefined;
  }

  getTablesInSchema(schemaName: string): CatalogTable[] {
    const normalized = schemaName.toLowerCase();
    return this.getAllTables().filter(t => t.schema.toLowerCase() === normalized);
  }
}

const TYPE_LABELS: Readonly<Record<SqlDialect, Readonly<Record<ColumnKind, string>>>> = {
  postgresql: {
    int: 'integer',
    text: 'varchar',
    bool: 'boolean',
    timestamp: 'timestamptz',
    date: 'date',
    decimal: 'numeric(12,2)',
    uuid: 'uuid',
    other: 'unknown',
  },
  sqlserver: {
    int: 'INT',
    text: 'NVARCHAR',
    bool: 'BIT',
    timestamp: 'DATETIME2',
    date: 'DATE',
    decimal: 'DECIMAL(12,2)',
    uuid: 'UNIQUEIDENTIFIER',
    other: 'SQL_VARIANT',
  },
};

export function columnTypeLabel(column: CatalogColumn, dialect: SqlDialect): string {
  // Preferir el tipo de dato original si está disponible
  if (column.dataType) {
    return column.dataType;
  }
  return TYPE_LABELS[dialect][column.kind];
}

export function tableIdentifier(table: CatalogTable): string {
  return `${table.schema}.${table.name}`;
}

export function columnFlags(column: CatalogColumn): string[] {
  const flags: string[] = [];

  if (column.primaryKey) {
    flags.push('PK');
  }
  if (column.foreignKey) {
    flags.push(`FK → ${column.foreignKey.table}.${column.foreignKey.column}`);
  }
  if (column.unique) {
    flags.push('UNIQUE');
  }
  if (!column.nullable) {
    flags.push('NOT NULL');
  }

  return flags;
}
