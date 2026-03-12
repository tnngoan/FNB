import { getCurrentUser } from "@/lib/auth";
import prisma from "@/__mocks__/prisma";
import { GET } from "@/app/api/admin/analytics/route";
import { makeAdmin, makeOwner, makeRequest, parseJson } from "../helpers";

jest.mock("@/lib/db", () => ({ prisma: require("../../__mocks__/prisma").default }));
jest.mock("@/lib/auth");

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;

describe("GET /api/admin/analytics", () => {
  it("returns 403 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await GET(makeRequest("/api/admin/analytics") as any);
    expect(res.status).toBe(403);
  });

  it("returns 403 for non-admin users", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await GET(makeRequest("/api/admin/analytics") as any);
    expect(res.status).toBe(403);
  });

  it("returns analytics data for admin", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());

    (prisma.tenant.count as jest.Mock).mockResolvedValue(5);
    (prisma.tenantMember.count as jest.Mock).mockResolvedValue(20);
    (prisma.order.count as jest.Mock).mockResolvedValue(15);
    (prisma.order.findMany as jest.Mock)
      .mockResolvedValueOnce([{ total: 100 }, { total: 50.5 }]) // today's orders
      .mockResolvedValueOnce([
        { total: 30, createdAt: new Date("2025-06-14T10:00:00Z") },
        { total: 70, createdAt: new Date("2025-06-14T15:00:00Z") },
        { total: 50, createdAt: new Date("2025-06-15T12:00:00Z") },
      ]); // weekly orders

    const res = await GET(makeRequest("/api/admin/analytics") as any);
    const data = await parseJson(res);

    expect(res.status).toBe(200);
    expect(data.totalTenants).toBe(5);
    expect(data.totalStaff).toBe(20);
    expect(data.todaysOrders).toBe(15);
    expect(data.todaysRevenue).toBe(150.5);
    expect(Array.isArray(data.weeklyTrend)).toBe(true);
  });

  it("handles empty data gracefully", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());

    (prisma.tenant.count as jest.Mock).mockResolvedValue(0);
    (prisma.tenantMember.count as jest.Mock).mockResolvedValue(0);
    (prisma.order.count as jest.Mock).mockResolvedValue(0);
    (prisma.order.findMany as jest.Mock)
      .mockResolvedValueOnce([]) // today
      .mockResolvedValueOnce([]); // weekly

    const res = await GET(makeRequest("/api/admin/analytics") as any);
    const data = await parseJson(res);

    expect(data.totalTenants).toBe(0);
    expect(data.todaysRevenue).toBe(0);
    expect(data.weeklyTrend).toEqual([]);
  });
});
