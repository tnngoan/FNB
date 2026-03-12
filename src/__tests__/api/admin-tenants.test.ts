import { getCurrentUser } from "@/lib/auth";
import prisma from "@/__mocks__/prisma";
import { GET, POST } from "@/app/api/admin/tenants/route";
import {
  makeAdmin,
  makeOwner,
  makeRequest,
  makeJsonRequest,
  makeTenant,
  parseJson,
  TENANT_ID,
} from "../helpers";

jest.mock("@/lib/db", () => ({ prisma: require("../../__mocks__/prisma").default }));
jest.mock("@/lib/auth");
jest.mock("bcryptjs", () => ({ hash: jest.fn().mockResolvedValue("hashed-pw"), compare: jest.fn() }));

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;

describe("GET /api/admin/tenants", () => {
  it("returns 403 when user is not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await GET(makeRequest("/api/admin/tenants") as any);
    expect(res.status).toBe(403);
  });

  it("returns 403 when user is not admin", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await GET(makeRequest("/api/admin/tenants") as any);
    expect(res.status).toBe(403);
  });

  it("returns tenants with today stats for admin", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());

    const tenant = makeTenant({ _count: { members: 3, orders: 10 } });
    (prisma.tenant.findMany as jest.Mock).mockResolvedValue([tenant]);
    (prisma.order.findMany as jest.Mock).mockResolvedValue([
      { total: 25.5 },
      { total: 30.0 },
    ]);

    const res = await GET(makeRequest("/api/admin/tenants") as any);
    const data = await parseJson(res);

    expect(res.status).toBe(200);
    expect(data).toHaveLength(1);
    expect(data[0].todaysRevenue).toBe(55.5);
    expect(data[0].todaysOrders).toBe(2);
  });

  it("returns empty array when no tenants exist", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.tenant.findMany as jest.Mock).mockResolvedValue([]);

    const res = await GET(makeRequest("/api/admin/tenants") as any);
    const data = await parseJson(res);
    expect(data).toEqual([]);
  });
});

describe("POST /api/admin/tenants", () => {
  it("returns 403 when user is not admin", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await POST(
      makeJsonRequest("/api/admin/tenants", { name: "New", slug: "new", ownerEmail: "a@b.com" }) as any
    );
    expect(res.status).toBe(403);
  });

  it("returns 400 when required fields are missing", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    const res = await POST(
      makeJsonRequest("/api/admin/tenants", { name: "New" }) as any
    );
    expect(res.status).toBe(400);
    const data = await parseJson(res);
    expect(data.error).toContain("required");
  });

  it("returns 400 when slug format is invalid", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    const res = await POST(
      makeJsonRequest("/api/admin/tenants", { name: "New", slug: "INVALID SLUG!", ownerEmail: "a@b.com" }) as any
    );
    expect(res.status).toBe(400);
    expect((await parseJson(res)).error).toContain("slug");
  });

  it("returns 409 when slug already exists", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.tenant.findUnique as jest.Mock).mockResolvedValue(makeTenant());

    const res = await POST(
      makeJsonRequest("/api/admin/tenants", { name: "New", slug: "pizza-palace", ownerEmail: "a@b.com" }) as any
    );
    expect(res.status).toBe(409);
  });

  it("creates tenant with existing owner user", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.tenant.findUnique as jest.Mock).mockResolvedValue(null); // slug not taken
    const newTenant = makeTenant({ id: "new-tenant-id", slug: "new-place" });
    (prisma.tenant.create as jest.Mock).mockResolvedValue(newTenant);
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "existing-user",
      email: "a@b.com",
    });
    (prisma.tenantMember.create as jest.Mock).mockResolvedValue({});

    const res = await POST(
      makeJsonRequest("/api/admin/tenants", {
        name: "New Place",
        slug: "new-place",
        ownerEmail: "a@b.com",
        plan: "pro",
      }) as any
    );

    expect(res.status).toBe(201);
    expect(prisma.tenant.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ slug: "new-place", plan: "pro" }),
      })
    );
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.tenantMember.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ role: "owner" }),
      })
    );
  });

  it("creates tenant and new owner user when user does not exist", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.tenant.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.tenant.create as jest.Mock).mockResolvedValue(makeTenant());
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null); // user not found
    (prisma.user.create as jest.Mock).mockResolvedValue({ id: "new-user-id", email: "new@test.com" });
    (prisma.tenantMember.create as jest.Mock).mockResolvedValue({});

    const res = await POST(
      makeJsonRequest("/api/admin/tenants", {
        name: "New",
        slug: "new-slug",
        ownerEmail: "new@test.com",
      }) as any
    );

    expect(res.status).toBe(201);
    expect(prisma.user.create).toHaveBeenCalled();
  });

  it("defaults plan to free when not specified", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.tenant.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.tenant.create as jest.Mock).mockResolvedValue(makeTenant());
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: "u1", email: "a@b.com" });
    (prisma.tenantMember.create as jest.Mock).mockResolvedValue({});

    await POST(
      makeJsonRequest("/api/admin/tenants", { name: "New", slug: "new", ownerEmail: "a@b.com" }) as any
    );

    expect(prisma.tenant.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ plan: "free" }),
      })
    );
  });
});
