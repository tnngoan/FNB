import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET /api/staff?tenantId=xxx
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get("tenantId");
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });

  const membership = user.memberships.find((m) => m.tenantId === tenantId);
  if (!user.isAdmin && (!membership || membership.role === "staff")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const members = await prisma.tenantMember.findMany({
    where: { tenantId },
    include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    orderBy: { joinedAt: "desc" },
  });

  return NextResponse.json(members);
}

// POST /api/staff — invite staff member
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { tenantId, email, name, role, password } = body;

  if (!tenantId || !email || !name || !role) {
    return NextResponse.json({ error: "tenantId, email, name, and role are required" }, { status: 400 });
  }

  const membership = user.memberships.find((m) => m.tenantId === tenantId);
  if (!user.isAdmin && (!membership || !["owner", "manager"].includes(membership.role))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Only owners can create managers
  if (role === "manager" && membership?.role !== "owner" && !user.isAdmin) {
    return NextResponse.json({ error: "Only owners can assign manager role" }, { status: 403 });
  }

  const bcrypt = require("bcryptjs");
  const hashedPassword = await bcrypt.hash(password || "password123", 10);

  // Create or find user
  let staffUser = await prisma.user.findUnique({ where: { email } });
  if (!staffUser) {
    staffUser = await prisma.user.create({
      data: { email, name, password: hashedPassword },
    });
  }

  // Check if already a member
  const existing = await prisma.tenantMember.findUnique({
    where: { tenantId_userId: { tenantId, userId: staffUser.id } },
  });
  if (existing) {
    return NextResponse.json({ error: "User is already a member" }, { status: 409 });
  }

  const member = await prisma.tenantMember.create({
    data: { tenantId, userId: staffUser.id, role },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json(member, { status: 201 });
}
