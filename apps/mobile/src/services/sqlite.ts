import * as SQLite from 'expo-sqlite';
import { Sale, InventoryItem, Debt, SyncOperation } from '@oyarecord/shared';

// Open SQLite database file for the Expo client
const db = SQLite.openDatabase('oyarecord.db');

export const initializeLocalDb = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      // 1. Create Sales Table
      tx.executeSql(`
        CREATE TABLE IF NOT EXISTS sales (
          id TEXT PRIMARY KEY,
          item_name TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          amount REAL NOT NULL,
          transaction_date TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          sync_status TEXT DEFAULT 'pending'
        );
      `);

      // 2. Create Inventory Table
      tx.executeSql(`
        CREATE TABLE IF NOT EXISTS inventory (
          id TEXT PRIMARY KEY,
          item_name TEXT UNIQUE NOT NULL,
          stock_level INTEGER NOT NULL,
          unit_price REAL NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          sync_status TEXT DEFAULT 'pending'
        );
      `);

      // 3. Create Debts Table
      tx.executeSql(`
        CREATE TABLE IF NOT EXISTS debts (
          id TEXT PRIMARY KEY,
          customer_name TEXT NOT NULL,
          amount REAL NOT NULL,
          due_date TEXT,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          sync_status TEXT DEFAULT 'pending'
        );
      `);

      // 4. Create Sync Queue Table
      tx.executeSql(`
        CREATE TABLE IF NOT EXISTS sync_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          record_id TEXT NOT NULL,
          table_name TEXT NOT NULL,
          action TEXT NOT NULL,
          payload TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `);
    }, 
    (error) => {
      console.error('❌ SQLite initialization transaction failed:', error);
      reject(error);
    }, 
    () => {
      console.log('✅ SQLite client tables ready.');
      resolve();
    });
  });
};

// 📌 local SQLite DB Operations
export const saveSaleOffline = (sale: Sale): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      // Insert Sale
      tx.executeSql(
        `INSERT OR REPLACE INTO sales (id, item_name, quantity, amount, transaction_date, created_at, updated_at, sync_status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [sale.id, sale.item_name, sale.quantity, sale.amount, sale.transaction_date, sale.created_at, sale.updated_at, 'pending']
      );

      // Decrement Inventory
      tx.executeSql(
        `UPDATE inventory SET stock_level = MAX(0, stock_level - ?), updated_at = ? WHERE item_name = ?`,
        [sale.quantity, sale.updated_at, sale.item_name]
      );

      // Add to Sync Queue
      const payload = JSON.stringify(sale);
      tx.executeSql(
        `INSERT INTO sync_queue (record_id, table_name, action, payload, created_at) VALUES (?, ?, ?, ?, ?)`,
        [sale.id, 'sales', 'INSERT', payload, sale.created_at]
      );
    }, 
    reject, 
    resolve);
  });
};

export const saveInventoryOffline = (item: InventoryItem): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      // Look up if item exists
      tx.executeSql(
        `SELECT * FROM inventory WHERE item_name = ?`,
        [item.item_name],
        (_, { rows }) => {
          if (rows.length > 0) {
            const existing = rows.item(0);
            const newStock = existing.stock_level + item.stock_level;
            const newPrice = item.unit_price > 0 ? item.unit_price : existing.unit_price;

            tx.executeSql(
              `UPDATE inventory SET stock_level = ?, unit_price = ?, updated_at = ?, sync_status = 'pending' WHERE id = ?`,
              [newStock, newPrice, item.updated_at, existing.id]
            );

            // Log queue update
            const updatedItem = { ...existing, stock_level: newStock, unit_price: newPrice, updated_at: item.updated_at };
            tx.executeSql(
              `INSERT INTO sync_queue (record_id, table_name, action, payload, created_at) VALUES (?, ?, ?, ?, ?)`,
              [existing.id, 'inventory', 'UPDATE', JSON.stringify(updatedItem), item.updated_at]
            );
          } else {
            tx.executeSql(
              `INSERT INTO inventory (id, item_name, stock_level, unit_price, created_at, updated_at, sync_status) 
               VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
              [item.id, item.item_name, item.stock_level, item.unit_price, item.created_at, item.updated_at]
            );

            tx.executeSql(
              `INSERT INTO sync_queue (record_id, table_name, action, payload, created_at) VALUES (?, ?, ?, ?, ?)`,
              [item.id, 'inventory', 'INSERT', JSON.stringify(item), item.created_at]
            );
          }
        }
      );
    }, reject, resolve);
  });
};

export const saveDebtOffline = (debt: Debt): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        `INSERT OR REPLACE INTO debts (id, customer_name, amount, due_date, status, created_at, updated_at, sync_status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [debt.id, debt.customer_name, debt.amount, debt.due_date, debt.status, debt.created_at, debt.updated_at, 'pending']
      );

      tx.executeSql(
        `INSERT INTO sync_queue (record_id, table_name, action, payload, created_at) VALUES (?, ?, ?, ?, ?)`,
        [debt.id, 'debts', 'INSERT', JSON.stringify(debt), debt.created_at]
      );
    }, reject, resolve);
  });
};

// 📌 Sync Queue management functions
export const getPendingOperations = (): Promise<SyncOperation[]> => {
  return new Promise((resolve, reject) => {
    db.transaction(tx => {
      tx.executeSql(
        `SELECT * FROM sync_queue ORDER BY id ASC`,
        [],
        (_, { rows }) => {
          const ops: SyncOperation[] = [];
          for (let i = 0; i < rows.length; i++) {
            ops.push(rows.item(i));
          }
          resolve(ops);
        },
        (_, error) => {
          reject(error);
          return false;
        }
      );
    });
  });
};

export const clearSyncedQueue = (recordIds: string[]): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (recordIds.length === 0) return resolve();
    const placeholders = recordIds.map(() => '?').join(',');
    
    db.transaction(tx => {
      // 1. Delete from sync_queue table
      tx.executeSql(
        `DELETE FROM sync_queue WHERE record_id IN (${placeholders})`,
        recordIds
      );

      // 2. Mark corresponding tables as 'synced'
      tx.executeSql(`UPDATE sales SET sync_status = 'synced' WHERE id IN (${placeholders})`, recordIds);
      tx.executeSql(`UPDATE inventory SET sync_status = 'synced' WHERE id IN (${placeholders})`, recordIds);
      tx.executeSql(`UPDATE debts SET sync_status = 'synced' WHERE id IN (${placeholders})`, recordIds);
    }, reject, resolve);
  });
};
