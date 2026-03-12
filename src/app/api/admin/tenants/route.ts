import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET /api/admin/tenants
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenants = await prisma.tenant.findMany({
    include: {
      _count: { select: { members: true, orders: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Get today's stats per tenant
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tenantsWithStats = await Promise.all(
    tenants.map(async (t) => {
      const todaysOrders = await prisma.order.findMany({
        where: { tenantId: t.id, createdAt: { gte: today }, status: { not: "cancelled" } },
      });
      const todaysRevenue = todaysOrders.reduce((sum, o) => sum + Number(o.total), 0);
      return {
        ...t,
        todaysRevenue: Math.round(todaysRevenue * 100) / 100,
        todaysOrders: todaysOrders.length,
      };
    })
  );

  return NextResponse.json(tenantsWithStats);
}

// POST /api/admin/tenants — create new tenant
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { name, slug, ownerEmail, plan } = body;

  if (!name || !slug || !ownerEmail) {
    return NextResponse.json({ error: "name, slug, and ownerEmail are required" }, { status: 400 });
  }

  // Validate slug format
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json({ error: "slug must be lowercase alphanumeric with hyphens" }, { status: 400 });
  }

  const existing = await prisma.tenant.findUnique({ where: { slug } });
  if (existing) {
    return NextResponse.json({ error: "Slug already in use" }, { status: 409 });
  }

  const bcrypt = require("bcryptjs");

  const tenant = await prisma.tenant.create({
    data: {
      name,
      slug,
      ownerEmail,
      plan: plan || "free",
    },
  });

  // Create or find the owner user and add them as a TenantMember
  let ownerUser = await prisma.user.findUnique({ where: { email: ownerEmail } });
  if (!ownerUser) {
    const hashedPassword = await bcrypt.hash("password123", 10);
    ownerUser = await prisma.user.create({
      data: { email: ownerEmail, name: name + " Owner", password: hashedPassword },
    });
  }

  await prisma.tenantMember.create({
    data: { tenantId: tenant.id, userId: ownerUser.id, role: "owner" },
  });

  return NextResponse.json(tenant, { status: 201 });
}
