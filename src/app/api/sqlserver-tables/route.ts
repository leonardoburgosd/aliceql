import { NextResponse } from 'next/server';
import { Connection, Table } from '@/lib/types';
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

    console.log('Fetching SQL Server tables for:', {
      host: connection.host,
      port: connection.port,
      database: connection.database,
      user: connection.user
    });

    try {
      const tables = await getSqlServerTablesSimple(connection);
      console.log(`Found ${tables.length} tables in SQL Server`);
      return NextResponse.json(tables);
    } catch (sqlError: any) {
      console.error('SQL Server error:', sqlError);
      return NextResponse.json({ 
        error: 'SQL Server error', 
        message: sqlError.message,
        code: sqlError.code,
        state: sqlError.state,
        number: sqlError.number,
        lineNumber: sqlError.lineNumber,
        serverName: sqlError.serverName
      }, { status: 500 });
    }
  } catch (error: any) {
    console.error('Error in SQL Server tables endpoint:', error);
    return NextResponse.json({ 
      error: 'Failed to fetch SQL Server tables',
      message: error.message
    }, { status: 500 });
  }
}

async function getSqlServerTablesSimple(connection: Connection): Promise<Table[]> {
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
    
    // Consulta simplificada para tablas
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
    console.log(`Query executed, found ${tablesResult.recordset.length} tables`);
    
    // Crear tablas con columnas simuladas
    const tables: Table[] = [];
    
    for (const row of tablesResult.recordset) {
      // Consulta para obtener columnas de cada tabla
      try {
        const columnsQuery = `
          SELECT TOP 100
            c.name AS column_name,
            t.name AS data_type,
            c.is_nullable,
            CASE WHEN ic.column_id IS NOT NULL THEN 1 ELSE 0 END AS is_primary_key
          FROM 
            sys.columns c
          JOIN 
            sys.types t ON c.user_type_id = t.user_type_id
          JOIN 
            sys.tables tbl ON c.object_id = tbl.object_id
          JOIN 
            sys.schemas s ON tbl.schema_id = s.schema_id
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
            tbl.name = @tableName
            AND s.name = @schemaName
          ORDER BY 
            c.column_id;
        `;
        
        const columnsRequest = pool.request();
        columnsRequest.input('tableName', sql.NVarChar, row.table_name);
        columnsRequest.input('schemaName', sql.NVarChar, row.schema_name);
        
        const columnsResult = await columnsRequest.query(columnsQuery);
        
        const columns = columnsResult.recordset.map(col => ({
          name: col.column_name,
          type: col.data_type,
          isPrimaryKey: col.is_primary_key === 1,
          isForeignKey: false // Simplificado
        }));
        
        tables.push({
          name: row.table_name,
          schema: row.schema_name,
          columns: columns
        });
      } catch (columnError) {
        console.warn(`Error fetching columns for ${row.schema_name}.${row.table_name}:`, columnError);
        // Agregar la tabla incluso si no podemos obtener las columnas
        tables.push({
          name: row.table_name,
          schema: row.schema_name,
          columns: []
        });
      }
    }
    
    return tables;
  } catch (error) {
    console.error('Error in getSqlServerTablesSimple:', error);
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