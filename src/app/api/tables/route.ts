import { NextResponse } from 'next/server';
import { Connection, Table } from '@/lib/types';
import { Client } from 'pg';
import sql from 'mssql';

export async function POST(request: Request) {
  try {
    const connection: Connection = await request.json();
    
    if (!connection) {
      return NextResponse.json({ error: 'No connection data provided' }, { status: 400 });
    }

    let tables: Table[] = [];

    if (connection.type === 'postgresql') {
      tables = await getPostgresTables(connection);
    } else if (connection.type === 'sqlserver') {
      tables = await getSqlServerTables(connection);
    } else {
      return NextResponse.json({ error: 'Unsupported database type' }, { status: 400 });
    }

    return NextResponse.json(tables);
  } catch (error) {
    console.error('Error fetching tables:', error);
    return NextResponse.json({ error: 'Failed to fetch database tables' }, { status: 500 });
  }
}

async function getPostgresTables(connection: Connection): Promise<Table[]> {
  const client = new Client({
    host: connection.host,
    port: connection.port,
    user: connection.user,
    password: connection.password || '', // Usar la contraseña proporcionada
    database: connection.database,
    ssl: false // Configura según sea necesario
  });

  try {
    await client.connect();
    
    // Obtener tablas y columnas
    const tablesQuery = `
      SELECT 
        t.table_schema as schema,
        t.table_name as name,
        c.column_name,
        c.data_type,
        c.is_nullable,
        CASE WHEN pk.constraint_name IS NOT NULL THEN true ELSE false END as is_primary_key,
        CASE WHEN fk.constraint_name IS NOT NULL THEN true ELSE false END as is_foreign_key
      FROM 
        information_schema.tables t
      JOIN 
        information_schema.columns c ON t.table_schema = c.table_schema AND t.table_name = c.table_name
      LEFT JOIN (
        SELECT 
          tc.constraint_name, 
          tc.table_schema, 
          tc.table_name, 
          kcu.column_name
        FROM 
          information_schema.table_constraints tc
        JOIN 
          information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
        WHERE 
          tc.constraint_type = 'PRIMARY KEY'
      ) pk ON t.table_schema = pk.table_schema AND t.table_name = pk.table_name AND c.column_name = pk.column_name
      LEFT JOIN (
        SELECT 
          tc.constraint_name, 
          tc.table_schema, 
          tc.table_name, 
          kcu.column_name
        FROM 
          information_schema.table_constraints tc
        JOIN 
          information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
        WHERE 
          tc.constraint_type = 'FOREIGN KEY'
      ) fk ON t.table_schema = fk.table_schema AND t.table_name = fk.table_name AND c.column_name = fk.column_name
      WHERE 
        t.table_schema NOT IN ('pg_catalog', 'information_schema')
        AND t.table_type = 'BASE TABLE'
      ORDER BY 
        t.table_schema, t.table_name, c.ordinal_position;
    `;
    
    const tablesResult = await client.query(tablesQuery);
    
    // Procesar resultados para agrupar columnas por tabla
    const tablesMap = new Map();
    
    tablesResult.rows.forEach(row => {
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
    
    return Array.from(tablesMap.values());
  } finally {
    await client.end();
  }
}

async function getSqlServerTables(connection: Connection): Promise<Table[]> {
  const config: sql.config = {
    server: connection.host,
    port: connection.port,
    user: connection.user,
    password: connection.password || '',
    database: connection.database,
    connectionTimeout: 15000,
    requestTimeout: 15000,
    options: {
      trustServerCertificate: true,
      encrypt: false,
      enableArithAbort: true
    },
    pool: {
      max: 1,
      min: 0,
      idleTimeoutMillis: 30000
    }
  };

  let pool: sql.ConnectionPool | null = null;

  try {
    pool = new sql.ConnectionPool(config);
    await pool.connect();
    
    // Obtener tablas y columnas
    const tablesQuery = `
      SELECT 
        s.name AS schema_name,
        t.name AS table_name,
        c.name AS column_name,
        ty.name AS data_type,
        c.is_nullable,
        CASE WHEN pk.column_id IS NOT NULL THEN 1 ELSE 0 END AS is_primary_key,
        CASE WHEN fk.parent_column_id IS NOT NULL THEN 1 ELSE 0 END AS is_foreign_key
      FROM 
        sys.tables t
      JOIN 
        sys.schemas s ON t.schema_id = s.schema_id
      JOIN 
        sys.columns c ON t.object_id = c.object_id
      JOIN 
        sys.types ty ON c.user_type_id = ty.user_type_id
      LEFT JOIN (
        SELECT 
          ic.object_id,
          ic.column_id
        FROM 
          sys.index_columns ic
        JOIN 
          sys.indexes i ON ic.object_id = i.object_id AND ic.index_id = i.index_id
        WHERE 
          i.is_primary_key = 1
      ) pk ON t.object_id = pk.object_id AND c.column_id = pk.column_id
      LEFT JOIN (
        SELECT 
          fkc.parent_object_id,
          fkc.parent_column_id
        FROM 
          sys.foreign_key_columns fkc
      ) fk ON t.object_id = fk.parent_object_id AND c.column_id = fk.parent_column_id
      ORDER BY 
        s.name, t.name, c.column_id;
    `;
    
    const request = pool.request();
    const tablesResult = await request.query(tablesQuery);
    
    // Procesar resultados para agrupar columnas por tabla
    const tablesMap = new Map();
    
    tablesResult.recordset.forEach(row => {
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
        isForeignKey: row.is_foreign_key === 1
      });
    });
    
    return Array.from(tablesMap.values());
  } finally {
    if (pool) {
      await pool.close();
    }
  }
}