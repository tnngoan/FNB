import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";

export type Membership = {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  role: string;
};

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
  memberships: Membership[];
};

export async function getSession() {
  return getServerSession(authOptions);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getSession();
  if (!session?.user) return null;
  return session.user as unknown as SessionUser;
}

export function hasRole(memberships: Membership[], tenantId: string, roles: string[]): boolean {
  const membership = memberships.find((m) => m.tenantId === tenantId);
  return membership ? roles.includes(membership.role) : false;
}

export function getTenantRole(memberships: Membership[], tenantId: string): string | null {
  const membership = memberships.find((m) => m.tenantId === tenantId);
  return membership?.role ?? null;
}
