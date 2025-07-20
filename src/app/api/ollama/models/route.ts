import { NextRequest, NextResponse } from 'next/server';
import { OllamaService, OllamaConnectionError, OllamaModelError } from '@/lib/ollama-service';

export async function GET(request: NextRequest) {
  try {
    const ollamaService = new OllamaService();
    
    // Get available models
    const models = await ollamaService.getAvailableModels();
    const connectionInfo = ollamaService.getConnectionInfo();
    
    return NextResponse.json({
      success: true,
      data: {
        models,
        selectedModel: connectionInfo.selectedModel,
        totalModels: models.length,
        timestamp: new Date().toISOString(),
      }
    });
  } catch (error) {
    console.error('Failed to get Ollama models:', error);
    
    if (error instanceof OllamaConnectionError) {
      return NextResponse.json({
        success: false,
        error: {
          type: 'CONNECTION_ERROR',
          message: error.message,
          details: 'Unable to connect to Ollama server to retrieve models.',
        }
      }, { status: 503 });
    }
    
    return NextResponse.json({
      success: false,
      error: {
        type: 'UNKNOWN_ERROR',
        message: 'An unexpected error occurred while retrieving models',
        details: error instanceof Error ? error.message : String(error),
      }
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { modelName } = body;
    
    if (!modelName || typeof modelName !== 'string') {
      return NextResponse.json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: 'Model name is required and must be a string',
          details: 'Please provide a valid model name in the request body.',
        }
      }, { status: 400 });
    }
    
    const ollamaService = new OllamaService();
    
    // Select the model
    await ollamaService.selectModel(modelName);
    const connectionInfo = ollamaService.getConnectionInfo();
    
    return NextResponse.json({
      success: true,
      data: {
        selectedModel: connectionInfo.selectedModel,
        message: `Model '${modelName}' selected successfully`,
        timestamp: new Date().toISOString(),
      }
    });
  } catch (error) {
    console.error('Failed to select Ollama model:', error);
    
    if (error instanceof OllamaConnectionError) {
      return NextResponse.json({
        success: false,
        error: {
          type: 'CONNECTION_ERROR',
          message: error.message,
          details: 'Unable to connect to Ollama server.',
        }
      }, { status: 503 });
    }
    
    if (error instanceof OllamaModelError) {
      return NextResponse.json({
        success: false,
        error: {
          type: 'MODEL_ERROR',
          message: error.message,
          details: 'The specified model is not available or could not be loaded.',
        }
      }, { status: 400 });
    }
    
    return NextResponse.json({
      success: false,
      error: {
        type: 'UNKNOWN_ERROR',
        message: 'An unexpected error occurred while selecting the model',
        details: error instanceof Error ? error.message : String(error),
      }
    }, { status: 500 });
  }
}