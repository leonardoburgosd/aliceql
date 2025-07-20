import { Client } from 'pg';
import sql from 'mssql';
import type { Connection } from './types';

// Configuración base para PostgreSQL
export function createPostgresClient(connection: Connection): Client {
    return new Client({
        host: connection.host,
        port: connection.port,
        user: connection.user,
        password: connection.password || '',
        database: connection.database,
        ssl: false,
        connectionTimeoutMillis: 15000,
        query_timeout: 30000
    });
}

// Configuración base para SQL Server
export function createSqlServerConfig(connection: Connection): sql.config {
    // Verificar si el host incluye una instancia nombrada (formato: server\instance)
    let serverName = connection.host;
    let instanceName: string | undefined = undefined;
    
    if (serverName.includes('\\')) {
        const parts = serverName.split('\\');
        serverName = parts[0];
        instanceName = parts[1];
        console.log(`Detected named instance: Server=${serverName}, Instance=${instanceName}`);
    }
    
    return {
        server: serverName,
        port: connection.port || 1433,
        user: connection.user,
        password: connection.password || '',
        database: connection.database,
        connectionTimeout: 15000,
        requestTimeout: 30000,
        options: {
            trustServerCertificate: true,
            encrypt: false,
            enableArithAbort: true,
            abortTransactionOnError: true,
            instanceName: instanceName // Usar la instancia nombrada si se detectó
        },
        pool: {
            max: 1,
            min: 0,
            idleTimeoutMillis: 30000,
            acquireTimeoutMillis: 15000,
            createTimeoutMillis: 15000,
            destroyTimeoutMillis: 5000,
            reapIntervalMillis: 1000,
            createRetryIntervalMillis: 200
        }
    };
}

// Función para probar conexión PostgreSQL
export async function testPostgresConnection(connection: Connection): Promise<any> {
    const client = createPostgresClient(connection);

    try {
        console.log(`Conectando a PostgreSQL: ${connection.host}:${connection.port}/${connection.database}`);
        await client.connect();

        const result = await client.query('SELECT version() as version, current_database() as database');

        return {
            success: true,
            message: 'Conexión exitosa a PostgreSQL',
            serverInfo: {
                version: result.rows[0]?.version,
                database: result.rows[0]?.database
            }
        };
    } catch (error: any) {
        console.error('Error conectando a PostgreSQL:', error);
        throw new Error(`PostgreSQL: ${error.message || 'Error de conexión'}`);
    } finally {
        await client.end();
    }
}

// Función para probar conexión SQL Server
export async function testSqlServerConnection(connection: Connection): Promise<any> {
    const config = createSqlServerConfig(connection);
    let pool: sql.ConnectionPool | null = null;

    try {
        console.log(`Conectando a SQL Server: ${connection.host}:${connection.port}/${connection.database}`);
        console.log('Configuración:', {
            server: config.server,
            port: 1433,
            user: config.user,
            database: config.database,
            hasPassword: !!config.password
        });

        pool = new sql.ConnectionPool(config);

        // Agregar listeners para debugging
        pool.on('connect', () => {
            console.log('SQL Server pool connected');
        });

        pool.on('error', (err) => {
            console.error('SQL Server pool error:', err);
        });

        await pool.connect();

        const request = pool.request();
        const result = await request.query("SELECT @@VERSION as version, DB_NAME() as db_name, @@SERVERNAME as server_name, SYSTEM_USER as current_user");

        return {
            success: true,
            message: 'Conexión exitosa a SQL Server',
            serverInfo: {
                version: result.recordset[0]?.version?.substring(0, 100) + '...',
                database: result.recordset[0]?.db_name,
                serverName: result.recordset[0]?.server_name,
                currentUser: result.recordset[0]?.current_user
            }
        };
    } catch (error: any) {
        console.error('Error conectando a SQL Server:', error);

        // Proporcionar mensajes de error más específicos
        let errorMessage = error.message || 'Error de conexión';

        if (error.code === 'ELOGIN') {
            errorMessage = 'Error de autenticación: Usuario o contraseña incorrectos';
        } else if (error.code === 'ESOCKET') {
            errorMessage = 'Error de red: No se puede conectar al servidor';
        } else if (error.code === 'ETIMEOUT') {
            errorMessage = 'Timeout: El servidor no responde';
        } else if (error.code === 'ENOTFOUND') {
            errorMessage = 'Servidor no encontrado: Verificar host y puerto';
        }

        throw new Error(`SQL Server: ${errorMessage}`);
    } finally {
        if (pool) {
            try {
                await pool.close();
            } catch (closeError) {
                console.warn('Error cerrando pool:', closeError);
            }
        }
    }
}

// Función para ejecutar consulta en PostgreSQL
export async function executePostgresQuery(connection: Connection, query: string): Promise<any> {
    const client = createPostgresClient(connection);

    try {
        await client.connect();
        const result = await client.query(query);

        return {
            rows: result.rows,
            rowCount: result.rowCount,
            fields: result.fields?.map(field => ({
                name: field.name,
                dataTypeID: field.dataTypeID
            })) || []
        };
    } finally {
        await client.end();
    }
}

// Función para ejecutar consulta en SQL Server
export async function executeSqlServerQuery(connection: Connection, query: string): Promise<any> {
    const config = createSqlServerConfig(connection);
    let pool: sql.ConnectionPool | null = null;

    try {
        console.log(`Ejecutando consulta en SQL Server: ${config.server}/${config.database}`);
        console.log('Consulta:', query.substring(0, 100) + (query.length > 100 ? '...' : ''));
        
        pool = new sql.ConnectionPool(config);
        
        // Agregar listeners para debugging
        pool.on('error', (err) => {
            console.error('SQL Server pool error durante consulta:', err);
        });
        
        await pool.connect();
        console.log('Conexión establecida, ejecutando consulta...');

        const request = pool.request();
        // Asegurarse de que la consulta se pasa como una cadena normal, no como una plantilla de cadena
        const result = await request.query(query);
        console.log('Consulta ejecutada exitosamente');

        return {
            rows: result.recordset || [],
            rowCount: result.recordset ? result.recordset.length : 0,
            fields: result.recordset && result.recordset.columns ?
                Object.keys(result.recordset.columns).map(key => ({
                    name: key,
                    type: result.recordset.columns[key].type
                })) : []
        };
    } catch (error: any) {
        console.error('Error ejecutando consulta SQL Server:', error);
        throw error;
    } finally {
        if (pool) {
            try {
                await pool.close();
                console.log('Conexión cerrada después de consulta');
            } catch (closeError) {
                console.warn('Error cerrando pool después de consulta:', closeError);
            }
        }
    }
}