import { NextRequest, NextResponse } from 'next/server';
import { OllamaService, OllamaConnectionError } from '@/lib/ollama-service';

export async function GET(request: NextRequest) {
  try {
    const ollamaService = new OllamaService();
    
    // Check connection status
    const isConnected = await ollamaService.checkConnection();
    const connectionInfo = ollamaService.getConnectionInfo();
    
    return NextResponse.json({
      success: true,
      data: {
        isConnected,
        host: connectionInfo.host,
        port: connectionInfo.port,
        selectedModel: connectionInfo.selectedModel,
        timestamp: new Date().toISOString(),
      }
    });
  } catch (error) {
    console.error('Ollama status check failed:', error);
    
    if (error instanceof OllamaConnectionError) {
      return NextResponse.json({
        success: false,
        error: {
          type: 'CONNECTION_ERROR',
          message: error.message,
          details: 'Ollama server is not available. Please ensure Ollama is installed and running.',
        }
      }, { status: 503 });
    }
    
    return NextResponse.json({
      success: false,
      error: {
        type: 'UNKNOWN_ERROR',
        message: 'An unexpected error occurred while checking Ollama status',
        details: error instanceof Error ? error.message : String(error),
      }
    }, { status: 500 });
  }
}