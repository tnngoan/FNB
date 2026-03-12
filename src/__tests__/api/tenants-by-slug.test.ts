import { getCurrentUser } from "@/lib/auth";
import prisma from "@/__mocks__/prisma";
import { GET } from "@/app/api/tenants/by-slug/route";
import {
  makeAdmin,
  makeOwner,
  makeNonMember,
  makeRequest,
  makeTenant,
  parseJson,
  TENANT_ID,
  TENANT_SLUG,
} from "../helpers";

jest.mock("@/lib/db", () => ({ prisma: require("../../__mocks__/prisma").default }));
jest.mock("@/lib/auth");

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;

describe("GET /api/tenants/by-slug", () => {
  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await GET(makeRequest(`/api/tenants/by-slug?slug=${TENANT_SLUG}`) as any);
    expect(res.status).toBe(401);
  });

  it("returns 400 when slug is missing", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await GET(makeRequest("/api/tenants/by-slug") as any);
    expect(res.status).toBe(400);
  });

  it("returns 404 when tenant does not exist", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.tenant.findUnique as jest.Mock).mockResolvedValue(null);
    const res = await GET(makeRequest("/api/tenants/by-slug?slug=nonexistent") as any);
    expect(res.status).toBe(404);
  });

  it("returns 403 when user is not member and not admin", async () => {
    mockGetCurrentUser.mockResolvedValue(makeNonMember());
    (prisma.tenant.findUnique as jest.Mock).mockResolvedValue(makeTenant());
    const res = await GET(makeRequest(`/api/tenants/by-slug?slug=${TENANT_SLUG}`) as any);
    expect(res.status).toBe(403);
  });

  it("returns tenant for member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.tenant.findUnique as jest.Mock).mockResolvedValue(makeTenant());

    const res = await GET(makeRequest(`/api/tenants/by-slug?slug=${TENANT_SLUG}`) as any);
    const data = await parseJson(res);

    expect(res.status).toBe(200);
    expect(data.id).toBe(TENANT_ID);
    expect(data.slug).toBe(TENANT_SLUG);
    expect(data.name).toBe("Pizza Palace");
    expect(data.plan).toBe("free");
  });

  it("returns tenant for admin even if not member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.tenant.findUnique as jest.Mock).mockResolvedValue(makeTenant());

    const res = await GET(makeRequest(`/api/tenants/by-slug?slug=${TENANT_SLUG}`) as any);
    expect(res.status).toBe(200);
  });
});
