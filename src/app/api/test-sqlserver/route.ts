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

    console.log('Testing SQL Server connection:', {
      host: connection.host,
      database: connection.database,
      user: connection.user,
      hasPassword: !!connection.password
    });

    // Verificar si el host incluye una instancia nombrada (formato: server\instance)
    let serverName = connection.host;
    let instanceName: string | undefined = undefined;
    
    if (serverName.includes('\\')) {
      const parts = serverName.split('\\');
      serverName = parts[0];
      instanceName = parts[1];
      console.log(`Detected named instance: Server=${serverName}, Instance=${instanceName}`);
    }

    // Configuración simplificada para SQL Server
    const config: sql.config = {
      server: serverName,
      port: connection.port || 1433, // Usar puerto predeterminado si no se especifica
      user: connection.user,
      password: connection.password || '',
      database: connection.database,
      connectionTimeout: 15000,
      options: {
        trustServerCertificate: true,
        encrypt: false,
        enableArithAbort: true,
        instanceName: instanceName // Usar la instancia nombrada si se detectó
      }
    };

    // Crear un pool de conexiones para la prueba
    let pool: sql.ConnectionPool | null = null;
    
    try {
      console.log('Creating connection pool...');
      pool = new sql.ConnectionPool(config);
      
      console.log('Connecting to SQL Server...');
      await pool.connect();
      console.log('Connected successfully');
      
      // Ejecutar una consulta simple para verificar la conexión
      console.log('Executing test query...');
      const request = pool.request();
      const result = await request.query("SELECT @@VERSION as version, DB_NAME() as db_name, @@SERVERNAME as server_name");
      console.log('Query executed successfully');
      
      return NextResponse.json({
        success: true,
        message: 'Conexión exitosa a SQL Server',
        serverInfo: {
          version: result.recordset[0]?.version?.substring(0, 100) + '...',
          database: result.recordset[0]?.db_name,
          serverName: result.recordset[0]?.server_name
        }
      });
    } catch (error: any) {
      console.error('SQL Server connection error:', error);
      
      // Proporcionar mensajes de error más específicos
      let errorMessage = error.message || 'Error de conexión';
      let errorDetails = '';
      
      if (error.code === 'ELOGIN') {
        errorMessage = 'Error de autenticación: Usuario o contraseña incorrectos';
      } else if (error.code === 'ESOCKET') {
        errorMessage = 'Error de red: No se puede conectar al servidor';
      } else if (error.code === 'ETIMEOUT') {
        errorMessage = 'Timeout: El servidor no responde';
      } else if (error.code === 'ENOTFOUND') {
        errorMessage = 'Servidor no encontrado: Verificar host';
      } else if (error.number === 4060) {
        errorMessage = 'Base de datos no accesible: La base de datos no existe o no tienes permisos';
      } else if (error.number === 18456) {
        errorMessage = 'Error de login: Usuario o contraseña incorrectos';
      } else if (error.number === 2) {
        errorMessage = 'Servidor no encontrado o no accesible';
      }
      
      if (error.code) errorDetails += `Código: ${error.code}. `;
      if (error.number) errorDetails += `Error SQL: ${error.number}. `;
      if (error.state) errorDetails += `Estado: ${error.state}. `;
      
      return NextResponse.json({
        success: false,
        message: errorMessage,
        details: errorDetails,
        originalError: error.message
      }, { status: 500 });
    } finally {
      if (pool) {
        console.log('Closing connection pool...');
        try {
          await pool.close();
          console.log('Connection pool closed');
        } catch (closeError) {
          console.warn('Error closing connection pool:', closeError);
        }
      }
    }
  } catch (error: any) {
    console.error('Error in test endpoint:', error);
    return NextResponse.json({ 
      success: false,
      message: 'Error en el endpoint de prueba',
      error: error.message 
    }, { status: 500 });
  }
}