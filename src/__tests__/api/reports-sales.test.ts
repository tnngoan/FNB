import { getCurrentUser } from "@/lib/auth";
import prisma from "@/__mocks__/prisma";
import { GET } from "@/app/api/reports/sales/route";
import {
  makeAdmin,
  makeOwner,
  makeManager,
  makeStaff,
  makeNonMember,
  makeRequest,
  makeOrder,
  parseJson,
  TENANT_ID,
} from "../helpers";

jest.mock("@/lib/db", () => ({ prisma: require("../../__mocks__/prisma").default }));
jest.mock("@/lib/auth");

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;

describe("GET /api/reports/sales", () => {
  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await GET(makeRequest(`/api/reports/sales?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(401);
  });

  it("returns 400 when tenantId missing", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await GET(makeRequest("/api/reports/sales") as any);
    expect(res.status).toBe(400);
  });

  it("returns 403 for staff role", async () => {
    mockGetCurrentUser.mockResolvedValue(makeStaff());
    const res = await GET(makeRequest(`/api/reports/sales?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(403);
  });

  it("returns 403 for non-member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeNonMember());
    const res = await GET(makeRequest(`/api/reports/sales?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(403);
  });

  it("returns sales report for owner", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());

    const orders = [
      makeOrder({ total: 50, createdAt: new Date("2025-06-10T10:00:00Z") }),
      makeOrder({ total: 30, createdAt: new Date("2025-06-10T14:00:00Z") }),
      makeOrder({ total: 20, createdAt: new Date("2025-06-11T12:00:00Z") }),
    ];
    (prisma.order.findMany as jest.Mock).mockResolvedValue(orders);
    (prisma.order.count as jest.Mock).mockResolvedValue(2); // cancelled orders
    (prisma.order.groupBy as jest.Mock).mockResolvedValue([
      { status: "new", _count: 3 },
      { status: "cancelled", _count: 2 },
    ]);

    const res = await GET(makeRequest(`/api/reports/sales?tenantId=${TENANT_ID}`) as any);
    const data = await parseJson(res);

    expect(res.status).toBe(200);
    expect(data.summary.totalRevenue).toBe(100);
    expect(data.summary.totalOrders).toBe(3);
    expect(data.summary.avgTicket).toBeCloseTo(33.33, 1);
    expect(data.summary.cancelledOrders).toBe(2);
    expect(data.dailyTrend).toHaveLength(2); // 2 distinct dates
    expect(data.statusDistribution).toHaveLength(2);
    expect(data.period).toHaveProperty("from");
    expect(data.period).toHaveProperty("to");
  });

  it("returns report for manager", async () => {
    mockGetCurrentUser.mockResolvedValue(makeManager());
    (prisma.order.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.order.count as jest.Mock).mockResolvedValue(0);
    (prisma.order.groupBy as jest.Mock).mockResolvedValue([]);

    const res = await GET(makeRequest(`/api/reports/sales?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(200);
  });

  it("returns report for admin", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.order.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.order.count as jest.Mock).mockResolvedValue(0);
    (prisma.order.groupBy as jest.Mock).mockResolvedValue([]);

    const res = await GET(makeRequest(`/api/reports/sales?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(200);
  });

  it("handles date range parameters", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.order.count as jest.Mock).mockResolvedValue(0);
    (prisma.order.groupBy as jest.Mock).mockResolvedValue([]);

    const res = await GET(
      makeRequest(`/api/reports/sales?tenantId=${TENANT_ID}&from=2025-01-01&to=2025-06-30`) as any
    );
    const data = await parseJson(res);

    expect(res.status).toBe(200);
    expect(data.period).toBeDefined();
  });

  it("handles empty data with zero averages", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.order.count as jest.Mock).mockResolvedValue(0);
    (prisma.order.groupBy as jest.Mock).mockResolvedValue([]);

    const res = await GET(makeRequest(`/api/reports/sales?tenantId=${TENANT_ID}`) as any);
    const data = await parseJson(res);

    expect(data.summary.totalRevenue).toBe(0);
    expect(data.summary.totalOrders).toBe(0);
    expect(data.summary.avgTicket).toBe(0);
    expect(data.dailyTrend).toEqual([]);
  });

  it("groups daily trend correctly", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const orders = [
      makeOrder({ total: 10, createdAt: new Date("2025-06-10T08:00:00Z") }),
      makeOrder({ total: 20, createdAt: new Date("2025-06-10T20:00:00Z") }),
      makeOrder({ total: 30, createdAt: new Date("2025-06-11T12:00:00Z") }),
    ];
    (prisma.order.findMany as jest.Mock).mockResolvedValue(orders);
    (prisma.order.count as jest.Mock).mockResolvedValue(0);
    (prisma.order.groupBy as jest.Mock).mockResolvedValue([]);

    const res = await GET(makeRequest(`/api/reports/sales?tenantId=${TENANT_ID}`) as any);
    const data = await parseJson(res);

    expect(data.dailyTrend).toHaveLength(2);
    const june10 = data.dailyTrend.find((d: any) => d.date === "2025-06-10");
    expect(june10.revenue).toBe(30);
    expect(june10.orders).toBe(2);
  });
});
