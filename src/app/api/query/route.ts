import { NextResponse } from 'next/server';
import { Connection } from '@/lib/types';
import { executePostgresQuery, executeSqlServerQuery } from '@/lib/database-connections';

export async function POST(request: Request) {
  try {
    const { connection, query } = await request.json();
    
    if (!connection || !query) {
      return NextResponse.json({ error: 'Missing connection or query' }, { status: 400 });
    }

    console.log('Executing query:', {
      type: connection.type,
      host: connection.host,
      database: connection.database,
      queryLength: query.length
    });

    let result;
    
    if (connection.type === 'postgresql') {
      result = await executePostgresQuery(connection, query);
    } else if (connection.type === 'sqlserver') {
      result = await executeSqlServerQuery(connection, query);
    } else {
      return NextResponse.json({ error: 'Unsupported database type' }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error executing query:', error);
    return NextResponse.json({ 
      error: 'Failed to execute query', 
      message: error.message || 'Unknown error' 
    }, { status: 500 });
  }
}