import { SessionUser } from "@/lib/auth";

// ─── Test fixtures ───────────────────────────────────────────────────────────

export const TENANT_ID = "tenant-001";
export const TENANT_SLUG = "pizza-palace";
export const USER_ID = "user-001";
export const MEMBER_ID = "member-001";
export const ORDER_ID = "order-001";

export function makeAdmin(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: "admin-001",
    email: "admin@test.com",
    name: "Admin User",
    isAdmin: true,
    memberships: [],
    ...overrides,
  };
}

export function makeOwner(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: USER_ID,
    email: "owner@test.com",
    name: "Owner User",
    isAdmin: false,
    memberships: [
      {
        tenantId: TENANT_ID,
        tenantName: "Pizza Palace",
        tenantSlug: TENANT_SLUG,
        role: "owner",
      },
    ],
    ...overrides,
  };
}

export function makeManager(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: "manager-001",
    email: "manager@test.com",
    name: "Manager User",
    isAdmin: false,
    memberships: [
      {
        tenantId: TENANT_ID,
        tenantName: "Pizza Palace",
        tenantSlug: TENANT_SLUG,
        role: "manager",
      },
    ],
    ...overrides,
  };
}

export function makeStaff(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: "staff-001",
    email: "staff@test.com",
    name: "Staff User",
    isAdmin: false,
    memberships: [
      {
        tenantId: TENANT_ID,
        tenantName: "Pizza Palace",
        tenantSlug: TENANT_SLUG,
        role: "staff",
      },
    ],
    ...overrides,
  };
}

export function makeNonMember(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: "stranger-001",
    email: "stranger@test.com",
    name: "Stranger",
    isAdmin: false,
    memberships: [],
    ...overrides,
  };
}

export function makeTenant(overrides: any = {}) {
  return {
    id: TENANT_ID,
    name: "Pizza Palace",
    slug: TENANT_SLUG,
    ownerEmail: "owner@test.com",
    plan: "free",
    createdAt: new Date("2025-01-01"),
    updatedAt: new Date("2025-01-01"),
    settings: null,
    ...overrides,
  };
}

export function makeOrder(overrides: any = {}) {
  return {
    id: ORDER_ID,
    tenantId: TENANT_ID,
    orderNumber: 1,
    status: "new",
    customerName: "John Doe",
    items: [{ name: "Pizza", price: 10, qty: 2 }],
    subtotal: 20,
    tax: 2,
    total: 22,
    notes: null,
    assignedTo: null,
    assignee: null,
    createdAt: new Date("2025-06-15T12:00:00Z"),
    updatedAt: new Date("2025-06-15T12:00:00Z"),
    ...overrides,
  };
}

export function makeMember(overrides: any = {}) {
  return {
    id: MEMBER_ID,
    tenantId: TENANT_ID,
    userId: USER_ID,
    role: "staff",
    isActive: true,
    joinedAt: new Date("2025-01-15"),
    user: { id: USER_ID, name: "Staff Person", email: "staffperson@test.com", avatarUrl: null },
    ...overrides,
  };
}

// ─── Request helpers ─────────────────────────────────────────────────────────

export function makeRequest(url: string, init?: RequestInit): Request {
  return new Request(new URL(url, "http://localhost:3000"), init);
}

export function makeJsonRequest(url: string, body: any, method = "POST"): Request {
  return new Request(new URL(url, "http://localhost:3000"), {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function parseJson(response: Response) {
  return response.json();
}
