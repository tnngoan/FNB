import { getCurrentUser } from "@/lib/auth";
import prisma from "@/__mocks__/prisma";
import { PATCH, DELETE } from "@/app/api/staff/[id]/route";
import {
  makeAdmin,
  makeOwner,
  makeManager,
  makeStaff,
  makeNonMember,
  makeJsonRequest,
  makeRequest,
  makeMember,
  parseJson,
  MEMBER_ID,
  TENANT_ID,
} from "../helpers";

jest.mock("@/lib/db", () => ({ prisma: require("../../__mocks__/prisma").default }));
jest.mock("@/lib/auth");

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;

const makeParams = (id: string) => ({ params: Promise.resolve({ id }) });

describe("PATCH /api/staff/[id]", () => {
  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await PATCH(
      makeJsonRequest(`/api/staff/${MEMBER_ID}`, { role: "manager" }, "PATCH") as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(401);
  });

  it("returns 404 when member not found", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await PATCH(
      makeJsonRequest(`/api/staff/${MEMBER_ID}`, { role: "manager" }, "PATCH") as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(404);
  });

  it("returns 403 for non-owner", async () => {
    mockGetCurrentUser.mockResolvedValue(makeManager());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(makeMember());

    const res = await PATCH(
      makeJsonRequest(`/api/staff/${MEMBER_ID}`, { role: "staff" }, "PATCH") as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(403);
  });

  it("returns 403 for staff role", async () => {
    mockGetCurrentUser.mockResolvedValue(makeStaff());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(makeMember());

    const res = await PATCH(
      makeJsonRequest(`/api/staff/${MEMBER_ID}`, { role: "staff" }, "PATCH") as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(403);
  });

  it("updates role for owner", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(makeMember());
    (prisma.tenantMember.update as jest.Mock).mockResolvedValue(
      makeMember({ role: "manager" })
    );

    const res = await PATCH(
      makeJsonRequest(`/api/staff/${MEMBER_ID}`, { role: "manager" }, "PATCH") as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(200);
    expect(prisma.tenantMember.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ role: "manager" }),
      })
    );
  });

  it("updates isActive flag", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(makeMember());
    (prisma.tenantMember.update as jest.Mock).mockResolvedValue(
      makeMember({ isActive: false })
    );

    const res = await PATCH(
      makeJsonRequest(`/api/staff/${MEMBER_ID}`, { isActive: false }, "PATCH") as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(200);
    expect(prisma.tenantMember.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isActive: false }),
      })
    );
  });

  it("allows admin to update", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(makeMember());
    (prisma.tenantMember.update as jest.Mock).mockResolvedValue(makeMember({ role: "manager" }));

    const res = await PATCH(
      makeJsonRequest(`/api/staff/${MEMBER_ID}`, { role: "manager" }, "PATCH") as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(200);
  });
});

describe("DELETE /api/staff/[id]", () => {
  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await DELETE(
      makeRequest(`/api/staff/${MEMBER_ID}`) as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(401);
  });

  it("returns 404 when member not found", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await DELETE(
      makeRequest(`/api/staff/${MEMBER_ID}`) as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(404);
  });

  it("returns 403 for non-owner", async () => {
    mockGetCurrentUser.mockResolvedValue(makeManager());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(makeMember());

    const res = await DELETE(
      makeRequest(`/api/staff/${MEMBER_ID}`) as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(403);
  });

  it("deletes member for owner", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(makeMember());
    (prisma.tenantMember.delete as jest.Mock).mockResolvedValue({});

    const res = await DELETE(
      makeRequest(`/api/staff/${MEMBER_ID}`) as any,
      makeParams(MEMBER_ID) as any
    );
    const data = await parseJson(res);
    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(prisma.tenantMember.delete).toHaveBeenCalledWith({ where: { id: MEMBER_ID } });
  });

  it("allows admin to delete", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.tenantMember.findUnique as jest.Mock).mockResolvedValue(makeMember());
    (prisma.tenantMember.delete as jest.Mock).mockResolvedValue({});

    const res = await DELETE(
      makeRequest(`/api/staff/${MEMBER_ID}`) as any,
      makeParams(MEMBER_ID) as any
    );
    expect(res.status).toBe(200);
  });
});
