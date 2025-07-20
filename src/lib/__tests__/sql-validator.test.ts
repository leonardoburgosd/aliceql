import { SQLValidator, SecurityIssueType } from '../sql-validator';
import type { DatabaseSchema } from '../types';

describe('SQLValidator', () => {
  // Sample database schema for testing
  const sampleSchema: DatabaseSchema = {
    tables: [
      {
        name: 'users',
        schema: 'public',
        columns: [
          { name: 'id', type: 'int', isPrimaryKey: true },
          { name: 'name', type: 'varchar' },
          { name: 'email', type: 'varchar' },
          { name: 'password_hash', type: 'varchar' },
          { name: 'created_at', type: 'timestamp' },
        ],
      },
      {
        name: 'products',
        schema: 'public',
        columns: [
          { name: 'id', type: 'int', isPrimaryKey: true },
          { name: 'name', type: 'varchar' },
          { name: 'price', type: 'decimal' },
          { name: 'category', type: 'varchar' },
          { name: 'stock', type: 'int' },
        ],
      },
      {
        name: 'orders',
        schema: 'public',
        columns: [
          { name: 'id', type: 'int', isPrimaryKey: true },
          { name: 'user_id', type: 'int', isForeignKey: true },
          { name: 'total', type: 'decimal' },
          { name: 'status', type: 'varchar' },
          { name: 'created_at', type: 'timestamp' },
        ],
      },
    ],
    relations: [
      {
        fromTable: 'orders',
        fromColumn: 'user_id',
        toTable: 'users',
        toColumn: 'id',
      },
    ],
    procedures: [],
  };

  describe('validateSQL', () => {
    it('should validate a correct SQL query', () => {
      const sql = 'SELECT id, name, email FROM users WHERE created_at > NOW() - INTERVAL 1 DAY';
      const result = SQLValidator.validateSQL(sql);
      
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.sanitizedSQL).toBe(sql);
    });

    it('should detect syntax errors', () => {
      const sql = 'SELECT FROM users WHERE';
      const result = SQLValidator.validateSQL(sql);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should detect unbalanced parentheses', () => {
      const sql = 'SELECT * FROM users WHERE (id = 1';
      const result = SQLValidator.validateSQL(sql);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.includes('Unbalanced parentheses'))).toBe(true);
    });

    it('should detect dangerous operations', () => {
      const sql = 'SELECT * FROM users; DROP TABLE users';
      const result = SQLValidator.validateSQL(sql);
      
      expect(result.isValid).toBe(false);
      expect(result.securityIssues.length).toBeGreaterThan(0);
      expect(result.securityIssues[0].type).toBe(SecurityIssueType.DANGEROUS_OPERATION);
      expect(result.securityIssues[0].severity).toBe('critical');
    });

    it('should detect SQL injection patterns', () => {
      const sql = "SELECT * FROM users WHERE username = 'admin' OR 1=1";
      const result = SQLValidator.validateSQL(sql);
      
      expect(result.securityIssues.some(issue => issue.type === SecurityIssueType.SQL_INJECTION)).toBe(true);
    });

    it('should validate against schema', () => {
      const sql = 'SELECT id, name, email, nonexistent_column FROM users';
      const result = SQLValidator.validateSQL(sql, sampleSchema);
      
      expect(result.warnings.some(w => w.includes("Column 'nonexistent_column'"))).toBe(true);
    });

    it('should check permissions', () => {
      const sql = 'INSERT INTO users (name, email) VALUES ("Test", "test@example.com")';
      const result = SQLValidator.validateSQL(sql, sampleSchema, ['read_only']);
      
      expect(result.isValid).toBe(false);
      expect(result.securityIssues.some(issue => issue.type === SecurityIssueType.PERMISSION_VIOLATION)).toBe(true);
    });

    it('should detect excessive data retrieval', () => {
      const sql = 'SELECT * FROM users';
      const result = SQLValidator.validateSQL(sql);
      
      expect(result.securityIssues.some(issue => issue.type === SecurityIssueType.EXCESSIVE_DATA)).toBe(true);
    });

    it('should detect resource exhaustion risks', () => {
      const sql = 'SELECT * FROM users LIMIT 10000000';
      const result = SQLValidator.validateSQL(sql);
      
      expect(result.securityIssues.some(issue => issue.type === SecurityIssueType.RESOURCE_EXHAUSTION)).toBe(true);
    });

    it('should handle empty input', () => {
      const result = SQLValidator.validateSQL('');
      
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should clean markdown formatting', () => {
      const sql = '```sql\nSELECT id, name FROM users\n```';
      const result = SQLValidator.validateSQL(sql);
      
      expect(result.sanitizedSQL).toBe('SELECT id, name FROM users');
    });
  });

  describe('sanitizeSQL', () => {
    it('should sanitize dangerous SQL', () => {
      const sql = 'SELECT * FROM users; DROP TABLE users';
      const sanitized = SQLValidator.sanitizeSQL(sql);
      
      expect(sanitized).toBe('SELECT * FROM users');
    });

    it('should comment out dangerous operations', () => {
      const sql = 'DROP TABLE users';
      const sanitized = SQLValidator.sanitizeSQL(sql);
      
      expect(sanitized).toContain('-- DROP');
    });

    it('should handle empty input', () => {
      const sanitized = SQLValidator.sanitizeSQL('');
      
      expect(sanitized).toBe('');
    });

    it('should clean markdown formatting', () => {
      const sql = '```sql\nSELECT id, name FROM users\n```';
      const sanitized = SQLValidator.sanitizeSQL(sql);
      
      expect(sanitized).toBe('SELECT id, name FROM users');
    });
  });
});