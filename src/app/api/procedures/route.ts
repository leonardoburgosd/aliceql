import { NextResponse } from 'next/server';
import { Connection, StoredProcedure } from '@/lib/types';
import { Client } from 'pg';
import sql from 'mssql';

export async function POST(request: Request) {
    try {
        const connection: Connection = await request.json();

        console.log('Fetching procedures for:', {
            type: connection.type,
            host: connection.host,
            database: connection.database
        });

        if (!connection) {
            return NextResponse.json({ error: 'No connection data provided' }, { status: 400 });
        }

        let procedures: StoredProcedure[] = [];

        if (connection.type === 'postgresql') {
            procedures = await getPostgresProcedures(connection);
        } else if (connection.type === 'sqlserver') {
            procedures = await getSqlServerProcedures(connection);
        } else {
            return NextResponse.json({ error: 'Unsupported database type' }, { status: 400 });
        }

        console.log(`Found ${procedures.length} procedures`);
        return NextResponse.json(procedures);
    } catch (error: any) {
        console.error('Error fetching procedures:', error);
        return NextResponse.json({ 
            error: 'Failed to fetch stored procedures',
            message: error.message || 'Unknown error',
            details: error.code || error.name || 'No additional details'
        }, { status: 500 });
    }
}

async function getPostgresProcedures(connection: Connection): Promise<StoredProcedure[]> {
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

        return proceduresResult.rows.map(row => ({
            name: row.name,
            schema: row.schema,
            arguments: row.arguments,
            returnType: row.return_type,
            sourceCode: row.source_code
        }));
    } finally {
        await client.end();
    }
}

async function getSqlServerProcedures(connection: Connection): Promise<StoredProcedure[]> {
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
        console.log('Connecting to SQL Server for procedures...');
        pool = new sql.ConnectionPool(config);
        await pool.connect();
        console.log('Connected to SQL Server successfully');

        // Consulta simplificada para procedimientos almacenados
        const proceduresQuery = `
            SELECT 
                SCHEMA_NAME(schema_id) AS schema_name,
                name AS procedure_name,
                create_date,
                modify_date
            FROM 
                sys.procedures
            WHERE 
                is_ms_shipped = 0
            ORDER BY 
                SCHEMA_NAME(schema_id), name;
        `;

        console.log('Executing procedures query...');
        const request = pool.request();
        const proceduresResult = await request.query(proceduresQuery);
        console.log(`Query executed, found ${proceduresResult.recordset.length} procedures`);

        return proceduresResult.recordset.map(row => ({
            name: row.procedure_name,
            schema: row.schema_name,
            sourceCode: '', // No obtenemos el código fuente por simplicidad
            createDate: row.create_date,
            modifyDate: row.modify_date
        }));
    } catch (error: any) {
        console.error('Error in getSqlServerProcedures:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            state: error.state,
            severity: error.severity
        });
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