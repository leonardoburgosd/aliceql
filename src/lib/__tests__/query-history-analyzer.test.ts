import { QueryHistoryAnalyzer } from '../query-history-analyzer';
import type { QueryHistory } from '../types';

describe('QueryHistoryAnalyzer', () => {
  // Sample query history for testing
  const sampleHistory: QueryHistory[] = [
    {
      id: '1',
      naturalLanguage: 'Show me all users who registered last month',
      generatedSQL: 'SELECT * FROM users WHERE created_at > DATE_SUB(NOW(), INTERVAL 1 MONTH)',
      finalSQL: 'SELECT id, name, email FROM users WHERE created_at > DATE_SUB(NOW(), INTERVAL 1 MONTH)',
      wasModified: true,
      timestamp: new Date('2023-01-01'),
      connectionId: 'conn1'
    },
    {
      id: '2',
      naturalLanguage: 'List all products with price greater than 100',
      generatedSQL: 'SELECT * FROM products WHERE price > 100',
      finalSQL: 'SELECT id, name, price, category FROM products WHERE price > 100 ORDER BY price ASC',
      wasModified: true,
      timestamp: new Date('2023-01-02'),
      connectionId: 'conn1'
    },
    {
      id: '3',
      naturalLanguage: 'Show me orders from last week',
      generatedSQL: 'SELECT * FROM orders WHERE created_at > DATE_SUB(NOW(), INTERVAL 1 WEEK)',
      finalSQL: 'SELECT o.id, o.total, c.name FROM orders o JOIN customers c ON o.customer_id = c.id WHERE o.created_at > DATE_SUB(NOW(), INTERVAL 1 WEEK)',
      wasModified: true,
      timestamp: new Date('2023-01-03'),
      connectionId: 'conn1'
    },
    {
      id: '4',
      naturalLanguage: 'Count products by category',
      generatedSQL: 'SELECT category, COUNT(*) as count FROM products GROUP BY category',
      finalSQL: 'SELECT category, COUNT(*) as count FROM products GROUP BY category',
      wasModified: false,
      timestamp: new Date('2023-01-04'),
      connectionId: 'conn1'
    },
    {
      id: '5',
      naturalLanguage: 'Show active users',
      generatedSQL: 'SELECT * FROM users WHERE active = true',
      finalSQL: 'SELECT id, name, email FROM users WHERE active = true LIMIT 100',
      wasModified: true,
      timestamp: new Date('2023-01-05'),
      connectionId: 'conn1'
    },
    {
      id: '6',
      naturalLanguage: 'List out of stock products',
      generatedSQL: 'SELECT * FROM products WHERE stock = 0',
      finalSQL: 'SELECT id, name, category FROM products WHERE stock = 0 ORDER BY name',
      wasModified: true,
      timestamp: new Date('2023-01-06'),
      connectionId: 'conn1'
    }
  ];

  describe('analyzeModifications', () => {
    it('should identify patterns in modified queries', () => {
      const result = QueryHistoryAnalyzer.analyzeModifications(sampleHistory);
      
      // Expect to find patterns since we have multiple modified queries
      expect(result.patterns.length).toBeGreaterThan(0);
      expect(result.suggestions.length).toBeGreaterThan(0);
      
      // Check for specific patterns we expect to find
      const patternDescriptions = result.patterns.map(p => p.description);
      expect(patternDescriptions.some(desc => desc.includes('SELECT *'))).toBeTruthy();
      expect(patternDescriptions.some(desc => desc.includes('specific columns'))).toBeTruthy();
    });

    it('should detect ORDER BY pattern', () => {
      // Create history with consistent ORDER BY usage
      const orderByHistory = sampleHistory.filter(item => 
        item.finalSQL.includes('ORDER BY')
      );
      
      const result = QueryHistoryAnalyzer.analyzeModifications(orderByHistory);
      
      // Should detect ORDER BY pattern
      expect(result.patterns.some(p => p.description.includes('ORDER BY'))).toBeTruthy();
      expect(result.suggestions.some(s => s.includes('ORDER BY'))).toBeTruthy();
    });

    it('should detect LIMIT pattern', () => {
      // Create history with consistent LIMIT usage
      const limitHistory = [
        {
          id: '7',
          naturalLanguage: 'Show active users',
          generatedSQL: 'SELECT * FROM users WHERE active = true',
          finalSQL: 'SELECT id, name FROM users WHERE active = true LIMIT 100',
          wasModified: true,
          timestamp: new Date('2023-01-07'),
          connectionId: 'conn1'
        },
        {
          id: '8',
          naturalLanguage: 'List categories',
          generatedSQL: 'SELECT * FROM categories',
          finalSQL: 'SELECT id, name FROM categories LIMIT 100',
          wasModified: true,
          timestamp: new Date('2023-01-08'),
          connectionId: 'conn1'
        },
        {
          id: '9',
          naturalLanguage: 'Show recent orders',
          generatedSQL: 'SELECT * FROM orders ORDER BY created_at DESC',
          finalSQL: 'SELECT id, total FROM orders ORDER BY created_at DESC LIMIT 100',
          wasModified: true,
          timestamp: new Date('2023-01-09'),
          connectionId: 'conn1'
        }
      ];
      
      const result = QueryHistoryAnalyzer.analyzeModifications(limitHistory);
      
      // Should detect LIMIT pattern
      expect(result.patterns.some(p => p.description.includes('LIMIT'))).toBeTruthy();
      expect(result.suggestions.some(s => s.includes('LIMIT'))).toBeTruthy();
    });

    it('should detect JOIN pattern', () => {
      // Create history with consistent JOIN usage
      const joinHistory = [
        {
          id: '10',
          naturalLanguage: 'Show orders with customer names',
          generatedSQL: 'SELECT * FROM orders',
          finalSQL: 'SELECT o.id, o.total, c.name FROM orders o JOIN customers c ON o.customer_id = c.id',
          wasModified: true,
          timestamp: new Date('2023-01-10'),
          connectionId: 'conn1'
        },
        {
          id: '11',
          naturalLanguage: 'List products with supplier info',
          generatedSQL: 'SELECT * FROM products',
          finalSQL: 'SELECT p.id, p.name, s.name as supplier FROM products p JOIN suppliers s ON p.supplier_id = s.id',
          wasModified: true,
          timestamp: new Date('2023-01-11'),
          connectionId: 'conn1'
        }
      ];
      
      const result = QueryHistoryAnalyzer.analyzeModifications(joinHistory);
      
      // Should detect JOIN pattern
      expect(result.patterns.some(p => p.description.includes('JOIN'))).toBeTruthy();
    });

    it('should return empty results for insufficient history', () => {
      const result = QueryHistoryAnalyzer.analyzeModifications(sampleHistory.slice(0, 2));
      
      // Expect no patterns with only 2 modified queries
      expect(result.patterns).toEqual([]);
      expect(result.suggestions).toEqual([]);
    });

    it('should handle empty history', () => {
      const result = QueryHistoryAnalyzer.analyzeModifications([]);
      
      expect(result.patterns).toEqual([]);
      expect(result.suggestions).toEqual([]);
    });
  });

  describe('extractContextForPrompt', () => {
    it('should extract context from similar queries', () => {
      const context = QueryHistoryAnalyzer.extractContextForPrompt(
        'Show me users who registered this month',
        sampleHistory
      );
      
      // Should include the similar query about users registering
      expect(context).toContain('Show me all users who registered last month');
      expect(context).toContain('SELECT id, name, email FROM users');
    });

    it('should include multiple similar queries when available', () => {
      const context = QueryHistoryAnalyzer.extractContextForPrompt(
        'Show me all users',
        sampleHistory
      );
      
      // Should include multiple queries about users
      expect(context.split('Example').length).toBeGreaterThan(2);
    });

    it('should prioritize more recent queries', () => {
      // Create history with different timestamps
      const chronologicalHistory = [
        {
          id: '12',
          naturalLanguage: 'Old query about users',
          generatedSQL: 'SELECT * FROM users',
          finalSQL: 'SELECT id FROM users',
          wasModified: true,
          timestamp: new Date('2022-01-01'), // Older
          connectionId: 'conn1'
        },
        {
          id: '13',
          naturalLanguage: 'Recent query about users',
          generatedSQL: 'SELECT * FROM users',
          finalSQL: 'SELECT name FROM users',
          wasModified: true,
          timestamp: new Date('2023-01-01'), // Newer
          connectionId: 'conn1'
        }
      ];
      
      const context = QueryHistoryAnalyzer.extractContextForPrompt(
        'Show me users',
        chronologicalHistory
      );
      
      // Recent query should appear first
      const firstExampleIndex = context.indexOf('Example 1:');
      const recentQueryIndex = context.indexOf('Recent query about users');
      const oldQueryIndex = context.indexOf('Old query about users');
      
      expect(firstExampleIndex).toBeLessThan(recentQueryIndex);
      expect(recentQueryIndex).toBeLessThan(oldQueryIndex);
    });

    it('should return empty string for no similar queries', () => {
      const context = QueryHistoryAnalyzer.extractContextForPrompt(
        'Something completely different with no similar queries',
        sampleHistory
      );
      
      expect(context).toBe('');
    });

    it('should handle empty history', () => {
      const context = QueryHistoryAnalyzer.extractContextForPrompt(
        'Show me users',
        []
      );
      
      expect(context).toBe('');
    });
  });

  describe('findSimilarQueries', () => {
    it('should find similar queries based on keywords', () => {
      const similar = QueryHistoryAnalyzer.findSimilarQueries(
        'Show me all users who signed up recently',
        sampleHistory,
        2
      );
      
      // Should find the query about users registering
      expect(similar.length).toBeGreaterThan(0);
      expect(similar[0].naturalLanguage).toContain('users');
    });

    it('should limit results to specified number', () => {
      const similar = QueryHistoryAnalyzer.findSimilarQueries(
        'Show me data about products and orders',
        sampleHistory,
        1
      );
      
      // Should only return 1 result even though multiple matches exist
      expect(similar.length).toBe(1);
    });

    it('should sort results by relevance', () => {
      const similar = QueryHistoryAnalyzer.findSimilarQueries(
        'Show me all users',
        sampleHistory,
        3
      );
      
      // First result should be most relevant to "users"
      expect(similar[0].naturalLanguage.toLowerCase()).toContain('users');
    });

    it('should handle queries with multiple entities', () => {
      const similar = QueryHistoryAnalyzer.findSimilarQueries(
        'Show me users who ordered products last month',
        sampleHistory,
        3
      );
      
      // Should find queries related to both users and orders/products
      const hasUserQuery = similar.some(q => q.naturalLanguage.toLowerCase().includes('user'));
      const hasOrderOrProductQuery = similar.some(q => 
        q.naturalLanguage.toLowerCase().includes('order') || 
        q.naturalLanguage.toLowerCase().includes('product')
      );
      
      expect(hasUserQuery || hasOrderOrProductQuery).toBeTruthy();
    });

    it('should return empty array for no matches', () => {
      const similar = QueryHistoryAnalyzer.findSimilarQueries(
        'Something completely unrelated to any existing query',
        sampleHistory,
        3
      );
      
      expect(similar).toEqual([]);
    });

    it('should handle empty history', () => {
      const similar = QueryHistoryAnalyzer.findSimilarQueries(
        'Show me users',
        [],
        3
      );
      
      expect(similar).toEqual([]);
    });
  });

  describe('calculateQuerySimilarity', () => {
    it('should calculate higher similarity for closely related queries', () => {
      // Access private method using type assertion
      const calculateSimilarity = (QueryHistoryAnalyzer as any).calculateQuerySimilarity;
      
      const similarity1 = calculateSimilarity(
        'Show me all users who registered last month',
        'Show me users who registered this month'
      );
      
      const similarity2 = calculateSimilarity(
        'Show me all users who registered last month',
        'List products with price greater than 100'
      );
      
      // First pair should have higher similarity
      expect(similarity1).toBeGreaterThan(similarity2);
    });

    it('should handle exact matches', () => {
      // Access private method using type assertion
      const calculateSimilarity = (QueryHistoryAnalyzer as any).calculateQuerySimilarity;
      
      const similarity = calculateSimilarity(
        'Show me all users',
        'Show me all users'
      );
      
      // Should be maximum similarity
      expect(similarity).toBe(1);
    });

    it('should handle completely different queries', () => {
      // Access private method using type assertion
      const calculateSimilarity = (QueryHistoryAnalyzer as any).calculateQuerySimilarity;
      
      const similarity = calculateSimilarity(
        'Show me all users',
        'XYZ ABC 123'
      );
      
      // Should be very low similarity
      expect(similarity).toBeLessThan(0.2);
    });
  });

  describe('detectCommonModificationPatterns', () => {
    it('should detect column selection patterns', () => {
      // Create history with consistent column selection modifications
      const columnSelectionHistory = sampleHistory.filter(item => 
        item.generatedSQL.includes('SELECT *') && 
        !item.finalSQL.includes('SELECT *')
      );
      
      // Access private method using type assertion
      const detectPatterns = (QueryHistoryAnalyzer as any).detectCommonModificationPatterns;
      
      const patterns = detectPatterns(columnSelectionHistory);
      
      // Should detect column selection pattern
      expect(patterns.some(p => p.description.includes('specific columns'))).toBeTruthy();
    });

    it('should detect ordering patterns', () => {
      // Create history with consistent ORDER BY additions
      const orderByHistory = sampleHistory.filter(item => 
        !item.generatedSQL.includes('ORDER BY') && 
        item.finalSQL.includes('ORDER BY')
      );
      
      // Access private method using type assertion
      const detectPatterns = (QueryHistoryAnalyzer as any).detectCommonModificationPatterns;
      
      const patterns = detectPatterns(orderByHistory);
      
      // Should detect ORDER BY pattern
      expect(patterns.some(p => p.description.includes('ORDER BY'))).toBeTruthy();
    });
  });
});