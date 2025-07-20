import { NextResponse } from 'next/server';
import { Connection, StoredProcedure } from '@/lib/types';
import { Client } from 'pg';
import sql from 'mssql';

export async function POST(request: Request) {
    try {
        const connection: Connection = await request.json();

        console.log('Safely fetching procedures for:', {
            type: connection.type,
            host: connection.host,
            database: connection.database
        });

        if (!connection) {
            return NextResponse.json({ error: 'No connection data provided' }, { status: 400 });
        }

        let procedures: StoredProcedure[] = [];

        try {
            if (connection.type === 'postgresql') {
                procedures = await getPostgresProceduresSafe(connection);
            } else if (connection.type === 'sqlserver') {
                procedures = await getSqlServerProceduresSafe(connection);
            } else {
                console.log('Unsupported database type, returning empty procedures');
                return NextResponse.json([]);
            }
        } catch (procedureError: any) {
            console.warn('Error fetching procedures (non-critical):', procedureError.message);
            // Los procedimientos son opcionales, devolver array vacío
            procedures = [];
        }

        console.log(`Safely found ${procedures.length} procedures`);
        return NextResponse.json(procedures);
    } catch (error: any) {
        console.error('Critical error in procedures endpoint:', error);
        // Incluso en caso de error crítico, devolver array vacío en lugar de fallar
        return NextResponse.json([]);
    }
}

async function getPostgresProceduresSafe(connection: Connection): Promise<StoredProcedure[]> {
    const client = new Client({
        host: connection.host,
        port: connection.port,
        user: connection.user,
        password: connection.password || '',
        database: connection.database,
        ssl: false,
        connectionTimeoutMillis: 10000, // Timeout más corto
        query_timeout: 10000
    });

    try {
        await client.connect();

        // Consulta más simple para procedimientos/funciones
        const proceduresQuery = `
            SELECT 
                n.nspname as schema,
                p.proname as name,
                'function' as type
            FROM 
                pg_proc p
            JOIN 
                pg_namespace n ON p.pronamespace = n.oid
            WHERE 
                n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
                AND n.nspname NOT LIKE 'pg_temp_%'
                AND n.nspname NOT LIKE 'pg_toast_temp_%'
            ORDER BY 
                n.nspname, p.proname
            LIMIT 50;
        `;

        const proceduresResult = await client.query(proceduresQuery);

        return proceduresResult.rows.map(row => ({
            name: row.name,
            schema: row.schema,
            arguments: '',
            returnType: '',
            sourceCode: ''
        }));
    } finally {
        await client.end();
    }
}

async function getSqlServerProceduresSafe(connection: Connection): Promise<StoredProcedure[]> {
    const config: sql.config = {
        server: connection.host,
        port: connection.port,
        user: connection.user,
        password: connection.password || '',
        database: connection.database,
        connectionTimeout: 10000, // Timeout más corto
        requestTimeout: 10000,
        options: {
            trustServerCertificate: true,
            encrypt: false,
            enableArithAbort: true
        },
        pool: {
            max: 1,
            min: 0,
            idleTimeoutMillis: 15000
        }
    };

    let pool: sql.ConnectionPool | null = null;

    try {
        console.log('Safely connecting to SQL Server for procedures...');
        pool = new sql.ConnectionPool(config);
        await pool.connect();

        // Consulta muy simple para procedimientos
        const proceduresQuery = `
            SELECT TOP 50
                SCHEMA_NAME(schema_id) AS schema_name,
                name AS procedure_name
            FROM 
                sys.procedures
            WHERE 
                is_ms_shipped = 0
            ORDER BY 
                SCHEMA_NAME(schema_id), name;
        `;

        console.log('Executing safe procedures query...');
        const request = pool.request();
        const proceduresResult = await request.query(proceduresQuery);
        console.log(`Safe query executed, found ${proceduresResult.recordset.length} procedures`);

        return proceduresResult.recordset.map(row => ({
            name: row.procedure_name,
            schema: row.schema_name,
            sourceCode: '',
            createDate: undefined,
            modifyDate: undefined
        }));
    } catch (error: any) {
        console.warn('Error in getSqlServerProceduresSafe (non-critical):', error.message);
        throw error; // Re-throw para que sea manejado por el catch superior
    } finally {
        if (pool) {
            try {
                await pool.close();
            } catch (closeError) {
                console.warn('Error closing pool (non-critical):', closeError);
            }
        }
    }
}