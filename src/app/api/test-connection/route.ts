import { NextResponse } from 'next/server';
import { Connection } from '@/lib/types';
import { testPostgresConnection, testSqlServerConnection } from '@/lib/database-connections';

export async function POST(request: Request) {
  try {
    const connection: Connection = await request.json();
    
    if (!connection) {
      return NextResponse.json({ error: 'No connection data provided' }, { status: 400 });
    }

    console.log('Testing connection:', {
      type: connection.type,
      host: connection.host,
      port: connection.port,
      database: connection.database,
      user: connection.user,
      hasPassword: !!connection.password
    });

    let result;
    
    if (connection.type === 'postgresql') {
      result = await testPostgresConnection(connection);
    } else if (connection.type === 'sqlserver') {
      result = await testSqlServerConnection(connection);
    } else {
      return NextResponse.json({ error: 'Unsupported database type' }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error testing connection:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Connection test failed', 
      message: error.message || 'Unknown error',
      details: error.code || error.name || 'No additional details'
    }, { status: 500 });
  }
}