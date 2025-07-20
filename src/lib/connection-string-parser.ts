import type { Connection } from './types';

/**
 * Analiza una cadena de conexión y extrae los parámetros según el tipo de base de datos
 */
export function parseConnectionString(connectionString: string, type: 'postgresql' | 'sqlserver'): Partial<Connection> {
  if (!connectionString) {
    return {};
  }

  try {
    if (type === 'postgresql') {
      return parsePostgresConnectionString(connectionString);
    } else if (type === 'sqlserver') {
      return parseSqlServerConnectionString(connectionString);
    }
  } catch (error) {
    console.error('Error parsing connection string:', error);
  }

  return {};
}

/**
 * Analiza una cadena de conexión de PostgreSQL
 * Formatos soportados:
 * - postgresql://user:password@host:port/database
 * - postgres://user:password@host:port/database
 * - host=localhost port=5432 dbname=mydb user=postgres password=secret
 */
function parsePostgresConnectionString(connectionString: string): Partial<Connection> {
  const result: Partial<Connection> = {
    type: 'postgresql'
  };

  // Intentar formato URI
  if (connectionString.startsWith('postgresql://') || connectionString.startsWith('postgres://')) {
    try {
      // Eliminar el protocolo para crear una URL válida
      const url = new URL(connectionString);
      
      result.host = url.hostname;
      result.port = url.port ? parseInt(url.port) : 5432;
      result.user = url.username;
      result.password = url.password;
      result.database = url.pathname.substring(1); // Eliminar la barra inicial
      
      return result;
    } catch (e) {
      console.warn('Failed to parse PostgreSQL URI:', e);
    }
  }

  // Intentar formato clave=valor
  const params = connectionString.split(' ');
  for (const param of params) {
    const [key, value] = param.split('=');
    if (!key || !value) continue;

    switch (key.toLowerCase()) {
      case 'host':
      case 'hostname':
        result.host = value;
        break;
      case 'port':
        result.port = parseInt(value);
        break;
      case 'user':
      case 'username':
        result.user = value;
        break;
      case 'password':
      case 'pass':
      case 'pwd':
        result.password = value;
        break;
      case 'dbname':
      case 'database':
      case 'db':
        result.database = value;
        break;
    }
  }

  return result;
}

/**
 * Analiza una cadena de conexión de SQL Server
 * Formatos soportados:
 * - Server=myServerAddress;Database=myDataBase;User Id=myUsername;Password=myPassword;
 * - Data Source=myServerAddress;Initial Catalog=myDataBase;User ID=myUsername;Password=myPassword;
 * - Server=myServerName\myInstanceName;Database=myDataBase;User Id=myUsername;Password=myPassword;
 * - Server=myServerName;Database=myDataBase;Trusted_Connection=True;
 */
function parseSqlServerConnectionString(connectionString: string): Partial<Connection> {
  const result: Partial<Connection> = {
    type: 'sqlserver'
  };

  // Dividir por punto y coma y procesar cada parte
  const parts = connectionString.split(';');
  
  for (const part of parts) {
    if (!part.includes('=')) continue;
    
    const [key, value] = part.split('=', 2);
    if (!key || !value) continue;
    
    switch (key.toLowerCase()) {
      case 'server':
      case 'data source':
        result.host = value;
        // Verificar si hay un puerto especificado
        if (value.includes(',')) {
          const [host, port] = value.split(',');
          result.host = host;
          result.port = parseInt(port);
        }
        break;
      case 'database':
      case 'initial catalog':
        result.database = value;
        break;
      case 'user id':
      case 'uid':
      case 'user':
        result.user = value;
        break;
      case 'password':
      case 'pwd':
        result.password = value;
        break;
    }
  }

  // Si no se especificó un puerto, usar el predeterminado
  if (!result.port) {
    result.port = 1433;
  }

  return result;
}