import { getCurrentUser } from "@/lib/auth";
import prisma from "@/__mocks__/prisma";
import { GET, POST } from "@/app/api/staff/route";
import {
  makeAdmin,
  makeOwner,
  makeManager,
  makeStaff,
  makeNonMember,
  makeRequest,
  makeJsonRequest,
  makeMember,
  parseJson,
  TENANT_ID,
  USER_ID,
} from "../helpers";

jest.mock("@/lib/db", () => ({ prisma: require("../../__mocks__/prisma").default }));
jest.mock("@/lib/auth");
jest.mock("bcryptjs", () => ({ hash: jest.fn().mockResolvedValue("hashed-pw"), compare: jest.fn() }));

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;

describe("GET /api/staff", () => {
  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await GET(makeRequest(`/api/staff?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(401);
  });

  it("returns 400 when tenantId is missing", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await GET(makeRequest("/api/staff") as any);
    expect(res.status).toBe(400);
  });

  it("returns 403 for staff role", async () => {
    mockGetCurrentUser.mockResolvedValue(makeStaff());
    const res = await GET(makeRequest(`/api/staff?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(403);
  });

  it("returns 403 for non-member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeNonMember());
    const res = await GET(makeRequest(`/api/staff?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(403);
  });

  it("returns staff list for owner", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const members = [makeMember(), makeMember({ id: "m2", role: "manager" })];
    (prisma.tenantMember.findMany as jest.Mock).mockResolvedValue(members);

    const res = await GET(makeRequest(`/api/staff?tenantId=${TENANT_ID}`) as any);
    const data = await parseJson(res);
    expect(res.status).toBe(200);
    expect(data).toHaveLength(2);
  });

  it("returns staff list for manager", async () => {
    mockGetCurrentUser.mockResolvedValue(makeManager());
    (prisma.tenantMember.findMany as jest.Mock).mockResolvedValue([makeMember()]);

    const res = await GET(makeRequest(`/api/staff?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(200);
  });

  it("returns staff list for admin", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.tenantMember.findMany as jest.Mock).mockResolvedValue([]);

    const res = await GET(makeRequest(`/api/staff?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(200);
  });
});

describe("POST /api/staff", () => {
  const validBody = {
    tenantId: TENANT_ID,
    email: "new@test.com",
    name: "New Staff",
    role: "staff",
    password: "secret123",
  };

  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await POST(makeJsonRequest("/api/staff", validBody) as any);
    expect(res.status).toBe(401);
  });

  it("returns 400 when required fields missing", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await POST(makeJsonRequest("/api/staff", { tenantId: TENANT_ID }) as any);
    expect(res.status).toBe(400);
  });

  it("returns 403 for staff role trying to add staff", async () => {
    mockGetCurrentUser.mockResolvedValue(makeStaff());
    const res = await POST(makeJsonRequest("/api/staff", validBody) as any);
    expect(res.status).toBe(403);
  });

  it("returns 403 for non-member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeNonMember());
    const res = await POST(makeJsonRequest("/api/staff", validBody) as any);
    expect(res.status).toBe(403);
  });

  it("returns 403 when manager tries to assign manager role", async () => {
    mockGetCurrentUser.mockResolvedValue(makeManager());
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.user.create as jest.Mock).mockResolvedValue({ id: "new-u" });

    const res = await POST(
      makeJsonRequest("/api/staff", { ...validBody, role: "manager" }) as any
    );
    expect(res.status).toBe(403);
    expect((await parseJson(res)).error).toContain("Only owners");
  });

  it("returns 409 when user is already a member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: "existing-u", email: "new@test.com" });
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue({ id: "existing-m" });

    const res = await POST(makeJsonRequest("/api/staff", validBody) as any);
    expect(res.status).toBe(409);
  });

  it("creates new user and member when user does not exist", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.user.create as jest.Mock).mockResolvedValue({ id: "new-user-id" });
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.tenantMember.create as jest.Mock).mockResolvedValue(
      makeMember({ userId: "new-user-id", role: "staff" })
    );

    const res = await POST(makeJsonRequest("/api/staff", validBody) as any);
    expect(res.status).toBe(201);
    expect(prisma.user.create).toHaveBeenCalled();
    expect(prisma.tenantMember.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ role: "staff" }),
      })
    );
  });

  it("uses existing user when user already exists", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: "existing-u" });
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.tenantMember.create as jest.Mock).mockResolvedValue(makeMember());

    const res = await POST(makeJsonRequest("/api/staff", validBody) as any);
    expect(res.status).toBe(201);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("allows owner to assign manager role", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.user.create as jest.Mock).mockResolvedValue({ id: "new-u" });
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.tenantMember.create as jest.Mock).mockResolvedValue(
      makeMember({ role: "manager" })
    );

    const res = await POST(
      makeJsonRequest("/api/staff", { ...validBody, role: "manager" }) as any
    );
    expect(res.status).toBe(201);
  });

  it("allows admin to assign manager role", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.user.create as jest.Mock).mockResolvedValue({ id: "new-u" });
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.tenantMember.create as jest.Mock).mockResolvedValue(
      makeMember({ role: "manager" })
    );

    const res = await POST(
      makeJsonRequest("/api/staff", { ...validBody, role: "manager" }) as any
    );
    expect(res.status).toBe(201);
  });
});
