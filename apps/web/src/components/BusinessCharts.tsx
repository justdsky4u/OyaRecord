import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts';

interface WeeklySalesPoint {
  day: string;
  total: number;
  count: number;
}

interface AgingBucket {
  bucket: string;
  total: number;
  count: number;
}

interface BusinessChartsProps {
  weeklySales: WeeklySalesPoint[];
  agingReport: AgingBucket[];
}

export const BusinessCharts: React.FC<BusinessChartsProps> = ({ weeklySales, agingReport }) => {
  return (
    <div style={{ display: 'grid', gap: '24px' }}>
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ marginBottom: '16px', color: 'var(--accent-blue)' }}>Weekly Sales Trend</h3>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={weeklySales} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
            <XAxis dataKey="day" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ backgroundColor: '#0b0f18', borderColor: 'rgba(255,255,255,0.12)' }} itemStyle={{ color: '#fff' }} />
            <Line type="monotone" dataKey="total" stroke="#00F2FE" strokeWidth={3} dot={{ r: 4, fill: '#9B5DE5' }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ marginBottom: '16px', color: 'var(--warning)' }}>Debt Aging Report</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={agingReport} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
            <XAxis dataKey="bucket" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ backgroundColor: '#0b0f18', borderColor: 'rgba(255,255,255,0.12)' }} itemStyle={{ color: '#fff' }} />
            <Bar dataKey="total" fill="#FF9F1C" radius={[8, 8, 0, 0]} />
            <Legend wrapperStyle={{ color: 'var(--text-secondary)' }} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
