import { QueryImprovementSystem } from '../query-improvement-system';
import type { QueryHistory } from '../types';

describe('QueryImprovementSystem', () => {
  // Sample query history for testing
  const sampleHistory: QueryHistory[] = [
    {
      id: '1',
      naturalLanguage: 'Mostrar todos los usuarios que se registraron el mes pasado',
      generatedSQL: 'SELECT * FROM users WHERE created_at > DATE_SUB(NOW(), INTERVAL 1 MONTH)',
      finalSQL: 'SELECT id, name, email FROM users WHERE created_at > DATE_SUB(NOW(), INTERVAL 1 MONTH)',
      wasModified: true,
      timestamp: new Date('2023-01-01'),
      connectionId: 'conn1'
    },
    {
      id: '2',
      naturalLanguage: 'Listar todos los productos con precio mayor a 100',
      generatedSQL: 'SELECT * FROM products WHERE price > 100',
      finalSQL: 'SELECT id, name, price, category FROM products WHERE price > 100 ORDER BY price ASC',
      wasModified: true,
      timestamp: new Date('2023-01-02'),
      connectionId: 'conn1'
    },
    {
      id: '3',
      naturalLanguage: 'Mostrar pedidos de la semana pasada',
      generatedSQL: 'SELECT * FROM orders WHERE created_at > DATE_SUB(NOW(), INTERVAL 1 WEEK)',
      finalSQL: 'SELECT o.id, o.total, c.name FROM orders o JOIN customers c ON o.customer_id = c.id WHERE o.created_at > DATE_SUB(NOW(), INTERVAL 1 WEEK)',
      wasModified: true,
      timestamp: new Date('2023-01-03'),
      connectionId: 'conn1'
    },
    {
      id: '4',
      naturalLanguage: 'Contar productos por categoría',
      generatedSQL: 'SELECT category, COUNT(*) as count FROM products GROUP BY category',
      finalSQL: 'SELECT category, COUNT(*) as count FROM products GROUP BY category',
      wasModified: false,
      timestamp: new Date('2023-01-04'),
      connectionId: 'conn1'
    },
    {
      id: '5',
      naturalLanguage: 'Mostrar usuarios activos',
      generatedSQL: 'SELECT * FROM users WHERE active = true',
      finalSQL: 'SELECT id, name, email FROM users WHERE active = true LIMIT 100',
      wasModified: true,
      timestamp: new Date('2023-01-05'),
      connectionId: 'conn1'
    },
    {
      id: '6',
      naturalLanguage: 'Listar productos agotados',
      generatedSQL: 'SELECT * FROM products WHERE stock = 0',
      finalSQL: 'SELECT id, name, category, price FROM products WHERE stock = 0 ORDER BY name ASC',
      wasModified: true,
      timestamp: new Date('2023-01-06'),
      connectionId: 'conn1'
    }
  ];

  describe('generateLearningInsights', () => {
    it('should generate insights from query history', () => {
      const insights = QueryImprovementSystem.generateLearningInsights(sampleHistory);
      
      // Should generate at least one insight
      expect(insights.length).toBeGreaterThan(0);
      
      // Each insight should have the required properties
      insights.forEach(insight => {
        expect(insight).toHaveProperty('type');
        expect(insight).toHaveProperty('description');
        expect(insight).toHaveProperty('confidence');
        expect(insight).toHaveProperty('suggestion');
      });
    });

    it('should return empty array for insufficient history', () => {
      const insights = QueryImprovementSystem.generateLearningInsights(sampleHistory.slice(0, 2));
      expect(insights).toEqual([]);
    });
  });

  describe('enhancePromptWithHistory', () => {
    it('should enhance prompt with historical context', () => {
      const naturalLanguage = 'Mostrar usuarios que se registraron este mes';
      const enhancedPrompt = QueryImprovementSystem.enhancePromptWithHistory(naturalLanguage, sampleHistory);
      
      // Should include the original query
      expect(enhancedPrompt).toContain(naturalLanguage);
      
      // Should include context from history
      expect(enhancedPrompt).toContain('Contexto histórico');
    });

    it('should return original prompt when no relevant history exists', () => {
      const naturalLanguage = 'Algo completamente diferente sin consultas similares';
      const enhancedPrompt = QueryImprovementSystem.enhancePromptWithHistory(naturalLanguage, sampleHistory);
      
      // Should just return the original query
      expect(enhancedPrompt).toBe(naturalLanguage);
    });

    it('should return original prompt when history is empty', () => {
      const naturalLanguage = 'Mostrar usuarios';
      const enhancedPrompt = QueryImprovementSystem.enhancePromptWithHistory(naturalLanguage, []);
      
      // Should just return the original query
      expect(enhancedPrompt).toBe(naturalLanguage);
    });
  });

  describe('suggestQueryImprovements', () => {
    it('should suggest improvements for a generated query', () => {
      const generatedSQL = 'SELECT * FROM users WHERE active = true';
      const naturalLanguage = 'Mostrar usuarios activos';
      
      const suggestions = QueryImprovementSystem.suggestQueryImprovements(
        generatedSQL, 
        naturalLanguage, 
        sampleHistory
      );
      
      // Should provide at least one suggestion
      expect(suggestions.length).toBeGreaterThan(0);
      
      // Should suggest specific columns based on history
      expect(suggestions.some(s => s.includes('columnas'))).toBeTruthy();
    });

    it('should return empty array for insufficient history', () => {
      const generatedSQL = 'SELECT * FROM users';
      const naturalLanguage = 'Mostrar usuarios';
      
      const suggestions = QueryImprovementSystem.suggestQueryImprovements(
        generatedSQL, 
        naturalLanguage, 
        sampleHistory.slice(0, 2)
      );
      
      expect(suggestions).toEqual([]);
    });
  });

  describe('improveGeneratedQuery', () => {
    it('should improve column selection based on history', () => {
      const generatedSQL = 'SELECT * FROM users WHERE active = true';
      const naturalLanguage = 'Mostrar usuarios activos';
      
      const improvedSQL = QueryImprovementSystem.improveGeneratedQuery(
        generatedSQL, 
        naturalLanguage, 
        sampleHistory
      );
      
      // Should not contain SELECT *
      expect(improvedSQL).not.toContain('SELECT *');
      
      // Should include specific columns
      expect(improvedSQL).toContain('SELECT id, name, email');
    });

    it('should not modify query with insufficient history', () => {
      const generatedSQL = 'SELECT * FROM customers';
      const naturalLanguage = 'Mostrar clientes';
      
      const improvedSQL = QueryImprovementSystem.improveGeneratedQuery(
        generatedSQL, 
        naturalLanguage, 
        sampleHistory.slice(0, 2)
      );
      
      // Should return the original query
      expect(improvedSQL).toBe(generatedSQL);
    });

    it('should add LIMIT clause based on history patterns', () => {
      // Create history with consistent LIMIT usage
      const limitHistory = [
        ...sampleHistory,
        {
          id: '7',
          naturalLanguage: 'Mostrar productos populares',
          generatedSQL: 'SELECT * FROM products WHERE popular = true',
          finalSQL: 'SELECT id, name FROM products WHERE popular = true LIMIT 100',
          wasModified: true,
          timestamp: new Date('2023-01-07'),
          connectionId: 'conn1'
        },
        {
          id: '8',
          naturalLanguage: 'Listar categorías',
          generatedSQL: 'SELECT * FROM categories',
          finalSQL: 'SELECT id, name FROM categories LIMIT 100',
          wasModified: true,
          timestamp: new Date('2023-01-08'),
          connectionId: 'conn1'
        }
      ];
      
      const generatedSQL = 'SELECT id, name FROM users WHERE active = true';
      const naturalLanguage = 'Mostrar usuarios activos';
      
      const improvedSQL = QueryImprovementSystem.improveGeneratedQuery(
        generatedSQL, 
        naturalLanguage, 
        limitHistory
      );
      
      // Should add LIMIT clause
      expect(improvedSQL).toContain('LIMIT');
    });
  });
});