import React from 'react';

interface DashboardCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  trendType?: 'up' | 'down' | 'neutral';
  color?: string;
  loading?: boolean;
}

export const DashboardCard: React.FC<DashboardCardProps> = ({
  title,
  value,
  icon,
  trend,
  trendType = 'neutral',
  color = 'var(--accent-blue)',
  loading = false
}) => {
  return (
    <div className="glass-panel" style={{ position: 'relative', overflow: 'hidden' }}>
      {/* Decorative top colored border */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '4px',
        background: color
      }} />

      {/* Decorative background glow */}
      <div style={{
        position: 'absolute',
        top: '-50px',
        right: '-50px',
        width: '120px',
        height: '120px',
        background: color,
        filter: 'blur(60px)',
        opacity: 0.08,
        borderRadius: '50%'
      }} />

      <div style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {title}
          </span>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            width: '42px', 
            height: '42px', 
            borderRadius: '12px', 
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.05)',
            color: color
          }}>
            {icon}
          </div>
        </div>

        {loading ? (
          <div style={{ height: '40px', background: 'rgba(255,255,255,0.05)', borderRadius: '8px', animation: 'pulse 1.5s infinite' }} />
        ) : (
          <div>
            <h2 className="brand-font" style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '8px' }}>
              {value}
            </h2>
            {trend && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
                <span style={{
                  color: trendType === 'up' ? 'var(--success)' : trendType === 'down' ? 'var(--danger)' : 'var(--text-secondary)'
                }}>
                  {trendType === 'up' ? '▲' : trendType === 'down' ? '▼' : '●'} {trend}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>vs last week</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
