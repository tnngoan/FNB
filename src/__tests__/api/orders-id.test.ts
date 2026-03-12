import { getCurrentUser } from "@/lib/auth";
import prisma from "@/__mocks__/prisma";
import { PATCH, DELETE } from "@/app/api/orders/[id]/route";
import {
  makeAdmin,
  makeOwner,
  makeManager,
  makeStaff,
  makeNonMember,
  makeJsonRequest,
  makeRequest,
  makeOrder,
  parseJson,
  ORDER_ID,
  TENANT_ID,
} from "../helpers";

jest.mock("@/lib/db", () => ({ prisma: require("../../__mocks__/prisma").default }));
jest.mock("@/lib/auth");

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;

const makeParams = (id: string) => ({ params: Promise.resolve({ id }) });

describe("PATCH /api/orders/[id]", () => {
  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await PATCH(
      makeJsonRequest(`/api/orders/${ORDER_ID}`, { status: "confirmed" }, "PATCH") as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(401);
  });

  it("returns 404 when order not found", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await PATCH(
      makeJsonRequest(`/api/orders/${ORDER_ID}`, { status: "confirmed" }, "PATCH") as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(404);
  });

  it("returns 403 for non-member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeNonMember());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());

    const res = await PATCH(
      makeJsonRequest(`/api/orders/${ORDER_ID}`, { status: "confirmed" }, "PATCH") as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(403);
  });

  it("returns 400 for invalid status", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());

    const res = await PATCH(
      makeJsonRequest(`/api/orders/${ORDER_ID}`, { status: "invalid-status" }, "PATCH") as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(400);
    expect((await parseJson(res)).error).toContain("Invalid status");
  });

  it("updates order status", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());
    (prisma.order.update as jest.Mock).mockResolvedValue(makeOrder({ status: "confirmed" }));

    const res = await PATCH(
      makeJsonRequest(`/api/orders/${ORDER_ID}`, { status: "confirmed" }, "PATCH") as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(200);
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "confirmed" }),
      })
    );
  });

  it("emits order:updated for non-cancelled status", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());
    const updated = makeOrder({ status: "confirmed" });
    (prisma.order.update as jest.Mock).mockResolvedValue(updated);

    await PATCH(
      makeJsonRequest(`/api/orders/${ORDER_ID}`, { status: "confirmed" }, "PATCH") as any,
      makeParams(ORDER_ID) as any
    );

    expect((global as any).io.to).toHaveBeenCalledWith(`tenant:${TENANT_ID}:orders`);
    expect((global as any).io.emit).toHaveBeenCalledWith("order:updated", updated);
  });

  it("emits order:cancelled when status is cancelled", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());
    const updated = makeOrder({ status: "cancelled" });
    (prisma.order.update as jest.Mock).mockResolvedValue(updated);

    await PATCH(
      makeJsonRequest(`/api/orders/${ORDER_ID}`, { status: "cancelled" }, "PATCH") as any,
      makeParams(ORDER_ID) as any
    );

    expect((global as any).io.emit).toHaveBeenCalledWith("order:cancelled", updated);
  });

  it("updates assignedTo", async () => {
    mockGetCurrentUser.mockResolvedValue(makeStaff());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());
    (prisma.order.update as jest.Mock).mockResolvedValue(makeOrder({ assignedTo: "user-123" }));

    const res = await PATCH(
      makeJsonRequest(`/api/orders/${ORDER_ID}`, { assignedTo: "user-123" }, "PATCH") as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(200);
  });

  it("allows staff to update order status", async () => {
    mockGetCurrentUser.mockResolvedValue(makeStaff());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());
    (prisma.order.update as jest.Mock).mockResolvedValue(makeOrder({ status: "preparing" }));

    const res = await PATCH(
      makeJsonRequest(`/api/orders/${ORDER_ID}`, { status: "preparing" }, "PATCH") as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(200);
  });

  it("validates all valid statuses", async () => {
    const validStatuses = ["new", "confirmed", "preparing", "ready", "completed", "paid", "cancelled"];
    for (const status of validStatuses) {
      mockGetCurrentUser.mockResolvedValue(makeOwner());
      (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());
      (prisma.order.update as jest.Mock).mockResolvedValue(makeOrder({ status }));

      const res = await PATCH(
        makeJsonRequest(`/api/orders/${ORDER_ID}`, { status }, "PATCH") as any,
        makeParams(ORDER_ID) as any
      );
      expect(res.status).toBe(200);
      jest.clearAllMocks();
    }
  });
});

describe("DELETE /api/orders/[id]", () => {
  it("returns 401 when not authenticated", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await DELETE(
      makeRequest(`/api/orders/${ORDER_ID}`) as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(401);
  });

  it("returns 404 when order not found", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await DELETE(
      makeRequest(`/api/orders/${ORDER_ID}`) as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(404);
  });

  it("returns 403 for staff role", async () => {
    mockGetCurrentUser.mockResolvedValue(makeStaff());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());

    const res = await DELETE(
      makeRequest(`/api/orders/${ORDER_ID}`) as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(403);
  });

  it("returns 403 for non-member", async () => {
    mockGetCurrentUser.mockResolvedValue(makeNonMember());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());

    const res = await DELETE(
      makeRequest(`/api/orders/${ORDER_ID}`) as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(403);
  });

  it("deletes order for owner", async () => {
    mockGetCurrentUser.mockResolvedValue(makeOwner());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());
    (prisma.order.delete as jest.Mock).mockResolvedValue({});

    const res = await DELETE(
      makeRequest(`/api/orders/${ORDER_ID}`) as any,
      makeParams(ORDER_ID) as any
    );
    const data = await parseJson(res);
    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
  });

  it("allows manager to delete", async () => {
    mockGetCurrentUser.mockResolvedValue(makeManager());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());
    (prisma.order.delete as jest.Mock).mockResolvedValue({});

    const res = await DELETE(
      makeRequest(`/api/orders/${ORDER_ID}`) as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(200);
  });

  it("allows admin to delete", async () => {
    mockGetCurrentUser.mockResolvedValue(makeAdmin());
    (prisma.order.findUnique as jest.Mock).mockResolvedValue(makeOrder());
    (prisma.order.delete as jest.Mock).mockResolvedValue({});

    const res = await DELETE(
      makeRequest(`/api/orders/${ORDER_ID}`) as any,
      makeParams(ORDER_ID) as any
    );
    expect(res.status).toBe(200);
  });
});
