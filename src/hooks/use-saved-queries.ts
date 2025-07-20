'use client';

import { useState, useEffect, useCallback } from 'react';
import { SavedQuery, SavedQueryFolder, SavedQueriesManager } from '@/lib/saved-queries';

export function useSavedQueries() {
  const [queries, setQueries] = useState<SavedQuery[]>([]);
  const [folders, setFolders] = useState<SavedQueryFolder[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Cargar consultas al inicializar
  const loadQueries = useCallback(() => {
    setIsLoading(true);
    try {
      const savedQueries = SavedQueriesManager.getSavedQueries();
      const savedFolders = SavedQueriesManager.getFolders();
      setQueries(savedQueries);
      setFolders(savedFolders);
    } catch (error) {
      console.error('Error loading saved queries:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueries();
  }, [loadQueries]);

  // Guardar nueva consulta
  const saveQuery = useCallback((queryData: Omit<SavedQuery, 'id' | 'createdAt' | 'updatedAt'>) => {
    try {
      const newQuery = SavedQueriesManager.saveQuery(queryData);
      setQueries(prev => [...prev, newQuery]);
      return { success: true, query: newQuery };
    } catch (error) {
      console.error('Error saving query:', error);
      return { success: false, error: 'No se pudo guardar la consulta' };
    }
  }, []);

  // Actualizar consulta
  const updateQuery = useCallback((id: string, updates: Partial<Omit<SavedQuery, 'id' | 'createdAt'>>) => {
    try {
      const updatedQuery = SavedQueriesManager.updateQuery(id, updates);
      if (updatedQuery) {
        setQueries(prev => prev.map(q => q.id === id ? updatedQuery : q));
        return { success: true, query: updatedQuery };
      }
      return { success: false, error: 'Consulta no encontrada' };
    } catch (error) {
      console.error('Error updating query:', error);
      return { success: false, error: 'No se pudo actualizar la consulta' };
    }
  }, []);

  // Eliminar consulta
  const deleteQuery = useCallback((id: string) => {
    try {
      const success = SavedQueriesManager.deleteQuery(id);
      if (success) {
        setQueries(prev => prev.filter(q => q.id !== id));
        return { success: true };
      }
      return { success: false, error: 'No se pudo eliminar la consulta' };
    } catch (error) {
      console.error('Error deleting query:', error);
      return { success: false, error: 'No se pudo eliminar la consulta' };
    }
  }, []);

  // Buscar consultas
  const searchQueries = useCallback((searchTerm: string) => {
    return SavedQueriesManager.searchQueries(searchTerm);
  }, []);

  // Obtener consultas favoritas
  const getFavoriteQueries = useCallback(() => {
    return queries.filter(q => q.isFavorite);
  }, [queries]);

  // Obtener consultas por etiqueta
  const getQueriesByTag = useCallback((tag: string) => {
    return queries.filter(q => q.tags.includes(tag));
  }, [queries]);

  // Obtener todas las etiquetas
  const getAllTags = useCallback(() => {
    return SavedQueriesManager.getAllTags();
  }, []);

  // Alternar favorito
  const toggleFavorite = useCallback((id: string) => {
    const query = queries.find(q => q.id === id);
    if (query) {
      return updateQuery(id, { isFavorite: !query.isFavorite });
    }
    return { success: false, error: 'Consulta no encontrada' };
  }, [queries, updateQuery]);

  // Crear carpeta
  const createFolder = useCallback((folderData: Omit<SavedQueryFolder, 'id' | 'createdAt'>) => {
    try {
      const newFolder = SavedQueriesManager.createFolder(folderData);
      setFolders(prev => [...prev, newFolder]);
      return { success: true, folder: newFolder };
    } catch (error) {
      console.error('Error creating folder:', error);
      return { success: false, error: 'No se pudo crear la carpeta' };
    }
  }, []);

  // Exportar consultas
  const exportQueries = useCallback(() => {
    try {
      return SavedQueriesManager.exportQueries();
    } catch (error) {
      console.error('Error exporting queries:', error);
      throw new Error('No se pudieron exportar las consultas');
    }
  }, []);

  // Importar consultas
  const importQueries = useCallback((jsonData: string) => {
    try {
      const result = SavedQueriesManager.importQueries(jsonData);
      if (result.success) {
        loadQueries(); // Recargar después de importar
      }
      return result;
    } catch (error) {
      console.error('Error importing queries:', error);
      return { 
        success: false, 
        imported: 0, 
        errors: ['Error al importar las consultas'] 
      };
    }
  }, [loadQueries]);

  return {
    // Estado
    queries,
    folders,
    isLoading,
    
    // Acciones
    saveQuery,
    updateQuery,
    deleteQuery,
    toggleFavorite,
    
    // Búsqueda y filtros
    searchQueries,
    getFavoriteQueries,
    getQueriesByTag,
    getAllTags,
    
    // Carpetas
    createFolder,
    
    // Importar/Exportar
    exportQueries,
    importQueries,
    
    // Utilidades
    loadQueries,
  };
}