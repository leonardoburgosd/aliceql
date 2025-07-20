import { SchemaFilter } from '../schema-filter';
import type { DatabaseSchema } from '../types';

describe('SchemaFilter', () => {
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
          { name: 'api_key', type: 'varchar' },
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
        name: 'credit_cards',
        schema: 'payment',
        columns: [
          { name: 'id', type: 'int', isPrimaryKey: true },
          { name: 'user_id', type: 'int', isForeignKey: true },
          { name: 'card_number', type: 'varchar' },
          { name: 'cvv', type: 'varchar' },
          { name: 'expiry_date', type: 'varchar' },
        ],
      },
    ],
    relations: [
      {
        fromTable: 'credit_cards',
        fromColumn: 'user_id',
        toTable: 'users',
        toColumn: 'id',
      },
    ],
    procedures: [
      {
        name: 'get_user_by_id',
        schema: 'public',
        arguments: 'id int',
        returnType: 'TABLE (id int, name varchar, email varchar)',
      },
      {
        name: 'update_user_password',
        schema: 'public',
        arguments: 'user_id int, new_password_hash varchar',
        returnType: 'void',
      },
    ],
  };

  describe('filterSchema', () => {
    it('should filter sensitive columns', () => {
      const filter = new SchemaFilter();
      const filteredSchema = filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing'
      );
      
      // Check that sensitive columns are masked
      const usersTable = filteredSchema.tables.find(t => t.name === 'users');
      expect(usersTable).toBeDefined();
      
      const passwordColumn = usersTable?.columns.find(c => c.name === 'password_hash');
      expect(passwordColumn).toBeDefined();
      expect(passwordColumn?.type).toBe('sensitive_data');
      
      const apiKeyColumn = usersTable?.columns.find(c => c.name === 'api_key');
      expect(apiKeyColumn).toBeDefined();
      expect(apiKeyColumn?.type).toBe('sensitive_data');
      
      // Check credit_cards table
      const cardsTable = filteredSchema.tables.find(t => t.name === 'credit_cards');
      expect(cardsTable).toBeDefined();
      
      const cardNumberColumn = cardsTable?.columns.find(c => c.name === 'card_number');
      expect(cardNumberColumn).toBeDefined();
      expect(cardNumberColumn?.type).toBe('sensitive_data');
      
      const cvvColumn = cardsTable?.columns.find(c => c.name === 'cvv');
      expect(cvvColumn).toBeDefined();
      expect(cvvColumn?.type).toBe('sensitive_data');
    });

    it('should exclude specified tables', () => {
      const filter = new SchemaFilter({
        excludedTables: ['payment.credit_cards'],
      });
      
      const filteredSchema = filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing'
      );
      
      // Check that credit_cards table is excluded
      const cardsTable = filteredSchema.tables.find(t => t.name === 'credit_cards');
      expect(cardsTable).toBeUndefined();
      
      // Check that other tables are still included
      expect(filteredSchema.tables.length).toBe(2);
      expect(filteredSchema.tables.find(t => t.name === 'users')).toBeDefined();
      expect(filteredSchema.tables.find(t => t.name === 'products')).toBeDefined();
    });

    it('should exclude specified columns', () => {
      const filter = new SchemaFilter({
        excludedColumns: ['users.email', '*.created_at'],
      });
      
      const filteredSchema = filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing'
      );
      
      // Check that email column is excluded from users table
      const usersTable = filteredSchema.tables.find(t => t.name === 'users');
      expect(usersTable).toBeDefined();
      expect(usersTable?.columns.find(c => c.name === 'email')).toBeUndefined();
      
      // Check that created_at column is excluded from all tables
      expect(usersTable?.columns.find(c => c.name === 'created_at')).toBeUndefined();
    });

    it('should filter relations based on included tables', () => {
      const filter = new SchemaFilter({
        excludedTables: ['payment.credit_cards'],
      });
      
      const filteredSchema = filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing'
      );
      
      // Check that relations involving excluded tables are also excluded
      expect(filteredSchema.relations.length).toBe(0);
    });

    it('should respect maxTables configuration', () => {
      const filter = new SchemaFilter({
        maxTables: 1,
      });
      
      const filteredSchema = filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing'
      );
      
      // Check that only one table is included
      expect(filteredSchema.tables.length).toBe(1);
    });

    it('should exclude stored procedures when configured', () => {
      const filter = new SchemaFilter({
        includeStoredProcedures: false,
      });
      
      const filteredSchema = filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing'
      );
      
      // Check that stored procedures are excluded
      expect(filteredSchema.procedures.length).toBe(0);
    });

    it('should exclude relations when configured', () => {
      const filter = new SchemaFilter({
        includeRelations: false,
      });
      
      const filteredSchema = filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing'
      );
      
      // Check that relations are excluded
      expect(filteredSchema.relations.length).toBe(0);
    });

    it('should create audit logs', () => {
      const filter = new SchemaFilter();
      filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing',
        'user123'
      );
      
      const logs = filter.getAuditLogs();
      expect(logs.length).toBe(1);
      expect(logs[0].connectionId).toBe('conn1');
      expect(logs[0].userId).toBe('user123');
      expect(logs[0].purpose).toBe('testing');
      expect(logs[0].maskedColumns.length).toBeGreaterThan(0);
    });
  });

  describe('updateConfig', () => {
    it('should update configuration', () => {
      const filter = new SchemaFilter();
      
      // Initial filtering with default config
      let filteredSchema = filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing'
      );
      
      // All tables should be included
      expect(filteredSchema.tables.length).toBe(3);
      
      // Update config to exclude a table
      filter.updateConfig({
        excludedTables: ['payment.credit_cards'],
      });
      
      // Filter again with updated config
      filteredSchema = filter.filterSchema(
        sampleSchema,
        'conn1',
        'testing'
      );
      
      // Check that credit_cards table is now excluded
      expect(filteredSchema.tables.length).toBe(2);
      expect(filteredSchema.tables.find(t => t.name === 'credit_cards')).toBeUndefined();
    });
  });
});