import type { Table, StoredProcedure, Relation } from './types';
import type { Connection } from './types';

// Mantener los datos simulados como fallback
export const mockTables: Table[] = [
  {
    name: 'users',
    schema: 'public',
    columns: [
      { name: 'id', type: 'uuid', isPrimaryKey: true },
      { name: 'username', type: 'varchar(50)' },
      { name: 'email', type: 'varchar(255)' },
      { name: 'created_at', type: 'timestamp' },
    ],
  },
  {
    name: 'posts',
    schema: 'public',
    columns: [
      { name: 'id', type: 'uuid', isPrimaryKey: true },
      { name: 'user_id', type: 'uuid', isForeignKey: true },
      { name: 'title', type: 'varchar(255)' },
      { name: 'content', type: 'text' },
      { name: 'published_at', type: 'timestamp' },
    ],
  },
  {
    name: 'comments',
    schema: 'public',
    columns: [
      { name: 'id', type: 'uuid', isPrimaryKey: true },
      { name: 'post_id', type: 'uuid', isForeignKey: true },
      { name: 'user_id', type: 'uuid', isForeignKey: true },
      { name: 'comment', type: 'text' },
      { name: 'created_at', type: 'timestamp' },
    ],
  },
  {
    name: 'products',
    schema: 'inventory',
    columns: [
        { name: 'product_id', type: 'serial', isPrimaryKey: true },
        { name: 'name', type: 'varchar(100)'},
        { name: 'price', type: 'decimal(10, 2)'},
    ]
  },
  {
    name: 'orders',
    schema: 'sales',
    columns: [
        { name: 'order_id', type: 'serial', isPrimaryKey: true },
        { name: 'user_id', type: 'uuid', isForeignKey: true },
        { name: 'order_date', type: 'date' },
    ]
  }
];

export const mockRelations: Relation[] = [
    { fromTable: 'posts', fromColumn: 'user_id', toTable: 'users', toColumn: 'id' },
    { fromTable: 'comments', fromColumn: 'post_id', toTable: 'posts', toColumn: 'id' },
    { fromTable: 'comments', fromColumn: 'user_id', toTable: 'users', toColumn: 'id' },
    { fromTable: 'orders', fromColumn: 'user_id', toTable: 'users', toColumn: 'id' },
];

export const mockStoredProcedures: StoredProcedure[] = [
    { name: 'get_user_posts', schema: 'public' },
    { name: 'add_new_user', schema: 'public' },
    { name: 'update_product_price', schema: 'inventory' },
    { name: 'get_monthly_sales', schema: 'sales' },
];

// Nueva función para obtener datos reales
export async function getTablesFromDatabase(connection: Connection): Promise<Table[]> {
  try {
    const response = await fetch('/api/tables', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(connection),
    });

    if (!response.ok) {
      throw new Error('Error al obtener tablas');
    }

    return await response.json();
  } catch (error) {
    console.error('Error fetching tables:', error);
    // Fallback a datos simulados en caso de error
    return mockTables;
  }
}

// Función para obtener relaciones (más compleja, requiere análisis de FK)
export async function getRelationsFromDatabase(connection: Connection): Promise<Relation[]> {
  // Implementar lógica similar para obtener relaciones reales
  // Por ahora, retornar simuladas
  return mockRelations;
}
