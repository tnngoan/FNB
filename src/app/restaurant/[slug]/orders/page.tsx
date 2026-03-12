"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { useSocket } from "@/hooks/useSocket";
import { useTenant } from "@/hooks/useTenant";
import { PrintBillDialog } from "@/components/PrintBillDialog";
import { Plus, RefreshCw, Clock, ChefHat, CheckCircle, XCircle, ArrowRight, Printer, DollarSign } from "lucide-react";

type Order = {
  id: string;
  orderNumber: number;
  status: string;
  customerName: string | null;
  items: { name: string; qty: number; price: number; notes?: string }[];
  subtotal: string;
  tax: string;
  total: string;
  notes: string | null;
  assignee: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
};

const STATUS_CONFIG: Record<string, { label: string; color: string; variant: any; icon: any }> = {
  new: { label: "New", color: "bg-blue-500", variant: "default", icon: Clock },
  confirmed: { label: "Confirmed", color: "bg-indigo-500", variant: "default", icon: CheckCircle },
  preparing: { label: "Preparing", color: "bg-yellow-500", variant: "warning", icon: ChefHat },
  ready: { label: "Ready", color: "bg-green-500", variant: "success", icon: CheckCircle },
  completed: { label: "Completed", color: "bg-gray-500", variant: "secondary", icon: CheckCircle },
  paid: { label: "Paid", color: "bg-emerald-600", variant: "success", icon: DollarSign },
  cancelled: { label: "Cancelled", color: "bg-red-500", variant: "destructive", icon: XCircle },
};

const STATUS_FLOW: Record<string, string[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed"],
  completed: ["paid"],
  paid: [],
  cancelled: [],
};

export default function OrdersPage() {
  const { tenantId, tenantName, role, isOwner, loading: tenantLoading } = useTenant();

  const [orders, setOrders] = useState<Order[]>([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [loading, setLoading] = useState(true);
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [newOrder, setNewOrder] = useState({
    customerName: "",
    items: [{ name: "", qty: 1, price: 0 }],
    notes: "",
  });

  const handleOrderCreated = useCallback((order: Order) => {
    setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
  }, []);

  const handleOrderUpdated = useCallback((order: Order) => {
    setOrders((prev) => prev.map((o) => (o.id === order.id ? order : o)));
  }, []);

  const handleOrderCancelled = useCallback((order: Order) => {
    setOrders((prev) => prev.map((o) => (o.id === order.id ? order : o)));
  }, []);

  useSocket(tenantId || null, {
    "order:created": handleOrderCreated,
    "order:updated": handleOrderUpdated,
    "order:cancelled": handleOrderCancelled,
  });

  const fetchOrders = async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/orders?tenantId=${tenantId}&status=${filterStatus}`);
      if (res.ok) setOrders(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tenantId && !tenantLoading) fetchOrders();
  }, [tenantId, filterStatus, tenantLoading]);

  const updateOrderStatus = async (orderId: string, status: string) => {
    await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    fetchOrders();
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = newOrder.items.filter((i) => i.name && i.price > 0);
    if (validItems.length === 0) return;

    await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tenantId,
        customerName: newOrder.customerName || null,
        items: validItems,
        notes: newOrder.notes || null,
      }),
    });

    setShowCreateDialog(false);
    setNewOrder({ customerName: "", items: [{ name: "", qty: 1, price: 0 }], notes: "" });
    fetchOrders();
  };

  const addItem = () => {
    setNewOrder({ ...newOrder, items: [...newOrder.items, { name: "", qty: 1, price: 0 }] });
  };

  const updateItem = (index: number, field: string, value: any) => {
    const items = [...newOrder.items];
    (items[index] as any)[field] = value;
    setNewOrder({ ...newOrder, items });
  };

  const removeItem = (index: number) => {
    if (newOrder.items.length <= 1) return;
    setNewOrder({ ...newOrder, items: newOrder.items.filter((_, i) => i !== index) });
  };

  const canManageOrders = isOwner || (role && ["owner", "manager"].includes(role));
  const canUpdateStatus = isOwner || role;

  // Group orders by status for kanban-like view
  const activeStatuses = ["new", "confirmed", "preparing", "ready"];
  const filteredOrders = filterStatus === "all" ? orders : orders.filter((o) => o.status === filterStatus);

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Orders</h2>
        <div className="flex items-center gap-2">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Orders</SelectItem>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="confirmed">Confirmed</SelectItem>
              <SelectItem value="preparing">Preparing</SelectItem>
              <SelectItem value="ready">Ready</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={fetchOrders}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          {canManageOrders && (
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button><Plus className="h-4 w-4 mr-1" /> New Order</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Create New Order</DialogTitle>
                  <DialogDescription>Add items and customer details for a new order.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateOrder} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Customer Name (optional)</Label>
                    <Input
                      value={newOrder.customerName}
                      onChange={(e) => setNewOrder({ ...newOrder, customerName: e.target.value })}
                      placeholder="Walk-in customer"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Items</Label>
                    {newOrder.items.map((item, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <Input
                          placeholder="Item name"
                          value={item.name}
                          onChange={(e) => updateItem(i, "name", e.target.value)}
                          className="flex-1"
                          required
                        />
                        <Input
                          type="number"
                          placeholder="Qty"
                          value={item.qty}
                          onChange={(e) => updateItem(i, "qty", parseInt(e.target.value) || 1)}
                          className="w-16"
                          min={1}
                        />
                        <Input
                          type="number"
                          placeholder="Price"
                          value={item.price || ""}
                          onChange={(e) => updateItem(i, "price", parseFloat(e.target.value) || 0)}
                          className="w-24"
                          step="0.01"
                          min={0}
                          required
                        />
                        {newOrder.items.length > 1 && (
                          <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(i)}>
                            <XCircle className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" onClick={addItem}>
                      <Plus className="h-4 w-4 mr-1" /> Add Item
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Label>Notes (optional)</Label>
                    <Input
                      value={newOrder.notes}
                      onChange={(e) => setNewOrder({ ...newOrder, notes: e.target.value })}
                      placeholder="Special instructions..."
                    />
                  </div>
                  <Button type="submit" className="w-full">Create Order</Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Orders Grid */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading orders...</div>
      ) : filteredOrders.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          No orders found. {canManageOrders && "Create a new order to get started."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredOrders.map((order) => {
            const config = STATUS_CONFIG[order.status] || STATUS_CONFIG.new;
            const StatusIcon = config.icon;
            const nextStatuses = STATUS_FLOW[order.status] || [];

            return (
              <Card key={order.id} className="relative overflow-hidden">
                <div className={`absolute top-0 left-0 right-0 h-1 ${config.color}`} />
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">#{order.orderNumber}</CardTitle>
                    <Badge variant={config.variant}>
                      <StatusIcon className="h-3 w-3 mr-1" />
                      {config.label}
                    </Badge>
                  </div>
                  {order.customerName && (
                    <p className="text-sm text-muted-foreground">{order.customerName}</p>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1">
                    {(order.items as any[]).map((item, i) => (
                      <div key={i} className="flex justify-between text-sm">
                        <span>{item.qty}x {item.name}</span>
                        <span className="text-muted-foreground">${(item.qty * item.price).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="border-t pt-2 flex justify-between font-medium">
                    <span>Total</span>
                    <span>${Number(order.total).toFixed(2)}</span>
                  </div>
                  {order.notes && (
                    <p className="text-xs text-muted-foreground bg-gray-50 p-2 rounded">
                      {order.notes}
                    </p>
                  )}
                  {order.assignee && (
                    <p className="text-xs text-muted-foreground">
                      Assigned to: {order.assignee.name}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {new Date(order.createdAt).toLocaleString()}
                  </p>

                  {/* Print bill button — available once order is completed or paid */}
                  {["completed", "paid", "ready"].includes(order.status) && (
                    <div className="pt-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => setPrintOrder(order)}
                      >
                        <Printer className="h-3 w-3 mr-1" /> Print Bill
                      </Button>
                    </div>
                  )}

                  {/* Status action buttons */}
                  {canUpdateStatus && nextStatuses.length > 0 && (
                    <div className="flex gap-2 pt-2">
                      {nextStatuses.map((nextStatus) => (
                        <Button
                          key={nextStatus}
                          size="sm"
                          variant={nextStatus === "cancelled" ? "destructive" : nextStatus === "paid" ? "default" : "default"}
                          className={`flex-1 ${nextStatus === "paid" ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}
                          onClick={() => updateOrderStatus(order.id, nextStatus)}
                        >
                          {nextStatus === "cancelled" ? (
                            <><XCircle className="h-3 w-3 mr-1" /> Cancel</>
                          ) : nextStatus === "paid" ? (
                            <><DollarSign className="h-3 w-3 mr-1" /> Confirm Paid</>
                          ) : (
                            <><ArrowRight className="h-3 w-3 mr-1" /> {STATUS_CONFIG[nextStatus]?.label}</>
                          )}
                        </Button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Print Bill Dialog */}
      {printOrder && (
        <PrintBillDialog
          order={printOrder}
          restaurantName={tenantName}
          open={!!printOrder}
          onOpenChange={(open) => { if (!open) setPrintOrder(null); }}
        />
      )}
    </div>
  );
}
