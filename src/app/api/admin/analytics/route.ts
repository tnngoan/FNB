import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET /api/admin/analytics
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [totalTenants, totalStaff, todaysOrders, allTodaysOrders] = await Promise.all([
    prisma.tenant.count(),
    prisma.tenantMember.count({ where: { isActive: true } }),
    prisma.order.count({ where: { createdAt: { gte: today } } }),
    prisma.order.findMany({
      where: { createdAt: { gte: today }, status: { not: "cancelled" } },
    }),
  ]);

  const todaysRevenue = allTodaysOrders.reduce((sum, o) => sum + Number(o.total), 0);

  // Weekly trend
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekOrders = await prisma.order.findMany({
    where: { createdAt: { gte: weekAgo }, status: { not: "cancelled" } },
    orderBy: { createdAt: "asc" },
  });

  const dailyMap = new Map<string, { revenue: number; orders: number }>();
  weekOrders.forEach((o) => {
    const dateKey = o.createdAt.toISOString().split("T")[0];
    const existing = dailyMap.get(dateKey) || { revenue: 0, orders: 0 };
    existing.revenue += Number(o.total);
    existing.orders += 1;
    dailyMap.set(dateKey, existing);
  });

  const weeklyTrend = Array.from(dailyMap.entries())
    .map(([date, data]) => ({
      date,
      revenue: Math.round(data.revenue * 100) / 100,
      orders: data.orders,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return NextResponse.json({
    totalTenants,
    totalStaff,
    todaysOrders,
    todaysRevenue: Math.round(todaysRevenue * 100) / 100,
    weeklyTrend,
  });
}
