import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET /api/reports/sales?tenantId=xxx&from=xxx&to=xxx
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId");
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });

  const membership = user.memberships.find((m) => m.tenantId === tenantId);
  if (!user.isAdmin && (!membership || !["owner", "manager"].includes(membership.role))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fromDate = searchParams.get("from");
  const toDate = searchParams.get("to");

  const now = new Date();
  const from = fromDate ? new Date(fromDate) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = toDate ? new Date(toDate) : now;

  // Get orders for the period
  const orders = await prisma.order.findMany({
    where: {
      tenantId,
      createdAt: { gte: from, lte: to },
      status: { not: "cancelled" },
    },
    orderBy: { createdAt: "asc" },
  });

  const cancelledOrders = await prisma.order.count({
    where: {
      tenantId,
      createdAt: { gte: from, lte: to },
      status: "cancelled",
    },
  });

  const totalRevenue = orders.reduce((sum, o) => sum + Number(o.total), 0);
  const totalOrders = orders.length;
  const avgTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // Group by date for trend data
  const dailyMap = new Map<string, { revenue: number; orders: number }>();
  orders.forEach((o) => {
    const dateKey = o.createdAt.toISOString().split("T")[0];
    const existing = dailyMap.get(dateKey) || { revenue: 0, orders: 0 };
    existing.revenue += Number(o.total);
    existing.orders += 1;
    dailyMap.set(dateKey, existing);
  });

  const dailyTrend = Array.from(dailyMap.entries())
    .map(([date, data]) => ({
      date,
      revenue: Math.round(data.revenue * 100) / 100,
      orders: data.orders,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Status distribution
  const statusCounts = await prisma.order.groupBy({
    by: ["status"],
    where: { tenantId, createdAt: { gte: from, lte: to } },
    _count: true,
  });

  return NextResponse.json({
    summary: {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalOrders,
      avgTicket: Math.round(avgTicket * 100) / 100,
      cancelledOrders,
    },
    dailyTrend,
    statusDistribution: statusCounts.map((s) => ({ status: s.status, count: s._count })),
    period: { from: from.toISOString(), to: to.toISOString() },
  });
}
