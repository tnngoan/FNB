import { getCurrentUser } from "@/lib/auth";
import prisma from "@/__mocks__/prisma";
import { GET, POST } from "@/app/api/orders/route";
import {
  makeAdmin,
  makeOwner,
  makeManager,
  makeStaff,
  makeNonMember,
  makeRequest,
  makeJsonRequest,
  makeOrder,
  parseJson,
  TENANT_ID,
} from "../helpers";

jest.mock("@/lib/db", () => ({ prisma: require("../../__mocks__/prisma").default }));
jest.mock("@/lib/auth");

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;

describe("GET /api/orders", () => {
  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await GET(makeRequest(`/api/orders?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(401);
  });

  it("returns 400 when tenantId is missing", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await GET(makeRequest("/api/orders") as any);
    expect(res.status).toBe(400);
  });

  it("returns 403 for non-member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeNonMember());
    const res = await GET(makeRequest(`/api/orders?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(403);
  });

  it("returns all orders for member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeStaff());
    const orders = [makeOrder(), makeOrder({ id: "order-002", status: "confirmed" })];
    (prisma.order.findMany as jest.Mock).mockResolvedValue(orders);

    const res = await GET(makeRequest(`/api/orders?tenantId=${TENANT_ID}`) as any);
    const data = await parseJson(res);
    expect(res.status).toBe(200);
    expect(data).toHaveLength(2);
  });

  it("filters by status", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findMany as jest.Mock).mockResolvedValue([makeOrder({ status: "new" })]);

    const res = await GET(makeRequest(`/api/orders?tenantId=${TENANT_ID}&status=new`) as any);
    expect(res.status).toBe(200);
    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: TENANT_ID, status: "new" }),
      })
    );
  });

  it("ignores status=all filter", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

    await GET(makeRequest(`/api/orders?tenantId=${TENANT_ID}&status=all`) as any);
    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: TENANT_ID },
      })
    );
  });

  it("allows admin to view orders", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.order.findMany as jest.Mock).mockResolvedValue([]);

    const res = await GET(makeRequest(`/api/orders?tenantId=${TENANT_ID}`) as any);
    expect(res.status).toBe(200);
  });
});

describe("POST /api/orders", () => {
  const validBody = {
    tenantId: TENANT_ID,
    customerName: "John",
    items: [
      { name: "Pizza", price: 10, qty: 2 },
      { name: "Soda", price: 3, qty: 1 },
    ],
    notes: "Extra cheese",
  };

  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await POST(makeJsonRequest("/api/orders", validBody) as any);
    expect(res.status).toBe(401);
  });

  it("returns 400 when tenantId missing", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await POST(makeJsonRequest("/api/orders", { items: [{ name: "a", price: 1, qty: 1 }] }) as any);
    expect(res.status).toBe(400);
  });

  it("returns 400 when items is empty", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await POST(makeJsonRequest("/api/orders", { tenantId: TENANT_ID, items: [] }) as any);
    expect(res.status).toBe(400);
  });

  it("returns 400 when items is not an array", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const res = await POST(makeJsonRequest("/api/orders", { tenantId: TENANT_ID, items: "not-array" }) as any);
    expect(res.status).toBe(400);
  });

  it("returns 403 for staff role", async () => {
    mockGetCurrentUser.mockResolvedValue(makeStaff());
    const res = await POST(makeJsonRequest("/api/orders", validBody) as any);
    expect(res.status).toBe(403);
  });

  it("returns 403 for non-member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeNonMember());
    const res = await POST(makeJsonRequest("/api/orders", validBody) as any);
    expect(res.status).toBe(403);
  });

  it("creates order with correct calculations", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    // subtotal = (10*2) + (3*1) = 23
    // tax = 23 * 0.1 = 2.3
    // total = 23 + 2.3 = 25.3
    const createdOrder = makeOrder({
      subtotal: 23,
      tax: 2.3,
      total: 25.3,
      items: validBody.items,
    });
    (prisma.order.create as jest.Mock).mockResolvedValue(createdOrder);

    const res = await POST(makeJsonRequest("/api/orders", validBody) as any);
    expect(res.status).toBe(201);
    expect(prisma.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: TENANT_ID,
          subtotal: 23,
          tax: 2.3,
          total: 25.3,
          status: "new",
          customerName: "John",
          notes: "Extra cheese",
        }),
      })
    );
  });

  it("emits socket event on order creation", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    const order = makeOrder();
    (prisma.order.create as jest.Mock).mockResolvedValue(order);

    await POST(makeJsonRequest("/api/orders", validBody) as any);

    expect((global as any).io.to).toHaveBeenCalledWith(`tenant:${TENANT_ID}:orders`);
    expect((global as any).io.emit).toHaveBeenCalledWith("order:created", order);
  });

  it("allows manager to create orders", async () => {
    mockGetCurrentUser.mockResolvedValue(makeManager());
    (prisma.order.create as jest.Mock).mockResolvedValue(makeOrder());

    const res = await POST(makeJsonRequest("/api/orders", validBody) as any);
    expect(res.status).toBe(201);
  });

  it("allows admin to create orders", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.order.create as jest.Mock).mockResolvedValue(makeOrder());

    const res = await POST(makeJsonRequest("/api/orders", validBody) as any);
    expect(res.status).toBe(201);
  });

  it("handles null customerName and notes", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.create as jest.Mock).mockResolvedValue(makeOrder());

    await POST(
      makeJsonRequest("/api/orders", {
        tenantId: TENANT_ID,
        items: [{ name: "Pizza", price: 10, qty: 1 }],
      }) as any
    );

    expect(prisma.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          customerName: null,
          notes: null,
          assignedTo: null,
        }),
      })
    );
  });
});
