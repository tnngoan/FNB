import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, hasRole } from "@/lib/auth";

type RoleCheck = {
  tenantId: string;
  allowedRoles: string[];
};

export async function withAuth(
  req: NextRequest,
  handler: (user: any, tenantId?: string) => Promise<NextResponse>,
  roleCheck?: RoleCheck
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (roleCheck) {
    if (!user.isAdmin && !hasRole(user.memberships, roleCheck.tenantId, roleCheck.allowedRoles)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  return handler(user, roleCheck?.tenantId);
}

export async function withAdmin(
  req: NextRequest,
  handler: (user: any) => Promise<NextResponse>
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!user.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return handler(user);
}
