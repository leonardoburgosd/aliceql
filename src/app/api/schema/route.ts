import { NextResponse } from 'next/server';
import { Connection, DatabaseSchema } from '@/lib/types';
import { Client } from 'pg';
import sql from 'mssql';

export async function POST(request: Request) {
  try {
    const connection: Connection = await request.json();

    if (!connection) {
      return NextResponse.json({ error: 'No connection data provided' }, { status: 400 });
    }

    let schema: DatabaseSchema = {
      tables: [],
      relations: [],
      procedures: []
    };

    if (connection.type === 'postgresql') {
      schema = await getPostgresSchema(connection);
    } else if (connection.type === 'sqlserver') {
      schema = await getSqlServerSchema(connection);
    } else {
      return NextResponse.json({ error: 'Unsupported database type' }, { status: 400 });
    }

    return NextResponse.json(schema);
  } catch (error) {
    console.error('Error fetching schema:', error);
    return NextResponse.json({ error: 'Failed to fetch database schema' }, { status: 500 });
  }
}

async function getPostgresSchema(connection: Connection): Promise<DatabaseSchema> {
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

    const tables = Array.from(tablesMap.values());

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

    const relations = relationsResult.rows.map(row => ({
      fromTable: row.from_table,
      fromColumn: row.from_column,
      toTable: row.to_table,
      toColumn: row.to_column
    }));

    // Obtener procedimientos almacenados
    const proceduresQuery = `
      SELECT 
        n.nspname as schema,
        p.proname as name,
        pg_get_function_arguments(p.oid) as arguments,
        pg_get_function_result(p.oid) as return_type,
        p.prosrc as source_code,
        p.proargnames as arg_names,
        p.procost as cost
      FROM 
        pg_proc p
      JOIN 
        pg_namespace n ON p.pronamespace = n.oid
      WHERE 
        n.nspname NOT IN ('pg_catalog', 'information_schema')
      ORDER BY 
        n.nspname, p.proname;
    `;

    const proceduresResult = await client.query(proceduresQuery);

    const procedures = proceduresResult.rows.map(row => ({
      name: row.name,
      schema: row.schema,
      arguments: row.arguments,
      returnType: row.return_type,
      sourceCode: row.source_code
    }));

    return {
      tables,
      relations,
      procedures
    };
  } finally {
    await client.end();
  }
}

async function getSqlServerSchema(connection: Connection): Promise<DatabaseSchema> {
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

    const tables = Array.from(tablesMap.values());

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

    const relationsRequest = pool.request();
    const relationsResult = await relationsRequest.query(relationsQuery);

    const relations = relationsResult.recordset.map(row => ({
      fromTable: row.from_table,
      fromColumn: row.from_column,
      toTable: row.to_table,
      toColumn: row.to_column
    }));

    // Obtener procedimientos almacenados
    const proceduresQuery = `
      SELECT 
        s.name AS schema_name,
        p.name AS procedure_name,
        OBJECT_DEFINITION(p.object_id) AS source_code,
        p.create_date,
        p.modify_date
      FROM 
        sys.procedures p
      JOIN 
        sys.schemas s ON p.schema_id = s.schema_id
      ORDER BY 
        s.name, p.name;
    `;

    const proceduresRequest = pool.request();
    const proceduresResult = await proceduresRequest.query(proceduresQuery);

    const procedures = proceduresResult.recordset.map(row => ({
      name: row.procedure_name,
      schema: row.schema_name,
      sourceCode: row.source_code,
      createDate: row.create_date,
      modifyDate: row.modify_date
    }));

    return {
      tables,
      relations,
      procedures
    };
  } finally {
    if (pool) {
      await pool.close();
    }
  }
}