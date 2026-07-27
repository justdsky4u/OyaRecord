export type SyncStatus = 'pending' | 'synced' | 'failed';

export interface Sale {
  id: string; // UUID generated client-side
  item_name: string;
  quantity: number;
  amount: number;
  transaction_date: string; // ISO string
  created_at: string; // ISO string
  updated_at: string; // ISO string
  sync_status?: SyncStatus; // SQLite client metadata
}

export interface InventoryItem {
  id: string; // UUID
  item_name: string;
  stock_level: number;
  unit_price: number;
  created_at: string;
  updated_at: string;
  sync_status?: SyncStatus;
}

export interface Debt {
  id: string; // UUID
  customer_name: string;
  amount: number;
  due_date: string | null;
  status: 'unpaid' | 'partially_paid' | 'paid';
  created_at: string;
  updated_at: string;
  sync_status?: SyncStatus;
}

export interface SyncOperation {
  id?: number; // client local queue auto-increment id
  record_id: string;
  table_name: 'sales' | 'inventory' | 'debts';
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  payload: string; // JSON string of the record
  created_at: string;
}

export interface SyncPayload {
  operations: SyncOperation[];
}

export interface SyncResponse {
  success: boolean;
  synced_ids: string[]; // IDs of successfully applied operations
  message?: string;
}

export type IntentType = 'sale' | 'inventory' | 'debt' | 'unknown';

export interface VoiceIntentResponse {
  intent: IntentType;
  confidence: number;
  raw_text: string;
  data: {
    item?: string;
    quantity?: number;
    amount?: number;
    customer_name?: string;
    action?: 'add' | 'deduct' | 'update';
    due_date?: string | null;
    status?: 'unpaid' | 'paid';
  };
}
