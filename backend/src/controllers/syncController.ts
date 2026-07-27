import { Request, Response } from 'express';
import { SyncPayload, SyncResponse } from '@oyarecord/shared';
import { executeQuery } from '../services/db';

export async function handleSync(req: Request, res: Response) {
  try {
    const payload: SyncPayload = req.body;
    if (!payload || !Array.isArray(payload.operations)) {
      return res.status(400).json({ success: false, message: 'Invalid sync payload' });
    }

    console.log(`🔄 Processing sync request with ${payload.operations.length} operations...`);
    const syncedIds: string[] = [];

    // Process operations sequentially to preserve chronological ordering
    for (const op of payload.operations) {
      try {
        const record = JSON.parse(op.payload);
        const recordId = op.record_id;
        const tableName = op.table_name;
        
        // Validate table name to prevent SQL injection
        if (!['sales', 'inventory', 'debts'].includes(tableName)) {
          console.warn(`⚠️ Skipped sync operation for unknown table: ${tableName}`);
          continue;
        }

        // 1. Fetch current server version of this record
        const checkQuery = `SELECT id, updated_at FROM ${tableName} WHERE id = $1`;
        const existing = await executeQuery(checkQuery, [recordId]);

        if (existing.length > 0) {
          const serverUpdatedAt = new Date(existing[0].updated_at).getTime();
          const clientUpdatedAt = new Date(record.updated_at).getTime();

          if (clientUpdatedAt < serverUpdatedAt) {
            console.log(`⚠️ Conflict resolved: Server record ${recordId} is newer. Skipped client update.`);
            syncedIds.push(recordId); // Mark as synced so client clears queue
            continue;
          }
        }

        // 2. Perform Upsert based on Table
        if (tableName === 'sales') {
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
          await executeQuery(query, [
            recordId,
            record.item_name,
            record.quantity,
            record.amount,
            record.transaction_date,
            record.created_at,
            record.updated_at
          ]);
        } else if (tableName === 'inventory') {
          const query = `
            INSERT INTO inventory (id, item_name, stock_level, unit_price, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT(id) DO UPDATE SET
              item_name = EXCLUDED.item_name,
              stock_level = EXCLUDED.stock_level,
              unit_price = EXCLUDED.unit_price,
              updated_at = EXCLUDED.updated_at
          `;
          await executeQuery(query, [
            recordId,
            record.item_name,
            record.stock_level,
            record.unit_price,
            record.created_at,
            record.updated_at
          ]);
        } else if (tableName === 'debts') {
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
          await executeQuery(query, [
            recordId,
            record.customer_name,
            record.amount,
            record.due_date,
            record.status,
            record.created_at,
            record.updated_at
          ]);
        }

        syncedIds.push(recordId);
      } catch (err) {
        console.error(`❌ Failed to sync operation for ${op.record_id}:`, err);
      }
    }

    const response: SyncResponse = {
      success: true,
      synced_ids: syncedIds,
      message: `Successfully synced ${syncedIds.length} out of ${payload.operations.length} records.`
    };
    
    return res.status(200).json(response);
  } catch (error: any) {
    console.error('❌ Server sync endpoint error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}
