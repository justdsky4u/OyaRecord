import { Request, Response } from 'express';
import { executeQuery } from '../services/db';

export async function getDashboardData(req: Request, res: Response) {
  try {
    // 1. Fetch Sales Aggregates
    const totalSalesQuery = `SELECT SUM(amount) as total, COUNT(*) as count FROM sales`;
    const totalSalesResult = await executeQuery(totalSalesQuery);
    const totalSales = totalSalesResult[0]?.total || 0;
    const salesCount = totalSalesResult[0]?.count || 0;

    // Daily Sales (today)
    const todayStr = new Date().toISOString().split('T')[0];
    const todaySalesQuery = `SELECT SUM(amount) as total FROM sales WHERE transaction_date LIKE $1`;
    const todaySalesResult = await executeQuery(todaySalesQuery, [`%${todayStr}%`]);
    const todaySales = todaySalesResult[0]?.total || 0;

    // 2. Fetch Debts Aggregates
    const debtStatsQuery = `
      SELECT 
        SUM(CASE WHEN status = 'unpaid' THEN amount ELSE 0 END) as unpaid_total,
        SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END) as paid_total,
        COUNT(CASE WHEN status = 'unpaid' THEN 1 END) as unpaid_count
      FROM debts
    `;
    const debtStatsResult = await executeQuery(debtStatsQuery);
    const unpaidDebtTotal = debtStatsResult[0]?.unpaid_total || 0;
    const paidDebtTotal = debtStatsResult[0]?.paid_total || 0;
    const unpaidDebtCount = debtStatsResult[0]?.unpaid_count || 0;

    const debtorsListQuery = `SELECT id, customer_name, amount, due_date, status FROM debts WHERE status = 'unpaid' ORDER BY amount DESC LIMIT 5`;
    const activeDebtors = await executeQuery(debtorsListQuery);

    // 3. Fetch Inventory Aggregates
    const inventoryStatsQuery = `
      SELECT 
        COUNT(*) as total_items,
        SUM(stock_level * unit_price) as total_value,
        COUNT(CASE WHEN stock_level <= 5 THEN 1 END) as low_stock_count
      FROM inventory
    `;
    const inventoryStatsResult = await executeQuery(inventoryStatsQuery);
    const totalInventoryItems = inventoryStatsResult[0]?.total_items || 0;
    const totalInventoryValue = inventoryStatsResult[0]?.total_value || 0;
    const lowStockCount = inventoryStatsResult[0]?.low_stock_count || 0;

    const lowStockItems = await executeQuery(
      `SELECT id, item_name, stock_level, unit_price FROM inventory WHERE stock_level <= 5 ORDER BY stock_level ASC LIMIT 5`
    );

    // Recent Sales
    const recentSales = await executeQuery(
      `SELECT id, item_name, quantity, amount, transaction_date FROM sales ORDER BY transaction_date DESC LIMIT 5`
    );

    // Weekly sales trend for charts
    const now = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now);
      date.setDate(now.getDate() - (6 - index));
      return date;
    });
    const weekStart = new Date(days[0].toISOString().slice(0, 10));
    const salesLast7Days = await executeQuery(
      `SELECT amount, quantity, transaction_date FROM sales WHERE transaction_date >= $1`,
      [weekStart.toISOString()]
    );

    const weeklySales = days.map(date => ({
      day: date.toISOString().slice(0, 10),
      total: 0,
      count: 0
    }));

    for (const row of salesLast7Days) {
      const dayKey = String(row.transaction_date).slice(0, 10);
      const bucket = weeklySales.find((item) => item.day === dayKey);
      if (bucket) {
        bucket.total += Number(row.amount || 0);
        bucket.count += Number(row.quantity || 1);
      }
    }

    const debtRecords = await executeQuery(
      `SELECT amount, created_at FROM debts WHERE status = 'unpaid'`
    );

    const debtBuckets = [
      { bucket: '0-30 days', total: 0, count: 0 },
      { bucket: '31-60 days', total: 0, count: 0 },
      { bucket: '61+ days', total: 0, count: 0 }
    ];
    const agingAnchor = new Date();

    for (const debt of debtRecords) {
      const created = new Date(debt.created_at);
      const ageDays = Math.floor((agingAnchor.getTime() - created.getTime()) / 86400000);
      if (ageDays <= 30) {
        debtBuckets[0].total += Number(debt.amount || 0);
        debtBuckets[0].count += 1;
      } else if (ageDays <= 60) {
        debtBuckets[1].total += Number(debt.amount || 0);
        debtBuckets[1].count += 1;
      } else {
        debtBuckets[2].total += Number(debt.amount || 0);
        debtBuckets[2].count += 1;
      }
    }

    const salesByItem = await executeQuery(
      `SELECT item_name, SUM(amount) as total, SUM(quantity) as quantity FROM sales GROUP BY item_name ORDER BY total DESC LIMIT 6`
    );

    // 4. Generate Business Insights
    const insights: string[] = [];
    
    // Insight 1: Sales Performance
    if (salesCount === 0) {
      insights.push("Welcome to OyaREcord! Tap the microphone below and say: 'Sold 3 bags of rice for 9000 naira' to log your first sale.");
    } else {
      insights.push(`Logged ${salesCount} sales totaling ₦${totalSales.toLocaleString()}. You're doing great!`);
    }

    // Insight 2: Low Stock Alert
    if (lowStockCount > 0) {
      const itemNames = lowStockItems.map(i => i.item_name).join(', ');
      insights.push(`⚠️ Low stock warning: ${itemNames} are running low (stock <= 5). Consider restocking soon.`);
    }

    // Insight 3: Debt follow ups
    if (unpaidDebtCount > 0) {
      const topDebtor = activeDebtors[0];
      insights.push(`💸 Outstanding debts: ₦${unpaidDebtTotal.toLocaleString()} owed by customers. Top debtor is ${topDebtor.customer_name} (₦${topDebtor.amount.toLocaleString()}).`);
    }

    // Insight 4: Best selling item
    const bestSellingQuery = `
      SELECT item_name, SUM(quantity) as qty, SUM(amount) as revenue 
      FROM sales 
      GROUP BY item_name 
      ORDER BY qty DESC 
      LIMIT 1
    `;
    const bestSellingResult = await executeQuery(bestSellingQuery);
    if (bestSellingResult.length > 0) {
      const best = bestSellingResult[0];
      insights.push(`⭐ Best Seller: ${best.item_name.toUpperCase()} is your fastest moving item with ${best.qty} units sold (₦${best.revenue.toLocaleString()} revenue).`);
    }

    return res.status(200).json({
      success: true,
      sales: {
        total: totalSales,
        today: todaySales,
        count: salesCount,
        recent: recentSales,
        weekly_trend: weeklySales
      },
      debts: {
        unpaid_total: unpaidDebtTotal,
        paid_total: paidDebtTotal,
        unpaid_count: unpaidDebtCount,
        active_debtors: activeDebtors,
        aging_report: debtBuckets
      },
      inventory: {
        total_items: totalInventoryItems,
        total_value: totalInventoryValue,
        low_stock_count: lowStockCount,
        low_stock_items: lowStockItems
      },
      insights,
      sales_by_item: salesByItem
    });
  } catch (error: any) {
    console.error('❌ Error compiling dashboard stats:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}
