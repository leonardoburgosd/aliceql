/**
 * Sistema de consultas guardadas
 */

export interface SavedQuery {
  id: string;
  name: string;
  query: string;
  description?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  isFavorite: boolean;
}

export interface SavedQueriesState {
  queries: SavedQuery[];
  folders: SavedQueryFolder[];
}

export interface SavedQueryFolder {
  id: string;
  name: string;
  description?: string;
  queryIds: string[];
  createdAt: string;
}

/**
 * Utilidades para manejar consultas guardadas
 */
export class SavedQueriesManager {
  private static readonly STORAGE_KEY = 'sql-admin-saved-queries';

  /**
   * Obtiene todas las consultas guardadas
   */
  static getSavedQueries(): SavedQuery[] {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (!stored) return [];
      
      const data: SavedQueriesState = JSON.parse(stored);
      return data.queries || [];
    } catch (error) {
      console.error('Error loading saved queries:', error);
      return [];
    }
  }

  /**
   * Obtiene todas las carpetas
   */
  static getFolders(): SavedQueryFolder[] {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (!stored) return [];
      
      const data: SavedQueriesState = JSON.parse(stored);
      return data.folders || [];
    } catch (error) {
      console.error('Error loading folders:', error);
      return [];
    }
  }

  /**
   * Guarda una nueva consulta
   */
  static saveQuery(query: Omit<SavedQuery, 'id' | 'createdAt' | 'updatedAt'>): SavedQuery {
    const queries = this.getSavedQueries();
    const folders = this.getFolders();
    
    const newQuery: SavedQuery = {
      ...query,
      id: this.generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    const updatedQueries = [...queries, newQuery];
    this.saveToStorage({ queries: updatedQueries, folders });
    
    return newQuery;
  }

  /**
   * Actualiza una consulta existente
   */
  static updateQuery(id: string, updates: Partial<Omit<SavedQuery, 'id' | 'createdAt'>>): SavedQuery | null {
    const queries = this.getSavedQueries();
    const folders = this.getFolders();
    
    const queryIndex = queries.findIndex(q => q.id === id);
    if (queryIndex === -1) return null;
    
    const updatedQuery = {
      ...queries[queryIndex],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    queries[queryIndex] = updatedQuery;
    this.saveToStorage({ queries, folders });
    
    return updatedQuery;
  }

  /**
   * Elimina una consulta
   */
  static deleteQuery(id: string): boolean {
    const queries = this.getSavedQueries();
    const folders = this.getFolders();
    
    const filteredQueries = queries.filter(q => q.id !== id);
    
    // Remover de carpetas también
    const updatedFolders = folders.map(folder => ({
      ...folder,
      queryIds: folder.queryIds.filter(qId => qId !== id)
    }));
    
    this.saveToStorage({ queries: filteredQueries, folders: updatedFolders });
    return true;
  }

  /**
   * Busca consultas por texto
   */
  static searchQueries(searchTerm: string): SavedQuery[] {
    const queries = this.getSavedQueries();
    const term = searchTerm.toLowerCase();
    
    return queries.filter(query => 
      query.name.toLowerCase().includes(term) ||
      query.query.toLowerCase().includes(term) ||
      query.description?.toLowerCase().includes(term) ||
      query.tags.some(tag => tag.toLowerCase().includes(term))
    );
  }

  /**
   * Obtiene consultas favoritas
   */
  static getFavoriteQueries(): SavedQuery[] {
    return this.getSavedQueries().filter(q => q.isFavorite);
  }

  /**
   * Obtiene consultas por etiqueta
   */
  static getQueriesByTag(tag: string): SavedQuery[] {
    return this.getSavedQueries().filter(q => q.tags.includes(tag));
  }

  /**
   * Obtiene todas las etiquetas únicas
   */
  static getAllTags(): string[] {
    const queries = this.getSavedQueries();
    const allTags = queries.flatMap(q => q.tags);
    return Array.from(new Set(allTags)).sort();
  }

  /**
   * Crea una nueva carpeta
   */
  static createFolder(folder: Omit<SavedQueryFolder, 'id' | 'createdAt'>): SavedQueryFolder {
    const queries = this.getSavedQueries();
    const folders = this.getFolders();
    
    const newFolder: SavedQueryFolder = {
      ...folder,
      id: this.generateId(),
      createdAt: new Date().toISOString(),
    };
    
    const updatedFolders = [...folders, newFolder];
    this.saveToStorage({ queries, folders: updatedFolders });
    
    return newFolder;
  }

  /**
   * Agrega una consulta a una carpeta
   */
  static addQueryToFolder(queryId: string, folderId: string): boolean {
    const queries = this.getSavedQueries();
    const folders = this.getFolders();
    
    const folderIndex = folders.findIndex(f => f.id === folderId);
    if (folderIndex === -1) return false;
    
    if (!folders[folderIndex].queryIds.includes(queryId)) {
      folders[folderIndex].queryIds.push(queryId);
      this.saveToStorage({ queries, folders });
    }
    
    return true;
  }

  /**
   * Exporta todas las consultas guardadas
   */
  static exportQueries(): string {
    const data = {
      queries: this.getSavedQueries(),
      folders: this.getFolders(),
      exportedAt: new Date().toISOString(),
      version: '1.0'
    };
    
    return JSON.stringify(data, null, 2);
  }

  /**
   * Importa consultas guardadas
   */
  static importQueries(jsonData: string): { success: boolean; imported: number; errors: string[] } {
    try {
      const data = JSON.parse(jsonData);
      const errors: string[] = [];
      let imported = 0;
      
      if (data.queries && Array.isArray(data.queries)) {
        const currentQueries = this.getSavedQueries();
        const currentFolders = this.getFolders();
        
        // Importar consultas
        const newQueries = data.queries.map((q: any) => {
          try {
            return {
              ...q,
              id: this.generateId(), // Generar nuevo ID para evitar conflictos
              createdAt: q.createdAt || new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
          } catch (error) {
            errors.push(`Error importing query: ${q.name || 'Unknown'}`);
            return null;
          }
        }).filter(Boolean);
        
        imported = newQueries.length;
        
        this.saveToStorage({ 
          queries: [...currentQueries, ...newQueries],
          folders: currentFolders 
        });
      }
      
      return { success: true, imported, errors };
    } catch (error) {
      return { 
        success: false, 
        imported: 0, 
        errors: ['Invalid JSON format'] 
      };
    }
  }

  /**
   * Genera un ID único
   */
  private static generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Guarda datos en localStorage
   */
  private static saveToStorage(data: SavedQueriesState): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Error saving to localStorage:', error);
      throw new Error('No se pudo guardar la consulta');
    }
  }
}