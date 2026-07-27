import React from 'react';
import { Wifi, WifiOff, RefreshCw, Database } from 'lucide-react';

interface SyncIndicatorProps {
  isOnline: boolean;
  onToggleOnline: () => void;
  pendingCount: number;
  onSync: () => void;
  syncing: boolean;
}

export const SyncIndicator: React.FC<SyncIndicatorProps> = ({
  isOnline,
  onToggleOnline,
  pendingCount,
  onSync,
  syncing
}) => {
  return (
    <div className="glass-panel" style={{ padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        {/* Pulsing Wifi Icon */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          background: isOnline ? 'rgba(0, 245, 212, 0.08)' : 'rgba(255, 0, 110, 0.08)',
          color: isOnline ? 'var(--success)' : 'var(--danger)',
          border: `1px solid ${isOnline ? 'rgba(0, 245, 212, 0.15)' : 'rgba(255, 0, 110, 0.15)'}`,
          position: 'relative'
        }}>
          {isOnline ? <Wifi size={18} /> : <WifiOff size={18} />}
          {isOnline && (
            <span style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: 'var(--success)',
              boxShadow: '0 0 10px var(--success)',
              animation: 'pulse 1.5s infinite'
            }} />
          )}
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '15px', fontWeight: 700 }}>
              {isOnline ? 'Cloud Synced' : 'Offline Mode'}
            </span>
            <button 
              onClick={onToggleOnline}
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: 'none',
                borderRadius: '8px',
                padding: '2px 8px',
                fontSize: '10px',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Simulate {isOnline ? 'Offline' : 'Online'}
            </button>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
            {isOnline ? 'Changes auto-saved to cloud PostgreSQL.' : 'Changes queued locally in offline store.'}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        {/* Local DB queue size */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '6px 12px', borderRadius: '10px', border: '1px solid var(--card-border)' }}>
          <Database size={14} style={{ color: 'var(--text-muted)' }} />
          <span style={{ color: 'var(--text-secondary)' }}>Queue:</span>
          <span style={{ 
            fontWeight: 700, 
            color: pendingCount > 0 ? 'var(--warning)' : 'var(--text-primary)'
          }}>
            {pendingCount} records
          </span>
        </div>

        {pendingCount > 0 && isOnline && (
          <button
            onClick={onSync}
            disabled={syncing}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: 'var(--accent-blue)',
              color: '#080B11',
              border: 'none',
              borderRadius: '10px',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(0, 242, 254, 0.2)',
              transition: 'all 0.2s'
            }}
          >
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} style={{ animation: syncing ? 'spin 1.5s linear infinite' : 'none' }} />
            Sync Now
          </button>
        )}
      </div>
    </div>
  );
};
