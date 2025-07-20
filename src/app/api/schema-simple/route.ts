import { NextResponse } from 'next/server';
import { Connection, DatabaseSchema } from '@/lib/types';
import { executePostgresQuery, executeSqlServerQuery } from '@/lib/database-connections';

export async function POST(request: Request) {
  try {
    const connection: Connection = await request.json();
    
    if (!connection) {
      return NextResponse.json({ error: 'No connection data provided' }, { status: 400 });
    }

    console.log('Getting schema for:', {
      type: connection.type,
      host: connection.host,
      database: connection.database
    });

    let schema: DatabaseSchema = {
      tables: [],
      relations: [],
      procedures: []
    };

    if (connection.type === 'postgresql') {
      schema = await getPostgresSchemaSimple(connection);
    } else if (connection.type === 'sqlserver') {
      schema = await getSqlServerSchemaSimple(connection);
    } else {
      return NextResponse.json({ error: 'Unsupported database type' }, { status: 400 });
    }

    console.log('Schema obtained:', {
      tables: schema.tables.length,
      relations: schema.relations.length,
      procedures: schema.procedures.length
    });

    return NextResponse.json(schema);
  } catch (error: any) {
    console.error('Error fetching schema:', error);
    return NextResponse.json({ 
      error: 'Failed to fetch database schema',
      message: error.message || 'Unknown error'
    }, { status: 500 });
  }
}

async function getPostgresSchemaSimple(connection: Connection): Promise<DatabaseSchema> {
  // Consulta mejorada para obtener tablas con información de foreign keys
  const tablesQuery = `
    SELECT 
      t.table_schema as schema,
      t.table_name as name,
      c.column_name,
      c.data_type,
      CASE 
        WHEN pk.column_name IS NOT NULL THEN true 
        ELSE false 
      END as is_primary_key,
      CASE 
        WHEN fk.column_name IS NOT NULL THEN true 
        ELSE false 
      END as is_foreign_key
    FROM 
      information_schema.tables t
    JOIN 
      information_schema.columns c ON t.table_schema = c.table_schema AND t.table_name = c.table_name
    LEFT JOIN (
      -- Subquery para primary keys
      SELECT 
        kcu.table_schema,
        kcu.table_name,
        kcu.column_name
      FROM 
        information_schema.table_constraints tc
      JOIN 
        information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      WHERE 
        tc.constraint_type = 'PRIMARY KEY'
    ) pk ON c.table_schema = pk.table_schema AND c.table_name = pk.table_name AND c.column_name = pk.column_name
    LEFT JOIN (
      -- Subquery para foreign keys
      SELECT 
        kcu.table_schema,
        kcu.table_name,
        kcu.column_name
      FROM 
        information_schema.table_constraints tc
      JOIN 
        information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      WHERE 
        tc.constraint_type = 'FOREIGN KEY'
    ) fk ON c.table_schema = fk.table_schema AND c.table_name = fk.table_name AND c.column_name = fk.column_name
    WHERE 
      t.table_schema NOT IN ('pg_catalog', 'information_schema')
      AND t.table_type = 'BASE TABLE'
    ORDER BY 
      t.table_schema, t.table_name, c.ordinal_position
    LIMIT 500;
  `;
  
  try {
    const result = await executePostgresQuery(connection, tablesQuery);
    
    // Procesar resultados para agrupar columnas por tabla
    const tablesMap = new Map();
    
    result.rows.forEach((row: any) => {
      const tableKey = `${row.schema}.${row.name}`;
      
      if (!tablesMap.has(tableKey)) {
        tablesMap.set(tableKey, {
          name: row.name,
          schema: row.schema,
          columns: []
        });
      }
      
      tablesMap.get(tableKey).columns.push({
        name: row.column_name,
        type: row.data_type,
        isPrimaryKey: row.is_primary_key,
        isForeignKey: row.is_foreign_key
      });
    });
    
    const tables = Array.from(tablesMap.values());
    
    // Obtener relaciones también
    const relationsQuery = `
      SELECT
        tc.table_name as from_table,
        kcu.column_name as from_column,
        ccu.table_name as to_table,
        ccu.column_name as to_column
      FROM 
        information_schema.table_constraints tc
      JOIN 
        information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      JOIN 
        information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
      WHERE 
        tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema NOT IN ('pg_catalog', 'information_schema');
    `;
    
    const relationsResult = await executePostgresQuery(connection, relationsQuery);
    const relations = relationsResult.rows.map((row: any) => ({
      fromTable: row.from_table,
      fromColumn: row.from_column,
      toTable: row.to_table,
      toColumn: row.to_column
    }));

    return {
      tables,
      relations,
      procedures: [] // Por simplicidad, no obtenemos procedimientos por ahora
    };
  } catch (error) {
    console.error('Error in getPostgresSchemaSimple:', error);
    throw error;
  }
}

async function getSqlServerSchemaSimple(connection: Connection): Promise<DatabaseSchema> {
  // Consulta simplificada para obtener tablas básicas
  const tablesQuery = `
    SELECT TOP 100
      s.name AS schema_name,
      t.name AS table_name,
      c.name AS column_name,
      ty.name AS data_type,
      CASE WHEN c.name = 'id' OR c.name LIKE '%_id' OR c.name LIKE '%Id' THEN 1 ELSE 0 END AS is_primary_key
    FROM 
      sys.tables t
    JOIN 
      sys.schemas s ON t.schema_id = s.schema_id
    JOIN 
      sys.columns c ON t.object_id = c.object_id
    JOIN 
      sys.types ty ON c.user_type_id = ty.user_type_id
    WHERE
      s.name NOT IN ('sys', 'INFORMATION_SCHEMA')
    ORDER BY 
      s.name, t.name, c.column_id;
  `;
  
  try {
    const result = await executeSqlServerQuery(connection, tablesQuery);
    
    // Procesar resultados para agrupar columnas por tabla
    const tablesMap = new Map();
    
    result.rows.forEach((row: any) => {
      const tableKey = `${row.schema_name}.${row.table_name}`;
      
      if (!tablesMap.has(tableKey)) {
        tablesMap.set(tableKey, {
          name: row.table_name,
          schema: row.schema_name,
          columns: []
        });
      }
      
      tablesMap.get(tableKey).columns.push({
        name: row.column_name,
        type: row.data_type,
        isPrimaryKey: row.is_primary_key === 1,
        isForeignKey: false
      });
    });
    
    const tables = Array.from(tablesMap.values());
    
    return {
      tables,
      relations: [], // Por simplicidad, no obtenemos relaciones por ahora
      procedures: [] // Por simplicidad, no obtenemos procedimientos por ahora
    };
  } catch (error) {
    console.error('Error in getSqlServerSchemaSimple:', error);
    throw error;
  }
}