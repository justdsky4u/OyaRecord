import sqlite3 from 'sqlite3';
import { Client } from 'pg';
import path from 'path';
import fs from 'fs';

// Database configurations
const IS_POSTGRES = !!process.env.DATABASE_URL;
let pgClient: Client | null = null;
let sqliteDb: sqlite3.Database | null = null;

export async function initializeDatabase() {
  if (IS_POSTGRES) {
    console.log('🔌 Connecting to PostgreSQL...');
    pgClient = new Client({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false }
    });
    await pgClient.connect();
    await runPostgresMigrations();
  } else {
    console.log('💾 Initializing local SQLite database for backend...');
    const defaultDbPath = path.join(__dirname, '../../oyarecord.db');
    const testDbPath = path.join(__dirname, '../../oyarecord.test.db');
    const dbPath = process.env.NODE_ENV === 'test' ? testDbPath : defaultDbPath;
    sqliteDb = new sqlite3.Database(dbPath);
    await runSqliteMigrations();
  }
}

async function runSqliteMigrations() {
  return new Promise<void>((resolve, reject) => {
    if (!sqliteDb) return reject(new Error('SQLite database not initialized'));

    const schema = `
      CREATE TABLE IF NOT EXISTS sales (
        id TEXT PRIMARY KEY,
        item_name TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        amount REAL NOT NULL,
        transaction_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS inventory (
        id TEXT PRIMARY KEY,
        item_name TEXT UNIQUE NOT NULL,
        stock_level INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS debts (
        id TEXT PRIMARY KEY,
        customer_name TEXT NOT NULL,
        amount REAL NOT NULL,
        due_date TEXT,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `;

    sqliteDb.exec(schema, (err) => {
      if (err) {
        console.error('❌ SQLite migration failed:', err);
        reject(err);
      } else {
        console.log('✅ SQLite migrations applied successfully.');
        resolve();
      }
    });
  });
}

async function runPostgresMigrations() {
  if (!pgClient) return;
  const schema = `
    CREATE TABLE IF NOT EXISTS sales (
      id UUID PRIMARY KEY,
      item_name VARCHAR(255) NOT NULL,
      quantity INTEGER NOT NULL,
      amount NUMERIC(15, 2) NOT NULL,
      transaction_date TIMESTAMP WITH TIME ZONE NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory (
      id UUID PRIMARY KEY,
      item_name VARCHAR(255) UNIQUE NOT NULL,
      stock_level INTEGER NOT NULL,
      unit_price NUMERIC(15, 2) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS debts (
      id UUID PRIMARY KEY,
      customer_name VARCHAR(255) NOT NULL,
      amount NUMERIC(15, 2) NOT NULL,
      due_date TIMESTAMP WITH TIME ZONE,
      status VARCHAR(50) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL
    );
  `;
  try {
    await pgClient.query(schema);
    console.log('✅ PostgreSQL migrations applied successfully.');
  } catch (err) {
    console.error('❌ PostgreSQL migrations failed:', err);
    throw err;
  }
}

// Generic query helper
export async function executeQuery(query: string, params: any[] = []): Promise<any[]> {
  if (IS_POSTGRES) {
    if (!pgClient) throw new Error('PostgreSQL client not connected');
    const result = await pgClient.query(query, params);
    return result.rows;
  } else {
    return new Promise<any[]>((resolve, reject) => {
      if (!sqliteDb) return reject(new Error('SQLite DB not connected'));
      
      // SQLite uses ? instead of $1, $2. Let's translate basic $1 placeholder queries to SQLite ?
      const sqliteQuery = query.replace(/\$\d+/g, '?');

      sqliteDb.all(sqliteQuery, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }
}

export async function closeDatabase() {
  if (IS_POSTGRES) {
    if (pgClient) {
      await pgClient.end();
      pgClient = null;
    }
  } else {
    if (sqliteDb) {
      await new Promise<void>((resolve, reject) => {
        sqliteDb!.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      sqliteDb = null;
    }
  }
}
