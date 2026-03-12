import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// PATCH /api/orders/[id]
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const { status, assignedTo } = body;

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  if (!user.isAdmin && !user.memberships.some((m) => m.tenantId === order.tenantId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const validStatuses = ["new", "confirmed", "preparing", "ready", "completed", "paid", "cancelled"];
  if (status && !validStatuses.includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updateData: any = { updatedAt: new Date() };
  if (status) updateData.status = status;
  if (assignedTo !== undefined) updateData.assignedTo = assignedTo || null;

  const updated = await prisma.order.update({
    where: { id },
    data: updateData,
    include: { assignee: { select: { id: true, name: true, email: true } } },
  });

  // Emit real-time event
  if ((global as any).io) {
    const event = updated.status === "cancelled" ? "order:cancelled" : "order:updated";
    (global as any).io.to(`tenant:${order.tenantId}:orders`).emit(event, updated);
  }

  return NextResponse.json(updated);
}

// DELETE /api/orders/[id]
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const membership = user.memberships.find((m) => m.tenantId === order.tenantId);
  if (!user.isAdmin && (!membership || !["owner", "manager"].includes(membership.role))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.order.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
