import { NextRequest, NextResponse } from 'next/server';
import { OllamaService, OllamaConnectionError, OllamaModelError, OllamaGenerationError } from '@/lib/ollama-service';
import { SchemaContextProvider } from '@/lib/schema-context-provider';
import { SQLValidator } from '@/lib/sql-validator';
import type { Connection, QueryRequest, QueryHistory } from '@/lib/types';

// Logging utility for audit and debugging
function logQueryGeneration(data: {
  connectionId: string;
  naturalLanguage: string;
  selectedModel: string;
  success: boolean;
  error?: string;
  generatedSQL?: string;
  timestamp: string;
}) {
  console.log('[OLLAMA_QUERY_GENERATION]', JSON.stringify(data, null, 2));
}

export async function POST(request: NextRequest) {
  const timestamp = new Date().toISOString();
  let logData: any = {
    timestamp,
    success: false,
  };

  try {
    const body = await request.json();
    const { naturalLanguage, connection, selectedModel, queryHistory, learningConfig } = body;

    // Input validation
    if (!naturalLanguage || typeof naturalLanguage !== 'string' || naturalLanguage.trim().length === 0) {
      const error = 'Natural language query is required and must be a non-empty string';
      logData = { ...logData, error, naturalLanguage: naturalLanguage || 'undefined' };
      logQueryGeneration(logData);
      
      return NextResponse.json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: error,
          details: 'Please provide a valid natural language query in the request body.',
        }
      }, { status: 400 });
    }

    if (!connection || typeof connection !== 'object') {
      const error = 'Database connection information is required';
      logData = { ...logData, error, naturalLanguage };
      logQueryGeneration(logData);
      
      return NextResponse.json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: error,
          details: 'Please provide valid database connection information.',
        }
      }, { status: 400 });
    }

    if (!selectedModel || typeof selectedModel !== 'string') {
      const error = 'Selected model is required';
      logData = { ...logData, error, naturalLanguage, connectionId: connection.id };
      logQueryGeneration(logData);
      
      return NextResponse.json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: error,
          details: 'Please select a valid Ollama model.',
        }
      }, { status: 400 });
    }

    // Sanitize natural language input
    const sanitizedQuery = naturalLanguage.trim().replace(/[<>]/g, '');
    
    logData = {
      ...logData,
      connectionId: connection.id,
      naturalLanguage: sanitizedQuery,
      selectedModel,
    };

    // Initialize services
    const ollamaService = new OllamaService();
    const schemaProvider = new SchemaContextProvider(connection as Connection);

    // Check Ollama connection
    const isConnected = await ollamaService.checkConnection();
    if (!isConnected) {
      const error = 'Ollama service is not available';
      logData = { ...logData, error };
      logQueryGeneration(logData);
      
      return NextResponse.json({
        success: false,
        error: {
          type: 'CONNECTION_ERROR',
          message: error,
          details: 'Please ensure Ollama is running and accessible.',
        }
      }, { status: 503 });
    }

    // Select the model if not already selected
    const currentModel = ollamaService.getSelectedModel();
    if (currentModel !== selectedModel) {
      await ollamaService.selectModel(selectedModel);
    }

    // Get database schema context
    const schemaContext = await schemaProvider.getContextForQuery(sanitizedQuery);
    
    // Prepare query request
    const queryRequest: QueryRequest = {
      naturalLanguage: sanitizedQuery,
      context: schemaContext.schema,
      connection: connection as Connection,
      selectedModel,
    };

    // Generate SQL query with query history context if available
    const queryResponse = await ollamaService.generateQuery(
      queryRequest,
      queryHistory && Array.isArray(queryHistory) ? queryHistory : undefined,
      learningConfig
    );

    // Additional validation of generated SQL using SQLValidator
    const validationResult = SQLValidator.validateSQL(
      queryResponse.generatedSQL,
      schemaContext.schema,
      connection.ollamaConfig?.permissions // Optional user permissions
    );
    
    if (!validationResult.isValid) {
      const error = `Generated SQL is invalid: ${validationResult.errors.join(', ')}`;
      logData = { ...logData, error, validationIssues: validationResult };
      logQueryGeneration(logData);
      
      return NextResponse.json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: 'Generated SQL contains errors or security issues',
          details: validationResult.errors.join(', '),
          securityIssues: validationResult.securityIssues,
        }
      }, { status: 422 });
    }
    
    // Add warnings to suggestions if any
    if (validationResult.warnings.length > 0) {
      queryResponse.suggestions = [
        ...(queryResponse.suggestions || []),
        ...validationResult.warnings.map(warning => `Warning: ${warning}`)
      ];
    }
    
    // Use the sanitized SQL from validation
    queryResponse.generatedSQL = validationResult.sanitizedSQL;

    // Log successful generation
    logData = {
      ...logData,
      success: true,
      generatedSQL: queryResponse.generatedSQL,
      confidence: queryResponse.confidence,
    };
    logQueryGeneration(logData);

    return NextResponse.json({
      success: true,
      data: {
        generatedSQL: queryResponse.generatedSQL,
        explanation: queryResponse.explanation,
        confidence: queryResponse.confidence,
        suggestions: queryResponse.suggestions || [],
        schemaContext: {
          relevantTables: schemaContext.relevantTables.map(table => ({
            name: table.name,
            schema: table.schema,
            columnCount: table.columns.length,
          })),
          totalTables: schemaContext.schema.tables.length,
          lastUpdated: schemaContext.lastUpdated,
        },
        metadata: {
          model: selectedModel,
          timestamp,
          queryLength: sanitizedQuery.length,
        }
      }
    });

  } catch (error) {
    console.error('Failed to generate SQL query:', error);
    
    const errorMessage = error instanceof Error ? error.message : String(error);
    logData = { ...logData, error: errorMessage };
    logQueryGeneration(logData);

    if (error instanceof OllamaConnectionError) {
      return NextResponse.json({
        success: false,
        error: {
          type: 'CONNECTION_ERROR',
          message: error.message,
          details: 'Unable to connect to Ollama server. Please check if Ollama is running.',
        }
      }, { status: 503 });
    }

    if (error instanceof OllamaModelError) {
      return NextResponse.json({
        success: false,
        error: {
          type: 'MODEL_ERROR',
          message: error.message,
          details: 'The selected model is not available or could not be loaded.',
        }
      }, { status: 400 });
    }

    if (error instanceof OllamaGenerationError) {
      return NextResponse.json({
        success: false,
        error: {
          type: 'GENERATION_ERROR',
          message: error.message,
          details: 'Failed to generate SQL query. Please try again or rephrase your request.',
        }
      }, { status: 422 });
    }

    // Database/Schema errors
    if (errorMessage.includes('connection') || errorMessage.includes('database')) {
      return NextResponse.json({
        success: false,
        error: {
          type: 'DATABASE_ERROR',
          message: 'Unable to access database schema',
          details: 'Please check your database connection and try again.',
        }
      }, { status: 503 });
    }

    return NextResponse.json({
      success: false,
      error: {
        type: 'UNKNOWN_ERROR',
        message: 'An unexpected error occurred while generating the SQL query',
        details: errorMessage,
      }
    }, { status: 500 });
  }
}

// Optional: Add streaming support for long queries
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const naturalLanguage = searchParams.get('query');
  const connectionId = searchParams.get('connectionId');
  const selectedModel = searchParams.get('model');

  if (!naturalLanguage || !connectionId || !selectedModel) {
    return NextResponse.json({
      success: false,
      error: {
        type: 'VALIDATION_ERROR',
        message: 'Missing required parameters',
        details: 'query, connectionId, and model parameters are required.',
      }
    }, { status: 400 });
  }

  // For streaming, we would need to implement Server-Sent Events
  // This is a placeholder for future streaming implementation
  return NextResponse.json({
    success: false,
    error: {
      type: 'NOT_IMPLEMENTED',
      message: 'Streaming generation is not yet implemented',
      details: 'Please use the POST endpoint for query generation.',
    }
  }, { status: 501 });
}