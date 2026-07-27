import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import { 
  TrendingUp, 
  Package, 
  Users, 
  Lightbulb, 
  RefreshCcw, 
  ListFilter, 
  ArrowUpRight, 
  Plus, 
  Smartphone,
  Layers,
  Database,
  Search
} from 'lucide-react';
import { DashboardCard } from '../components/DashboardCard';
import { VoiceRecorder } from '../components/VoiceRecorder';
import { SyncIndicator } from '../components/SyncIndicator';
import { BusinessCharts } from '../components/BusinessCharts';
import { parseVoiceInputLocal, Sale, InventoryItem, Debt, SyncOperation } from '@oyarecord/shared';

const BACKEND_URL = 'http://localhost:5000';

export default function Home() {
  // Sync & Connection States
  const [isOnline, setIsOnline] = useState(true);
  const [syncQueue, setSyncQueue] = useState<SyncOperation[]>([]);
  const [syncing, setSyncing] = useState(false);

  // Business Data States
  const [sales, setSales] = useState<Sale[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [insights, setInsights] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Aggregated Stats
  const [stats, setStats] = useState({
    totalSales: 0,
    inventoryValue: 0,
    unpaidDebts: 0,
    lowStockCount: 0,
    weeklySales: [] as { day: string; total: number; count: number }[],
    agingReport: [] as { bucket: string; total: number; count: number }[]
  });

  // Fetch data from backend when online
  const fetchDashboardData = async () => {
    if (!isOnline) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/dashboard`);
      const data = await res.json();
      if (data.success) {
        setInsights(data.insights || []);
        
        // Also fetch individual records
        const [salesRes, invRes, debtsRes] = await Promise.all([
          fetch(`${BACKEND_URL}/api/sales`),
          fetch(`${BACKEND_URL}/api/inventory`),
          fetch(`${BACKEND_URL}/api/debts`)
        ]);

        const salesData = await salesRes.json();
        const invData = await invRes.json();
        const debtsData = await debtsRes.json();

        setSales(salesData);
        setInventory(invData);
        setDebts(debtsData);

        setStats({
          totalSales: data.sales.total,
          inventoryValue: data.inventory.total_value,
          unpaidDebts: data.debts.unpaid_total,
          lowStockCount: data.inventory.low_stock_count,
          weeklySales: data.sales.weekly_trend || [],
          agingReport: data.debts.aging_report || []
        });
      }
    } catch (err) {
      console.error('Error fetching backend data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [isOnline]);

  // Handle local simulation when offline
  const handleOfflineTransaction = (rawText: string) => {
    // 1. Run local parser
    const parsed = parseVoiceInputLocal(rawText);
    const recordId = `local-${Date.now()}`;
    const timestamp = new Date().toISOString();

    let newOp: SyncOperation | null = null;

    if (parsed.intent === 'sale' && parsed.data.item) {
      const newSale: Sale = {
        id: recordId,
        item_name: parsed.data.item,
        quantity: parsed.data.quantity || 1,
        amount: parsed.data.amount || 0,
        transaction_date: timestamp,
        created_at: timestamp,
        updated_at: timestamp,
        sync_status: 'pending'
      };
      setSales(prev => [newSale, ...prev]);
      
      // Update local aggregates
      setStats(prev => ({
        ...prev,
        totalSales: prev.totalSales + newSale.amount
      }));

      newOp = {
        record_id: recordId,
        table_name: 'sales',
        action: 'INSERT',
        payload: JSON.stringify(newSale),
        created_at: timestamp
      };
    } else if (parsed.intent === 'inventory' && parsed.data.item) {
      const newInv: InventoryItem = {
        id: recordId,
        item_name: parsed.data.item,
        stock_level: parsed.data.quantity || 0,
        unit_price: parsed.data.amount || 0,
        created_at: timestamp,
        updated_at: timestamp,
        sync_status: 'pending'
      };
      setInventory(prev => {
        const match = prev.find(i => i.item_name === newInv.item_name);
        if (match) {
          return prev.map(i => i.item_name === newInv.item_name ? {
            ...i,
            stock_level: i.stock_level + newInv.stock_level,
            updated_at: timestamp
          } : i);
        }
        return [newInv, ...prev];
      });

      // Update local value estimate
      setStats(prev => ({
        ...prev,
        inventoryValue: prev.inventoryValue + (newInv.stock_level * newInv.unit_price)
      }));

      newOp = {
        record_id: recordId,
        table_name: 'inventory',
        action: 'INSERT',
        payload: JSON.stringify(newInv),
        created_at: timestamp
      };
    } else if (parsed.intent === 'debt' && parsed.data.customer_name) {
      const newDebt: Debt = {
        id: recordId,
        customer_name: parsed.data.customer_name,
        amount: parsed.data.amount || 0,
        due_date: null,
        status: 'unpaid',
        created_at: timestamp,
        updated_at: timestamp,
        sync_status: 'pending'
      };
      setDebts(prev => [newDebt, ...prev]);

      setStats(prev => ({
        ...prev,
        unpaidDebts: prev.unpaidDebts + newDebt.amount
      }));

      newOp = {
        record_id: recordId,
        table_name: 'debts',
        action: 'INSERT',
        payload: JSON.stringify(newDebt),
        created_at: timestamp
      };
    }

    if (newOp) {
      setSyncQueue(prev => [...prev, newOp!]);
      
      // Append temporary offline insight
      setInsights(prev => [
        `📴 Offline entry queued: Detected ${parsed.intent?.toUpperCase()} ("${rawText}")`,
        ...prev
      ]);
    }
  };

  const handleVoiceSuccess = (backendResult: any) => {
    if (isOnline) {
      // Re-fetch everything from backend to keep sync
      fetchDashboardData();
    } else {
      // Parse local
      handleOfflineTransaction(backendResult.text);
    }
  };

  // Re-sync local queue to server
  const triggerSync = async () => {
    if (syncQueue.length === 0 || !isOnline) return;
    setSyncing(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operations: syncQueue })
      });

      const data = await response.json();
      if (data.success) {
        console.log('Replication complete. Synced IDs:', data.synced_ids);
        setSyncQueue([]);
        // Fetch fresh state from backend
        await fetchDashboardData();
      }
    } catch (err) {
      console.error('Sync failed', err);
    } finally {
      setSyncing(false);
    }
  };

  const toggleOnline = () => {
    setIsOnline(!isOnline);
  };

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '80px' }}>
      <Head>
        <title>OyaREcord - Voice-First Business ledger</title>
        <meta name="description" content="Voice-first offline-first business tracking app for Nigerian micro merchants" />
        <link rel="icon" href="/logo.png" />
      </Head>

      {/* Header Bar */}
      <header style={{
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        background: 'rgba(8,11,17,0.7)',
        backdropFilter: 'blur(12px)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        padding: '16px 40px'
      }}>
        <div style={{ maxWidth: '1400px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Image 
              src="/logo.png" 
              alt="OyaREcord Logo" 
              width={42} 
              height={42} 
              style={{ borderRadius: '10px', boxShadow: '0 0 15px rgba(0,242,254,0.2)' }}
            />
            <div>
              <h1 className="brand-font" style={{ fontSize: '20px', letterSpacing: '-0.02em', background: 'linear-gradient(90deg, #00F2FE 0%, #9B5DE5 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                OyaREcord
              </h1>
              <p style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                Voice Ledger Engine
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.03)', padding: '6px 12px', borderRadius: '10px', fontSize: '13px' }}>
              <Smartphone size={14} style={{ color: 'var(--accent-blue)' }} />
              <span style={{ color: 'var(--text-secondary)' }}>Demo Workspace</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ maxWidth: '1400px', margin: '30px auto 0 auto', padding: '0 40px' }}>
        
        {/* Sync Status component */}
        <div style={{ marginBottom: '30px' }}>
          <SyncIndicator 
            isOnline={isOnline}
            onToggleOnline={toggleOnline}
            pendingCount={syncQueue.length}
            onSync={triggerSync}
            syncing={syncing}
          />
        </div>

        {/* Top Analytics Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '24px',
          marginBottom: '40px'
        }}>
          <DashboardCard 
            title="Total Sales"
            value={`₦${stats.totalSales.toLocaleString()}`}
            icon={<TrendingUp size={20} />}
            trend="+18.4%"
            trendType="up"
            color="var(--accent-blue)"
            loading={loading && isOnline}
          />
          <DashboardCard 
            title="Stock Value"
            value={`₦${stats.inventoryValue.toLocaleString()}`}
            icon={<Package size={20} />}
            trend={`${stats.lowStockCount} items low`}
            trendType={stats.lowStockCount > 0 ? 'down' : 'neutral'}
            color="var(--accent-purple)"
            loading={loading && isOnline}
          />
          <DashboardCard 
            title="Unpaid Debts"
            value={`₦${stats.unpaidDebts.toLocaleString()}`}
            icon={<Users size={20} />}
            trend="Needs follow-up"
            trendType="down"
            color="var(--warning)"
            loading={loading && isOnline}
          />
        </div>

        {/* Central Split Layout */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1.5fr',
          gap: '30px',
          alignItems: 'start'
        }}>
          
          {/* Left Column: Voice Recording */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
            <VoiceRecorder 
              onSuccess={handleVoiceSuccess}
              backendUrl={BACKEND_URL}
            />

            {/* Business Insights Panel */}
            <div className="glass-panel" style={{ padding: '24px' }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', marginBottom: '16px', color: 'var(--accent-purple)' }}>
                <Lightbulb size={18} />
                Smart Business Insights
              </h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {insights.length === 0 ? (
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    No insights generated yet. Add more transactions via voice to analyze your business metrics.
                  </p>
                ) : (
                  insights.map((insight, idx) => (
                    <div 
                      key={idx} 
                      style={{ 
                        fontSize: '13px', 
                        lineHeight: '1.5', 
                        color: 'var(--text-secondary)',
                        padding: '10px 12px',
                        background: 'rgba(255, 255, 255, 0.01)',
                        borderLeft: '2px solid var(--accent-purple)',
                        borderRadius: '0 8px 8px 0'
                      }}
                    >
                      {insight}
                    </div>
                  ))
                )}
              </div>
            </div>

            <BusinessCharts weeklySales={stats.weeklySales || []} agingReport={stats.agingReport || []} />
          </div>

          {/* Right Column: Ledger Logs */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px' }}>
                <Layers size={18} style={{ color: 'var(--accent-blue)' }} />
                Real-Time Business Ledger
              </h3>
              
              <div style={{ display: 'flex', gap: '10px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.03)', padding: '4px 10px', borderRadius: '20px', border: '1px solid var(--card-border)' }}>
                  Total: {sales.length + inventory.length + debts.length} entries
                </span>
              </div>
            </div>

            {/* Tables / Lists tabs */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '20px' }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block' }}>SALES RECORD</span>
                <span style={{ fontSize: '18px', fontWeight: 800, color: 'var(--accent-blue)' }}>{sales.length} items</span>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block' }}>INVENTORY</span>
                <span style={{ fontSize: '18px', fontWeight: 800, color: 'var(--accent-purple)' }}>{inventory.length} products</span>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block' }}>ACTIVE DEBTORS</span>
                <span style={{ fontSize: '18px', fontWeight: 800, color: 'var(--warning)' }}>{debts.filter(d => d.status === 'unpaid').length} owed</span>
              </div>
            </div>

            {/* List entries */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '420px', overflowY: 'auto', paddingRight: '6px' }}>
              {sales.length === 0 && inventory.length === 0 && debts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                  <Database size={32} style={{ marginBottom: '10px', opacity: 0.3 }} />
                  <p style={{ fontSize: '14px' }}>No records logged yet. Say a phrase above to get started!</p>
                </div>
              ) : (
                /* Merge lists and show them sorted by date */
                [
                  ...sales.map(s => ({ ...s, recordType: 'sale' as const })),
                  ...inventory.map(i => ({ ...i, recordType: 'inventory' as const })),
                  ...debts.map(d => ({ ...d, recordType: 'debt' as const }))
                ]
                .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
                .map((row: any) => (
                  <div 
                    key={row.id} 
                    style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      padding: '14px', 
                      background: 'rgba(255, 255, 255, 0.01)', 
                      border: '1px solid rgba(255, 255, 255, 0.03)',
                      borderRadius: '12px',
                      transition: 'all 0.2s'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {/* Left color bar based on type */}
                      <div style={{
                        width: '8px',
                        height: '34px',
                        borderRadius: '4px',
                        backgroundColor: 
                          row.recordType === 'sale' ? 'var(--accent-blue)' : 
                          row.recordType === 'inventory' ? 'var(--accent-purple)' : 'var(--warning)'
                      }} />
                      
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                            {row.recordType === 'sale' ? row.item_name.toUpperCase() :
                             row.recordType === 'inventory' ? row.item_name.toUpperCase() : row.customer_name}
                          </span>
                          <span style={{ 
                            fontSize: '9px', 
                            fontWeight: 700, 
                            color: 'var(--text-secondary)',
                            background: 'rgba(255,255,255,0.03)',
                            padding: '1px 6px',
                            borderRadius: '4px'
                          }}>
                            {row.recordType.toUpperCase()}
                          </span>
                          {row.sync_status === 'pending' && (
                            <span style={{ fontSize: '9px', fontWeight: 700, color: 'var(--warning)', background: 'rgba(254, 228, 64, 0.05)', padding: '1px 6px', borderRadius: '4px' }}>
                              OFFLINE QUEUED
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          {new Date(row.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {row.recordType === 'inventory' && ` • Stock level: ${row.stock_level}`}
                          {row.recordType === 'debt' && ` • status: ${row.status}`}
                        </span>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span style={{ 
                        fontSize: '16px', 
                        fontWeight: 800, 
                        color: row.recordType === 'sale' ? 'var(--success)' : row.recordType === 'inventory' ? 'var(--info)' : 'var(--danger)'
                      }}>
                        {row.recordType === 'sale' ? `+₦${row.amount.toLocaleString()}` :
                         row.recordType === 'inventory' ? `₦${row.unit_price.toLocaleString()}` : `-₦${row.amount.toLocaleString()}`}
                      </span>
                      <p style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {row.recordType === 'sale' && `Qty: ${row.quantity}`}
                        {row.recordType === 'inventory' && 'per unit'}
                        {row.recordType === 'debt' && 'pending'}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
