"use client";

import { useState, useCallback, useEffect } from 'react';
import { useLocalStorage } from './use-local-storage';
import { useConnections } from './use-connections';
import type { QueryHistory } from '@/lib/types';

const DEFAULT_MAX_HISTORY_ITEMS = 50;

interface UseQueryHistoryReturn {
  history: QueryHistory[];
  connectionHistory: QueryHistory[];
  addQuery: (query: Omit<QueryHistory, 'id' | 'timestamp'>) => void;
  updateQuery: (id: string, updates: Partial<QueryHistory>) => void;
  removeQuery: (id: string) => void;
  clearHistory: () => void;
  clearConnectionHistory: (connectionId: string) => void;
  getQueryById: (id: string) => QueryHistory | undefined;
  getRecentQueries: (limit?: number) => QueryHistory[];
  getSimilarQueries: (naturalLanguage: string, limit?: number) => QueryHistory[];
}

export function useQueryHistory(maxItems = DEFAULT_MAX_HISTORY_ITEMS): UseQueryHistoryReturn {
  const [history, setHistory] = useLocalStorage<QueryHistory[]>('ollama-query-history', []);
  const { activeConnectionId } = useConnections();
  const [connectionHistory, setConnectionHistory] = useState<QueryHistory[]>([]);

  // Filtrar historial por conexión activa
  useEffect(() => {
    if (activeConnectionId) {
      const filtered = history.filter(query => query.connectionId === activeConnectionId);
      setConnectionHistory(filtered);
    } else {
      setConnectionHistory([]);
    }
  }, [history, activeConnectionId]);

  // Agregar una nueva consulta al historial
  const addQuery = useCallback((query: Omit<QueryHistory, 'id' | 'timestamp'>) => {
    const newQuery: QueryHistory = {
      ...query,
      id: generateId(),
      timestamp: new Date()
    };

    setHistory(prev => {
      // Agregar la nueva consulta al principio
      const updated = [newQuery, ...prev];
      
      // Limitar el tamaño del historial
      if (updated.length > maxItems) {
        return updated.slice(0, maxItems);
      }
      
      return updated;
    });
  }, [setHistory, maxItems]);

  // Actualizar una consulta existente
  const updateQuery = useCallback((id: string, updates: Partial<QueryHistory>) => {
    setHistory(prev => 
      prev.map(query => 
        query.id === id 
          ? { ...query, ...updates }
          : query
      )
    );
  }, [setHistory]);

  // Eliminar una consulta del historial
  const removeQuery = useCallback((id: string) => {
    setHistory(prev => prev.filter(query => query.id !== id));
  }, [setHistory]);

  // Limpiar todo el historial
  const clearHistory = useCallback(() => {
    setHistory([]);
  }, [setHistory]);

  // Limpiar historial de una conexión específica
  const clearConnectionHistory = useCallback((connectionId: string) => {
    setHistory(prev => prev.filter(query => query.connectionId !== connectionId));
  }, [setHistory]);

  // Obtener una consulta por su ID
  const getQueryById = useCallback((id: string) => {
    return history.find(query => query.id === id);
  }, [history]);

  // Obtener consultas recientes
  const getRecentQueries = useCallback((limit = 10) => {
    if (!activeConnectionId) return [];
    
    return connectionHistory
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);
  }, [connectionHistory, activeConnectionId]);

  // Obtener consultas similares basadas en el texto de lenguaje natural
  const getSimilarQueries = useCallback((naturalLanguage: string, limit = 5) => {
    if (!activeConnectionId || !naturalLanguage.trim()) return [];
    
    // Palabras clave de la consulta actual (excluyendo palabras comunes)
    const keywords = extractKeywords(naturalLanguage.toLowerCase());
    
    // Si no hay palabras clave significativas, devolver consultas recientes
    if (keywords.length === 0) {
      return getRecentQueries(limit);
    }
    
    // Calcular similitud para cada consulta en el historial de la conexión actual
    const scoredQueries = connectionHistory.map(query => {
      const queryKeywords = extractKeywords(query.naturalLanguage.toLowerCase());
      const similarity = calculateSimilarity(keywords, queryKeywords);
      return { query, similarity };
    });
    
    // Ordenar por similitud y devolver las más relevantes
    return scoredQueries
      .sort((a, b) => b.similarity - a.similarity)
      .filter(item => item.similarity > 0.2) // Umbral mínimo de similitud
      .slice(0, limit)
      .map(item => item.query);
  }, [connectionHistory, activeConnectionId, getRecentQueries]);

  return {
    history,
    connectionHistory,
    addQuery,
    updateQuery,
    removeQuery,
    clearHistory,
    clearConnectionHistory,
    getQueryById,
    getRecentQueries,
    getSimilarQueries
  };
}

// Funciones de utilidad

// Generar ID único para consultas
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

// Extraer palabras clave significativas de un texto
function extractKeywords(text: string): string[] {
  // Lista de palabras comunes a ignorar (stop words)
  const stopWords = new Set([
    'a', 'al', 'algo', 'algunas', 'algunos', 'ante', 'antes', 'como', 'con', 'contra',
    'cual', 'cuando', 'de', 'del', 'desde', 'donde', 'durante', 'e', 'el', 'ella',
    'ellas', 'ellos', 'en', 'entre', 'era', 'erais', 'eran', 'eras', 'eres', 'es',
    'esa', 'esas', 'ese', 'eso', 'esos', 'esta', 'estaba', 'estabais', 'estaban',
    'estabas', 'estad', 'estada', 'estadas', 'estado', 'estados', 'estamos', 'estando',
    'estar', 'estaremos', 'estará', 'estarán', 'estarás', 'estaré', 'estaréis',
    'estaría', 'estaríais', 'estaríamos', 'estarían', 'estarías', 'estas', 'este',
    'estemos', 'esto', 'estos', 'estoy', 'estuve', 'estuviera', 'estuvierais',
    'estuvieran', 'estuvieras', 'estuvieron', 'estuviese', 'estuvieseis', 'estuviesen',
    'estuvieses', 'estuvimos', 'estuviste', 'estuvisteis', 'estuviéramos',
    'estuviésemos', 'estuvo', 'está', 'estábamos', 'estáis', 'están', 'estás', 'esté',
    'estéis', 'estén', 'estés', 'fue', 'fuera', 'fuerais', 'fueran', 'fueras',
    'fueron', 'fuese', 'fueseis', 'fuesen', 'fueses', 'fui', 'fuimos', 'fuiste',
    'fuisteis', 'fuéramos', 'fuésemos', 'ha', 'habida', 'habidas', 'habido', 'habidos',
    'habiendo', 'habremos', 'habrá', 'habrán', 'habrás', 'habré', 'habréis', 'habría',
    'habríais', 'habríamos', 'habrían', 'habrías', 'habéis', 'había', 'habíais',
    'habíamos', 'habían', 'habías', 'han', 'has', 'hasta', 'hay', 'haya', 'hayamos',
    'hayan', 'hayas', 'hayáis', 'he', 'hemos', 'hube', 'hubiera', 'hubierais',
    'hubieran', 'hubieras', 'hubieron', 'hubiese', 'hubieseis', 'hubiesen', 'hubieses',
    'hubimos', 'hubiste', 'hubisteis', 'hubiéramos', 'hubiésemos', 'hubo', 'la', 'las',
    'le', 'les', 'lo', 'los', 'me', 'mi', 'mis', 'mucho', 'muchos', 'muy', 'más',
    'mí', 'mía', 'mías', 'mío', 'míos', 'nada', 'ni', 'no', 'nos', 'nosotras',
    'nosotros', 'nuestra', 'nuestras', 'nuestro', 'nuestros', 'o', 'os', 'otra',
    'otras', 'otro', 'otros', 'para', 'pero', 'poco', 'por', 'porque', 'que',
    'quien', 'quienes', 'qué', 'se', 'sea', 'seamos', 'sean', 'seas', 'seremos',
    'será', 'serán', 'serás', 'seré', 'seréis', 'sería', 'seríais', 'seríamos',
    'serían', 'serías', 'seáis', 'si', 'sido', 'siendo', 'sin', 'sobre', 'sois',
    'somos', 'son', 'soy', 'su', 'sus', 'suya', 'suyas', 'suyo', 'suyos', 'sí', 'también',
    'tanto', 'te', 'tendremos', 'tendrá', 'tendrán', 'tendrás', 'tendré', 'tendréis',
    'tendría', 'tendríais', 'tendríamos', 'tendrían', 'tendrías', 'tened', 'tenemos',
    'tenga', 'tengamos', 'tengan', 'tengas', 'tengo', 'tengáis', 'tenida', 'tenidas',
    'tenido', 'tenidos', 'teniendo', 'tenéis', 'tenía', 'teníais', 'teníamos', 'tenían',
    'tenías', 'ti', 'tiene', 'tienen', 'tienes', 'todo', 'todos', 'tu', 'tus', 'tuve',
    'tuviera', 'tuvierais', 'tuvieran', 'tuvieras', 'tuvieron', 'tuviese', 'tuvieseis',
    'tuviesen', 'tuvieses', 'tuvimos', 'tuviste', 'tuvisteis', 'tuviéramos',
    'tuviésemos', 'tuvo', 'tuya', 'tuyas', 'tuyo', 'tuyos', 'tú', 'un', 'una', 'uno',
    'unos', 'vosotras', 'vosotros', 'vuestra', 'vuestras', 'vuestro', 'vuestros', 'y',
    'ya', 'yo', 'él', 'éramos',
    // English stop words
    'a', 'an', 'the', 'and', 'or', 'but', 'if', 'because', 'as', 'what', 'which',
    'this', 'that', 'these', 'those', 'then', 'just', 'so', 'than', 'such', 'both',
    'through', 'about', 'for', 'is', 'of', 'while', 'during', 'to', 'from', 'in',
    'out', 'on', 'off', 'over', 'under', 'again', 'further', 'then', 'once', 'here',
    'there', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few',
    'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own',
    'same', 'so', 'than', 'too', 'very', 'can', 'will', 'just', 'should', 'now',
    // SQL related common words
    'select', 'from', 'where', 'and', 'or', 'join', 'inner', 'outer', 'left', 'right',
    'on', 'group', 'by', 'having', 'order', 'desc', 'asc', 'limit', 'offset',
    'insert', 'update', 'delete', 'create', 'alter', 'drop', 'table', 'view', 'index',
    'into', 'values', 'set'
  ]);

  // Dividir el texto en palabras y filtrar stop words
  return text
    .replace(/[^\w\s]/g, ' ') // Eliminar puntuación
    .split(/\s+/)
    .filter(word => word.length > 2 && !stopWords.has(word.toLowerCase()))
    .filter(Boolean);
}

// Calcular similitud entre dos conjuntos de palabras clave
function calculateSimilarity(keywords1: string[], keywords2: string[]): number {
  if (keywords1.length === 0 || keywords2.length === 0) return 0;
  
  // Crear conjuntos para operaciones de intersección
  const set1 = new Set(keywords1);
  const set2 = new Set(keywords2);
  
  // Calcular intersección
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  
  // Coeficiente de Jaccard: tamaño de intersección / tamaño de unión
  const union = new Set([...set1, ...set2]);
  
  return intersection.size / union.size;
}

// Hook para obtener configuración de historial
export function useQueryHistoryConfig() {
  const [config, setConfig] = useLocalStorage<{
    maxHistoryItems: number;
    enableHistory: boolean;
    enableLearning: boolean;
    learningThreshold: number;
    applyPatterns: boolean;
  }>('ollama-history-config', {
    maxHistoryItems: DEFAULT_MAX_HISTORY_ITEMS,
    enableHistory: true,
    enableLearning: true,
    learningThreshold: 3,
    applyPatterns: true
  });

  const updateConfig = useCallback((updates: Partial<typeof config>) => {
    setConfig(prev => ({ ...prev, ...updates }));
  }, [setConfig]);

  return {
    config,
    updateConfig,
    setMaxHistoryItems: (max: number) => updateConfig({ maxHistoryItems: max }),
    setEnableHistory: (enabled: boolean) => updateConfig({ enableHistory: enabled }),
    setEnableLearning: (enabled: boolean) => updateConfig({ enableLearning: enabled }),
    setLearningThreshold: (threshold: number) => updateConfig({ learningThreshold: threshold }),
    setApplyPatterns: (apply: boolean) => updateConfig({ applyPatterns: apply })
  };
}