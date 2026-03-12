"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, ShoppingCart, TrendingUp, XCircle, BarChart3 } from "lucide-react";
import { useTenant } from "@/hooks/useTenant";

type SalesData = {
  summary: {
    totalRevenue: number;
    totalOrders: number;
    avgTicket: number;
    cancelledOrders: number;
  };
  dailyTrend: { date: string; revenue: number; orders: number }[];
  statusDistribution: { status: string; count: number }[];
  period: { from: string; to: string };
};

export default function ReportsPage() {
  const { tenantId, loading: tenantLoading } = useTenant();
  const [sales, setSales] = useState<SalesData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tenantId || tenantLoading) return;
    const fetchSales = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/reports/sales?tenantId=${tenantId}`);
        if (res.ok) setSales(await res.json());
      } finally {
        setLoading(false);
      }
    };
    fetchSales();
  }, [tenantId]);

  if (loading) {
    return <div className="text-center py-12 text-muted-foreground">Loading reports...</div>;
  }

  if (!sales) {
    return <div className="text-center py-12 text-muted-foreground">Unable to load reports.</div>;
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Sales Reports</h2>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${sales.summary.totalRevenue.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Orders</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{sales.summary.totalOrders}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg. Ticket</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${sales.summary.avgTicket.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Cancelled</CardTitle>
            <XCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{sales.summary.cancelledOrders}</div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Trend Chart */}
      {sales.dailyTrend.length > 0 && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" /> Daily Revenue Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2 h-48">
              {sales.dailyTrend.map((day) => {
                const maxRevenue = Math.max(...sales.dailyTrend.map((d) => d.revenue));
                const height = maxRevenue > 0 ? (day.revenue / maxRevenue) * 100 : 0;
                return (
                  <div key={day.date} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-xs text-muted-foreground font-medium">${day.revenue}</span>
                    <span className="text-xs text-muted-foreground">{day.orders} orders</span>
                    <div
                      className="w-full bg-blue-500 rounded-t-md min-h-[4px] transition-all"
                      style={{ height: `${Math.max(height, 4)}%` }}
                    />
                    <span className="text-xs text-muted-foreground">
                      {new Date(day.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Status Distribution */}
      {sales.statusDistribution.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Order Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {sales.statusDistribution.map((s) => {
                const total = sales.statusDistribution.reduce((sum, x) => sum + x.count, 0);
                const pct = total > 0 ? (s.count / total) * 100 : 0;
                return (
                  <div key={s.status} className="flex items-center gap-3">
                    <span className="text-sm capitalize w-24">{s.status}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium w-16 text-right">{s.count} ({pct.toFixed(0)}%)</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
