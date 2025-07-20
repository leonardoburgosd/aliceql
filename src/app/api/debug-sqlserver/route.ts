import { NextResponse } from 'next/server';
import { Connection } from '@/lib/types';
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

    console.log('=== SQL SERVER DIAGNOSTIC START ===');
    console.log('Connection details:', {
      host: connection.host,
      port: connection.port,
      user: connection.user,
      database: connection.database,
      hasPassword: !!connection.password,
      passwordLength: connection.password?.length || 0
    });

    const diagnosticResults = {
      connection: {
        host: connection.host,
        port: connection.port,
        user: connection.user,
        database: connection.database,
        type: connection.type
      },
      serverInfo: null as any,
      tests: [] as any[],
      recommendations: [] as string[]
    };

    // Verificar si el host incluye una instancia nombrada (formato: server\instance)
    let serverName = connection.host;
    let instanceName: string | undefined = undefined;
    
    if (serverName.includes('\\')) {
      const parts = serverName.split('\\');
      serverName = parts[0];
      instanceName = parts[1];
      console.log(`Detected named instance: Server=${serverName}, Instance=${instanceName}`);
      
      // Agregar información sobre la instancia nombrada
      diagnosticResults.connection.serverName = serverName;
      diagnosticResults.connection.instanceName = instanceName;
    }

    // Configuración para SQL Server
    const config: sql.config = {
      server: serverName,
      port: connection.port || 1433, // Usar puerto predeterminado si no se especifica
      user: connection.user,
      password: connection.password || '',
      database: connection.database,
      connectionTimeout: 30000,
      requestTimeout: 30000,
      options: {
        trustServerCertificate: true,
        encrypt: false,
        enableArithAbort: true,
        instanceName: instanceName // Usar la instancia nombrada si se detectó
      }
    };

    // Prueba 1: Intentar conectar sin especificar la base de datos
    try {
      console.log('Test 1: Connecting to SQL Server without specifying database...');
      const testConfig = { ...config };
      delete testConfig.database;
      
      const testPool = new sql.ConnectionPool(testConfig);
      await testPool.connect();
      
      diagnosticResults.tests.push({
        name: 'Server Connection',
        success: true,
        message: 'Successfully connected to SQL Server without specifying database'
      });
      
      await testPool.close();
    } catch (error: any) {
      console.error('Server connection test failed:', error);
      diagnosticResults.tests.push({
        name: 'Server Connection',
        success: false,
        message: error.message,
        details: {
          code: error.code,
          number: error.number,
          state: error.state
        }
      });
      
      diagnosticResults.recommendations.push('Verifica que el servidor SQL Server esté en ejecución y accesible');
      diagnosticResults.recommendations.push('Confirma que las credenciales de usuario sean correctas');
    }
    
    // Prueba 2: Intentar conectar con la base de datos especificada
    try {
      console.log('Test 2: Connecting to SQL Server with database...');
      const pool = new sql.ConnectionPool(config);
      await pool.connect();
      
      diagnosticResults.tests.push({
        name: 'Database Connection',
        success: true,
        message: `Successfully connected to database '${connection.database}'`
      });
      
      // Prueba 3: Ejecutar una consulta simple
      try {
        console.log('Test 3: Executing simple query...');
        const request = pool.request();
        const result = await request.query("SELECT @@VERSION as version, DB_NAME() as db_name, @@SERVERNAME as server_name");
        
        diagnosticResults.serverInfo = {
          version: result.recordset[0]?.version?.substring(0, 100) + '...',
          database: result.recordset[0]?.db_name,
          serverName: result.recordset[0]?.server_name
        };
        
        diagnosticResults.tests.push({
          name: 'Simple Query',
          success: true,
          message: 'Successfully executed simple query'
        });
      } catch (queryError: any) {
        console.error('Query test failed:', queryError);
        diagnosticResults.tests.push({
          name: 'Simple Query',
          success: false,
          message: queryError.message,
          details: {
            code: queryError.code,
            number: queryError.number,
            state: queryError.state
          }
        });
        
        diagnosticResults.recommendations.push('Verifica que el usuario tenga permisos para ejecutar consultas');
      }
      
      // Prueba 4: Listar tablas
      try {
        console.log('Test 4: Listing tables...');
        const request = pool.request();
        const result = await request.query(`
          SELECT TOP 5
            s.name AS schema_name,
            t.name AS table_name
          FROM 
            sys.tables t
          JOIN 
            sys.schemas s ON t.schema_id = s.schema_id
          ORDER BY 
            s.name, t.name
        `);
        
        const tableCount = result.recordset.length;
        const tables = result.recordset.map(row => `${row.schema_name}.${row.table_name}`);
        
        diagnosticResults.tests.push({
          name: 'List Tables',
          success: true,
          message: `Successfully listed ${tableCount} tables`,
          details: {
            tableCount,
            sampleTables: tables
          }
        });
      } catch (tablesError: any) {
        console.error('List tables test failed:', tablesError);
        diagnosticResults.tests.push({
          name: 'List Tables',
          success: false,
          message: tablesError.message,
          details: {
            code: tablesError.code,
            number: tablesError.number,
            state: tablesError.state
          }
        });
        
        diagnosticResults.recommendations.push('Verifica que el usuario tenga permisos para acceder a las tablas del sistema');
      }
      
      await pool.close();
    } catch (dbError: any) {
      console.error('Database connection test failed:', dbError);
      diagnosticResults.tests.push({
        name: 'Database Connection',
        success: false,
        message: dbError.message,
        details: {
          code: dbError.code,
          number: dbError.number,
          state: dbError.state
        }
      });
      
      if (dbError.number === 4060) {
        diagnosticResults.recommendations.push(`La base de datos '${connection.database}' no existe o el usuario no tiene permisos para acceder a ella`);
        diagnosticResults.recommendations.push('Verifica el nombre de la base de datos y los permisos del usuario');
      } else {
        diagnosticResults.recommendations.push('Verifica que la base de datos exista y esté accesible');
        diagnosticResults.recommendations.push('Confirma que el usuario tenga permisos para acceder a la base de datos');
      }
    }

    console.log('=== SQL SERVER DIAGNOSTIC END ===');
    return NextResponse.json(diagnosticResults);
  } catch (error: any) {
    console.error('Error in SQL Server diagnostic endpoint:', error);
    return NextResponse.json({ 
      error: 'Diagnostic failed',
      message: error.message 
    }, { status: 500 });
  }
}