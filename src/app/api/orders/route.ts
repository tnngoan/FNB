import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET /api/orders?tenantId=xxx&status=xxx
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId");
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });

  if (!user.isAdmin && !user.memberships.some((m) => m.tenantId === tenantId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const status = searchParams.get("status");
  const where: any = { tenantId };
  if (status && status !== "all") where.status = status;

  const orders = await prisma.order.findMany({
    where,
    include: { assignee: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(orders);
}

// POST /api/orders
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { tenantId, customerName, items, notes, assignedTo } = body;

  if (!tenantId || !items || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "tenantId and items are required" }, { status: 400 });
  }

  const membership = user.memberships.find((m) => m.tenantId === tenantId);
  if (!user.isAdmin && (!membership || membership.role === "staff")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const subtotal = items.reduce((sum: number, item: any) => sum + item.price * item.qty, 0);
  const tax = Math.round(subtotal * 0.1 * 100) / 100; // 10% tax
  const total = Math.round((subtotal + tax) * 100) / 100;

  const order = await prisma.order.create({
    data: {
      tenantId,
      customerName: customerName || null,
      items,
      subtotal,
      tax,
      total,
      notes: notes || null,
      assignedTo: assignedTo || null,
      status: "new",
    },
    include: { assignee: { select: { id: true, name: true, email: true } } },
  });

  // Emit real-time event
  if ((global as any).io) {
    (global as any).io.to(`tenant:${tenantId}:orders`).emit("order:created", order);
  }

  return NextResponse.json(order, { status: 201 });
}
