import { NextResponse } from 'next/server';
import { Connection, Relation } from '@/lib/types';
import { Client } from 'pg';
import sql from 'mssql';

export async function POST(request: Request) {
  try {
    const connection: Connection = await request.json();
    
    if (!connection) {
      return NextResponse.json({ error: 'No connection data provided' }, { status: 400 });
    }

    let relations: Relation[] = [];

    if (connection.type === 'postgresql') {
      relations = await getPostgresRelations(connection);
    } else if (connection.type === 'sqlserver') {
      relations = await getSqlServerRelations(connection);
    } else {
      return NextResponse.json({ error: 'Unsupported database type' }, { status: 400 });
    }

    return NextResponse.json(relations);
  } catch (error) {
    console.error('Error fetching relations:', error);
    return NextResponse.json({ error: 'Failed to fetch database relations' }, { status: 500 });
  }
}

async function getPostgresRelations(connection: Connection): Promise<Relation[]> {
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
    
    // Obtener relaciones
    const relationsQuery = `
      SELECT
        tc.table_schema as schema,
        tc.constraint_name,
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
    
    const relationsResult = await client.query(relationsQuery);
    
    return relationsResult.rows.map(row => ({
      fromTable: row.from_table,
      fromColumn: row.from_column,
      toTable: row.to_table,
      toColumn: row.to_column
    }));
  } finally {
    await client.end();
  }
}

async function getSqlServerRelations(connection: Connection): Promise<Relation[]> {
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
    
    // Obtener relaciones
    const relationsQuery = `
      SELECT 
        OBJECT_SCHEMA_NAME(f.parent_object_id) AS schema_name,
        OBJECT_NAME(f.parent_object_id) AS from_table,
        COL_NAME(fc.parent_object_id, fc.parent_column_id) AS from_column,
        OBJECT_NAME(f.referenced_object_id) AS to_table,
        COL_NAME(fc.referenced_object_id, fc.referenced_column_id) AS to_column
      FROM 
        sys.foreign_keys f
      JOIN 
        sys.foreign_key_columns fc ON f.object_id = fc.constraint_object_id
      ORDER BY 
        schema_name, from_table;
    `;
    
    const request = pool.request();
    const relationsResult = await request.query(relationsQuery);
    
    return relationsResult.recordset.map(row => ({
      fromTable: row.from_table,
      fromColumn: row.from_column,
      toTable: row.to_table,
      toColumn: row.to_column
    }));
  } finally {
    if (pool) {
      await pool.close();
    }
  }
}