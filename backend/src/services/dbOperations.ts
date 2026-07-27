import { executeQuery } from './db';
import { Sale, InventoryItem, Debt } from '@oyarecord/shared';
import { v4 as uuidv4 } from 'uuid';

export async function saveSale(sale: Partial<Sale> & { item_name: string }): Promise<Sale> {
  const id = sale.id || uuidv4();
  const quantity = sale.quantity || 1;
  const amount = sale.amount || 0;
  const transaction_date = sale.transaction_date || new Date().toISOString();
  const created_at = sale.created_at || new Date().toISOString();
  const updated_at = sale.updated_at || new Date().toISOString();

  // 1. Insert/Update sale
  const query = `
    INSERT INTO sales (id, item_name, quantity, amount, transaction_date, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT(id) DO UPDATE SET
      item_name = EXCLUDED.item_name,
      quantity = EXCLUDED.quantity,
      amount = EXCLUDED.amount,
      transaction_date = EXCLUDED.transaction_date,
      updated_at = EXCLUDED.updated_at
  `;
  await executeQuery(query, [id, sale.item_name, quantity, amount, transaction_date, created_at, updated_at]);

  // 2. Adjust inventory level automatically
  const stockQuery = `SELECT * FROM inventory WHERE item_name = $1`;
  const existingStock = await executeQuery(stockQuery, [sale.item_name]);
  
  if (existingStock.length > 0) {
    const item = existingStock[0];
    const newStock = Math.max(0, item.stock_level - quantity);
    await executeQuery(
      `UPDATE inventory SET stock_level = $1, updated_at = $2 WHERE id = $3`,
      [newStock, new Date().toISOString(), item.id]
    );
  }

  return { id, item_name: sale.item_name, quantity, amount, transaction_date, created_at, updated_at };
}

export async function saveInventory(item: Partial<InventoryItem> & { item_name: string }): Promise<InventoryItem> {
  const id = item.id || uuidv4();
  const stock_level = item.stock_level ?? 0;
  const unit_price = item.unit_price || 0;
  const created_at = item.created_at || new Date().toISOString();
  const updated_at = item.updated_at || new Date().toISOString();

  // SQLite does not support multiple ON CONFLICT columns directly for simple statements unless item_name is unique.
  // We have UNIQUE constraint on item_name.
  // If the client generates ID, there could be two paths:
  // We can insert/update by item_name or by ID.
  // Let's do a find by item_name first.
  const existing = await executeQuery(`SELECT * FROM inventory WHERE item_name = $1`, [item.item_name]);

  if (existing.length > 0) {
    const existingItem = existing[0];
    // If client supplied updated_at is newer, we overwrite, or if it's a relative addition
    const targetId = existingItem.id;
    const finalStock = existingItem.stock_level + stock_level;
    const finalPrice = unit_price > 0 ? unit_price : existingItem.unit_price;

    const query = `
      UPDATE inventory SET
        stock_level = $1,
        unit_price = $2,
        updated_at = $3
      WHERE id = $4
    `;
    await executeQuery(query, [finalStock, finalPrice, updated_at, targetId]);
    return { id: targetId, item_name: item.item_name, stock_level: finalStock, unit_price: finalPrice, created_at: existingItem.created_at, updated_at };
  } else {
    const query = `
      INSERT INTO inventory (id, item_name, stock_level, unit_price, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6)
    `;
    await executeQuery(query, [id, item.item_name, stock_level, unit_price, created_at, updated_at]);
    return { id, item_name: item.item_name, stock_level, unit_price, created_at, updated_at };
  }
}

export async function saveDebt(debt: Partial<Debt> & { customer_name: string }): Promise<Debt> {
  const id = debt.id || uuidv4();
  const amount = debt.amount || 0;
  const due_date = debt.due_date || null;
  const status = debt.status || 'unpaid';
  const created_at = debt.created_at || new Date().toISOString();
  const updated_at = debt.updated_at || new Date().toISOString();

  const query = `
    INSERT INTO debts (id, customer_name, amount, due_date, status, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT(id) DO UPDATE SET
      customer_name = EXCLUDED.customer_name,
      amount = EXCLUDED.amount,
      due_date = EXCLUDED.due_date,
      status = EXCLUDED.status,
      updated_at = EXCLUDED.updated_at
  `;
  await executeQuery(query, [id, debt.customer_name, amount, due_date, status, created_at, updated_at]);
  return { id, customer_name: debt.customer_name, amount, due_date, status, created_at, updated_at };
}
