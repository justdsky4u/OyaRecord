import NetInfo from '@react-native-community/netinfo';
import { getPendingOperations, clearSyncedQueue } from './sqlite';

const SERVER_URL = 'http://10.0.2.2:5000'; // Standard Android Emulator Loopback URL for local Node.js server

let isSyncing = false;

export const startSyncManager = () => {
  console.log('🔄 Starting Mobile Sync Manager Listener...');

  // Subscribe to network connection state changes
  NetInfo.addEventListener(state => {
    if (state.isConnected && state.isInternetReachable) {
      console.log('🌐 Network Online. Triggering sync replication...');
      triggerReplication().catch(err => {
        console.error('❌ Background sync failed:', err);
      });
    } else {
      console.log('📴 Network Offline. Disabling replication.');
    }
  });
};

export const triggerReplication = async (): Promise<boolean> => {
  if (isSyncing) return false;
  isSyncing = true;

  try {
    const pendingOps = await getPendingOperations();
    if (pendingOps.length === 0) {
      console.log('✓ Sync Queue empty. Nothing to replicate.');
      isSyncing = false;
      return true;
    }

    console.log(`📤 Syncing ${pendingOps.length} client operations to cloud...`);

    const response = await fetch(`${SERVER_URL}/api/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ operations: pendingOps })
    });

    if (!response.ok) {
      throw new Error(`Sync server responded with ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();
    if (result.success && Array.isArray(result.synced_ids)) {
      console.log(`✅ Synced ${result.synced_ids.length} entries successfully.`);
      await clearSyncedQueue(result.synced_ids);
      isSyncing = false;
      return true;
    } else {
      throw new Error(result.message || 'Sync failed on server');
    }
  } catch (error) {
    console.error('❌ Sync Replication failed:', error);
    isSyncing = false;
    return false;
  }
};
