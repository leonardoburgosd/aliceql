import { NextResponse } from 'next/server';
import { Connection } from '@/lib/types';
import { Client } from 'pg';
import sql from 'mssql';

export async function POST(request: Request) {
  try {
    const connection: Connection = await request.json();
    
    if (!connection) {
      return NextResponse.json({ error: 'No connection data provided' }, { status: 400 });
    }

    console.log('=== DEBUG CONNECTION START ===');
    console.log('Connection details:', {
      type: connection.type,
      host: connection.host,
      port: connection.port,
      user: connection.user,
      database: connection.database,
      hasPassword: !!connection.password,
      passwordLength: connection.password?.length || 0
    });

    const results = {
      connection: {
        type: connection.type,
        host: connection.host,
        port: connection.port,
        user: connection.user,
        database: connection.database
      },
      tests: [] as any[]
    };

    if (connection.type === 'sqlserver') {
      // Verificar si el host incluye una instancia nombrada (formato: server\instance)
      let serverName = connection.host;
      let instanceName: string | undefined = undefined;
      
      if (serverName.includes('\\')) {
        const parts = serverName.split('\\');
        serverName = parts[0];
        instanceName = parts[1];
        console.log(`Detected named instance: Server=${serverName}, Instance=${instanceName}`);
        results.connection = {
          ...results.connection,
          serverName,
          instanceName
        };
      }

      // Test 1: Conexión básica sin especificar base de datos
      try {
        console.log('Test 1: Basic connection without database...');
        
        const config: sql.config = {
          server: serverName,
          user: connection.user,
          password: connection.password || '',
          options: {
            trustServerCertificate: true,
            encrypt: false,
            enableArithAbort: true,
            instanceName
          }
        };
        
        const pool = new sql.ConnectionPool(config);
        await pool.connect();
        
        results.tests.push({
          name: 'Basic Connection',
          success: true,
          message: 'Successfully connected to SQL Server without specifying database'
        });
        
        await pool.close();
      } catch (error: any) {
        console.error('Basic connection test failed:', error);
        results.tests.push({
          name: 'Basic Connection',
          success: false,
          message: error.message,
          details: {
            code: error.code,
            number: error.number,
            state: error.state
          }
        });
      }
      
      // Test 2: Conexión con base de datos
      try {
        console.log('Test 2: Connection with database...');
        
        const config: sql.config = {
          server: serverName,
          user: connection.user,
          password: connection.password || '',
          database: connection.database,
          options: {
            trustServerCertificate: true,
            encrypt: false,
            enableArithAbort: true,
            instanceName
          }
        };
        
        const pool = new sql.ConnectionPool(config);
        await pool.connect();
        
        results.tests.push({
          name: 'Database Connection',
          success: true,
          message: `Successfully connected to database '${connection.database}'`
        });
        
        // Test 3: Consulta simple
        try {
          console.log('Test 3: Simple query...');
          const request = pool.request();
          const result = await request.query("SELECT 1 as test");
          
          results.tests.push({
            name: 'Simple Query',
            success: true,
            message: 'Successfully executed simple query'
          });
        } catch (queryError: any) {
          console.error('Simple query test failed:', queryError);
          results.tests.push({
            name: 'Simple Query',
            success: false,
            message: queryError.message,
            details: {
              code: queryError.code,
              number: queryError.number,
              state: queryError.state
            }
          });
        }
        
        await pool.close();
      } catch (dbError: any) {
        console.error('Database connection test failed:', dbError);
        results.tests.push({
          name: 'Database Connection',
          success: false,
          message: dbError.message,
          details: {
            code: dbError.code,
            number: dbError.number,
            state: dbError.state
          }
        });
      }
    } else if (connection.type === 'postgresql') {
      // Test para PostgreSQL
      try {
        console.log('Testing PostgreSQL connection...');
        
        const client = new Client({
          host: connection.host,
          port: connection.port || 5432,
          user: connection.user,
          password: connection.password || '',
          database: connection.database,
          ssl: false
        });
        
        await client.connect();
        
        results.tests.push({
          name: 'PostgreSQL Connection',
          success: true,
          message: 'Successfully connected to PostgreSQL'
        });
        
        // Test de consulta simple
        try {
          const result = await client.query('SELECT 1 as test');
          
          results.tests.push({
            name: 'Simple Query',
            success: true,
            message: 'Successfully executed simple query'
          });
        } catch (queryError: any) {
          console.error('PostgreSQL query test failed:', queryError);
          results.tests.push({
            name: 'Simple Query',
            success: false,
            message: queryError.message
          });
        }
        
        await client.end();
      } catch (pgError: any) {
        console.error('PostgreSQL connection test failed:', pgError);
        results.tests.push({
          name: 'PostgreSQL Connection',
          success: false,
          message: pgError.message
        });
      }
    }

    console.log('=== DEBUG CONNECTION END ===');
    return NextResponse.json(results);
  } catch (error: any) {
    console.error('Error in debug connection endpoint:', error);
    return NextResponse.json({ 
      error: 'Debug failed',
      message: error.message 
    }, { status: 500 });
  }
}