import { NextResponse } from 'next/server';
import { Connection, DatabaseSchema, Table, Relation, StoredProcedure } from '@/lib/types';
import sql from 'mssql';

export async function POST(request: Request) {
  try {
    const connection: Connection = await request.json();
    
    if (!connection) {
      return NextResponse.json({ error: 'No connection data provided' }, { status: 400 });
    }

    if (connection.type !== 'sqlserver') {
      return NextResponse.json({ error: 'This endpoint is only for SQL Server' }, { status: 400 });
    }

    console.log('Fetching SQL Server schema for:', {
      host: connection.host,
      port: connection.port,
      database: connection.database,
      user: connection.user
    });

    try {
      const schema = await getSqlServerSchemaSimple(connection);
      console.log(`SQL Server schema obtained: ${schema.tables.length} tables, ${schema.relations.length} relations, ${schema.procedures.length} procedures`);
      return NextResponse.json(schema);
    } catch (sqlError: any) {
      console.error('SQL Server error:', sqlError);
      return NextResponse.json({ 
        error: 'SQL Server error', 
        message: sqlError.message,
        code: sqlError.code,
        state: sqlError.state,
        number: sqlError.number
      }, { status: 500 });
    }
  } catch (error: any) {
    console.error('Error in SQL Server schema endpoint:', error);
    return NextResponse.json({ 
      error: 'Failed to fetch SQL Server schema',
      message: error.message
    }, { status: 500 });
  }
}

async function getSqlServerSchemaSimple(connection: Connection): Promise<DatabaseSchema> {
  // Configuración mejorada para SQL Server
  // Verificar si el host incluye una instancia nombrada (formato: server\instance)
  let serverName = connection.host;
  let instanceName: string | undefined = undefined;
  
  if (serverName.includes('\\')) {
    const parts = serverName.split('\\');
    serverName = parts[0];
    instanceName = parts[1];
    console.log(`Detected named instance: Server=${serverName}, Instance=${instanceName}`);
  }

  const config: sql.config = {
    server: serverName,
    // Usar el puerto especificado o el predeterminado (1433) si no se proporciona
    port: connection.port || 1433,
    user: connection.user,
    password: connection.password || '',
    database: connection.database,
    connectionTimeout: 30000,
    requestTimeout: 30000,
    options: {
      trustServerCertificate: true,
      encrypt: false,
      enableArithAbort: true,
      connectTimeout: 30000,
      instanceName: instanceName // Usar la instancia nombrada si se detectó
    },
    pool: {
      max: 1,
      min: 0,
      idleTimeoutMillis: 30000
    }
  };

  let pool: sql.ConnectionPool | null = null;

  try {
    console.log('Creating SQL Server connection pool...');
    pool = new sql.ConnectionPool(config);
    
    // Agregar listeners para debugging
    pool.on('error', err => {
      console.error('SQL Server Pool Error:', err);
    });

    console.log('Connecting to SQL Server...');
    await pool.connect();
    console.log('Connected to SQL Server successfully');
    
    // 1. Obtener tablas (simplificado)
    const tablesQuery = `
      SELECT TOP 100
        s.name AS schema_name,
        t.name AS table_name
      FROM 
        sys.tables t
      JOIN 
        sys.schemas s ON t.schema_id = s.schema_id
      WHERE
        s.name != 'sys'
      ORDER BY 
        s.name, t.name;
    `;
    
    console.log('Executing tables query...');
    const request = pool.request();
    const tablesResult = await request.query(tablesQuery);
    console.log(`Found ${tablesResult.recordset.length} tables`);
    
    // Crear tablas con columnas
    const tables: Table[] = [];
    const tableMap = new Map<string, Table>();
    
    for (const row of tablesResult.recordset) {
      const table: Table = {
        name: row.table_name,
        schema: row.schema_name,
        columns: []
      };
      tables.push(table);
      tableMap.set(`${row.schema_name}.${row.table_name}`, table);
    }
    
    // 2. Obtener columnas para todas las tablas de una vez (más eficiente)
    if (tables.length > 0) {
      const columnsQuery = `
        SELECT 
          s.name AS schema_name,
          t.name AS table_name,
          c.name AS column_name,
          ty.name AS data_type,
          c.is_nullable,
          CASE WHEN ic.column_id IS NOT NULL THEN 1 ELSE 0 END AS is_primary_key
        FROM 
          sys.columns c
        JOIN 
          sys.tables t ON c.object_id = t.object_id
        JOIN 
          sys.schemas s ON t.schema_id = s.schema_id
        JOIN 
          sys.types ty ON c.user_type_id = ty.user_type_id
        LEFT JOIN (
          SELECT 
            ic2.object_id,
            ic2.column_id
          FROM 
            sys.indexes i
          JOIN 
            sys.index_columns ic2 ON i.object_id = ic2.object_id AND i.index_id = ic2.index_id
          WHERE 
            i.is_primary_key = 1
        ) ic ON c.object_id = ic.object_id AND c.column_id = ic.column_id
        WHERE 
          s.name IN (${tables.map(t => `'${t.schema}'`).join(',')})
        ORDER BY 
          s.name, t.name, c.column_id;
      `;
      
      try {
        console.log('Executing columns query...');
        const columnsRequest = pool.request();
        const columnsResult = await columnsRequest.query(columnsQuery);
        console.log(`Found ${columnsResult.recordset.length} columns`);
        
        // Asignar columnas a sus tablas
        columnsResult.recordset.forEach(col => {
          const tableKey = `${col.schema_name}.${col.table_name}`;
          const table = tableMap.get(tableKey);
          if (table) {
            table.columns.push({
              name: col.column_name,
              type: col.data_type,
              isPrimaryKey: col.is_primary_key === 1,
              isForeignKey: false // Simplificado
            });
          }
        });
      } catch (columnsError) {
        console.warn('Error fetching columns:', columnsError);
      }
    }
    
    // 3. Obtener relaciones (simplificado)
    const relations: Relation[] = [];
    try {
      const relationsQuery = `
        SELECT TOP 100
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
      
      console.log('Executing relations query...');
      const relationsRequest = pool.request();
      const relationsResult = await relationsRequest.query(relationsQuery);
      console.log(`Found ${relationsResult.recordset.length} relations`);
      
      relationsResult.recordset.forEach(row => {
        relations.push({
          fromTable: row.from_table,
          fromColumn: row.from_column,
          toTable: row.to_table,
          toColumn: row.to_column
        });
        
        // Marcar columnas como foreign keys
        const fromTableKey = `${row.schema_name}.${row.from_table}`;
        const fromTable = tableMap.get(fromTableKey);
        if (fromTable) {
          const column = fromTable.columns.find(c => c.name === row.from_column);
          if (column) {
            column.isForeignKey = true;
          }
        }
      });
    } catch (relationsError) {
      console.warn('Error fetching relations (non-critical):', relationsError);
    }
    
    // 4. Obtener procedimientos (simplificado)
    const procedures: StoredProcedure[] = [];
    try {
      const proceduresQuery = `
        SELECT TOP 100
          SCHEMA_NAME(schema_id) AS schema_name,
          name AS procedure_name
        FROM 
          sys.procedures
        WHERE 
          is_ms_shipped = 0
        ORDER BY 
          SCHEMA_NAME(schema_id), name;
      `;
      
      console.log('Executing procedures query...');
      const proceduresRequest = pool.request();
      const proceduresResult = await proceduresRequest.query(proceduresQuery);
      console.log(`Found ${proceduresResult.recordset.length} procedures`);
      
      proceduresResult.recordset.forEach(row => {
        procedures.push({
          name: row.procedure_name,
          schema: row.schema_name,
          sourceCode: '',
          createDate: undefined,
          modifyDate: undefined
        });
      });
    } catch (proceduresError) {
      console.warn('Error fetching procedures (non-critical):', proceduresError);
    }
    
    return {
      tables,
      relations,
      procedures
    };
  } catch (error) {
    console.error('Error in getSqlServerSchemaSimple:', error);
    throw error;
  } finally {
    if (pool) {
      console.log('Closing SQL Server connection...');
      try {
        await pool.close();
        console.log('SQL Server connection closed');
      } catch (closeError) {
        console.warn('Error closing pool:', closeError);
      }
    }
  }
}