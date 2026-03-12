import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// PATCH /api/staff/[id] — update role
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const { role, isActive } = body;

  const member = await prisma.tenantMember.findUnique({ where: { id } });
  if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });

  const membership = user.memberships.find((m) => m.tenantId === member.tenantId);
  if (!user.isAdmin && (!membership || membership.role !== "owner")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updateData: any = {};
  if (role) updateData.role = role;
  if (isActive !== undefined) updateData.isActive = isActive;

  const updated = await prisma.tenantMember.update({
    where: { id },
    data: updateData,
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json(updated);
}

// DELETE /api/staff/[id]
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const member = await prisma.tenantMember.findUnique({ where: { id } });
  if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });

  const membership = user.memberships.find((m) => m.tenantId === member.tenantId);
  if (!user.isAdmin && (!membership || membership.role !== "owner")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.tenantMember.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
