import type { SqlDialect } from './dialects';

export type ColumnKind = 'int' | 'text' | 'bool' | 'timestamp' | 'date' | 'decimal' | 'uuid';

export interface CatalogColumn {
  readonly name: string;
  readonly kind: ColumnKind;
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
  readonly columns: readonly CatalogColumn[];
}

export const SCHEMA_TABLES: readonly CatalogTable[] = [
  {
    schema: 'dbo',
    name: 'Customer',
    columns: [
      { name: 'id', kind: 'int', nullable: false, primaryKey: true },
      { name: 'customer_name', kind: 'text', nullable: false },
      { name: 'email', kind: 'text', nullable: true, unique: true },
      { name: 'category_id', kind: 'int', nullable: false, foreignKey: { table: 'dbo.Category', column: 'id' } },
      { name: 'is_active', kind: 'bool', nullable: false },
      { name: 'created_at', kind: 'timestamp', nullable: false },
      { name: 'updated_at', kind: 'timestamp', nullable: true },
    ],
  },
  {
    schema: 'dbo',
    name: 'Category',
    columns: [
      { name: 'id', kind: 'int', nullable: false, primaryKey: true },
      { name: 'category_name', kind: 'text', nullable: false },
      { name: 'parent_id', kind: 'int', nullable: true, foreignKey: { table: 'dbo.Category', column: 'id' } },
      { name: 'created_at', kind: 'timestamp', nullable: false },
    ],
  },
  {
    schema: 'dbo',
    name: 'Order',
    columns: [
      { name: 'order_id', kind: 'int', nullable: false, primaryKey: true },
      { name: 'customer_id', kind: 'int', nullable: false, foreignKey: { table: 'dbo.Customer', column: 'id' } },
      { name: 'order_date', kind: 'date', nullable: false },
      { name: 'status', kind: 'text', nullable: false },
      { name: 'total_amount', kind: 'decimal', nullable: false },
      { name: 'shipped_at', kind: 'timestamp', nullable: true },
      { name: 'notes', kind: 'text', nullable: true },
    ],
  },
  {
    schema: 'dbo',
    name: 'OrderItem',
    columns: [
      { name: 'id', kind: 'int', nullable: false, primaryKey: true },
      { name: 'order_id', kind: 'int', nullable: false, foreignKey: { table: 'dbo.Order', column: 'order_id' } },
      { name: 'supplier_id', kind: 'int', nullable: false, foreignKey: { table: 'dbo.Supplies', column: 'supply_id' } },
      { name: 'product_name', kind: 'text', nullable: false },
      { name: 'quantity', kind: 'int', nullable: false },
      { name: 'unit_price', kind: 'decimal', nullable: false },
    ],
  },
  {
    schema: 'dbo',
    name: 'Supplies',
    columns: [
      { name: 'supply_id', kind: 'int', nullable: false, primaryKey: true },
      { name: 'supply_name', kind: 'text', nullable: false },
      { name: 'stock_count', kind: 'int', nullable: false },
      { name: 'reorder_level', kind: 'int', nullable: false },
      { name: 'unit_cost', kind: 'decimal', nullable: false },
      { name: 'updated_at', kind: 'timestamp', nullable: false },
    ],
  },
];

const TYPE_LABELS: Readonly<Record<SqlDialect, Readonly<Record<ColumnKind, string>>>> = {
  postgresql: {
    int: 'integer',
    text: 'varchar',
    bool: 'boolean',
    timestamp: 'timestamptz',
    date: 'date',
    decimal: 'numeric(12,2)',
    uuid: 'uuid',
  },
  sqlserver: {
    int: 'INT',
    text: 'NVARCHAR',
    bool: 'BIT',
    timestamp: 'DATETIME2',
    date: 'DATE',
    decimal: 'DECIMAL(12,2)',
    uuid: 'UNIQUEIDENTIFIER',
  },
};

export function columnTypeLabel(kind: ColumnKind, dialect: SqlDialect): string {
  return TYPE_LABELS[dialect][kind];
}

export function tableIdentifier(table: CatalogTable): string {
  return `${table.schema}.${table.name}`;
}

export function findTable(identifier: string): CatalogTable | undefined {
  const normalized = identifier.trim().toLowerCase();

  return SCHEMA_TABLES.find((table) => {
    const fullName = tableIdentifier(table).toLowerCase();
    return fullName === normalized || table.name.toLowerCase() === normalized;
  });
}

export function findColumn(table: CatalogTable | undefined, name: string): CatalogColumn | undefined {
  if (!table) {
    return undefined;
  }

  const normalized = name.toLowerCase();
  return table.columns.find((column) => column.name.toLowerCase() === normalized);
}

export function findColumnOwner(name: string): { table: CatalogTable; column: CatalogColumn } | undefined {
  const normalized = name.toLowerCase();

  for (const table of SCHEMA_TABLES) {
    const column = table.columns.find((item) => item.name.toLowerCase() === normalized);
    if (column) {
      return { table, column };
    }
  }

  return undefined;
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
