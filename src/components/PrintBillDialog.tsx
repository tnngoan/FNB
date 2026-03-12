"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription
} from "@/components/ui/dialog";
import { Printer } from "lucide-react";

type OrderItem = { name: string; qty: number; price: number; notes?: string };

type BillOrder = {
  id: string;
  orderNumber: number;
  customerName: string | null;
  items: OrderItem[];
  subtotal: string;
  tax: string;
  total: string;
  notes: string | null;
  createdAt: string;
};

type PrintBillDialogProps = {
  order: BillOrder;
  restaurantName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function PrintBillDialog({ order, restaurantName, open, onOpenChange }: PrintBillDialogProps) {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;

    const printWindow = window.open("", "_blank", "width=400,height=600");
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Bill #${order.orderNumber}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Courier New', monospace; width: 300px; margin: 0 auto; padding: 20px 10px; font-size: 13px; color: #000; }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .divider { border-top: 1px dashed #000; margin: 10px 0; }
          .row { display: flex; justify-content: space-between; padding: 2px 0; }
          .header { font-size: 18px; font-weight: bold; margin-bottom: 4px; }
          .sub { font-size: 11px; color: #555; }
          .items { margin: 8px 0; }
          .item-notes { font-size: 11px; color: #666; padding-left: 12px; }
          .total-row { font-size: 15px; font-weight: bold; }
          .footer { margin-top: 16px; font-size: 11px; text-align: center; color: #555; }
          @media print { body { width: 100%; } }
        </style>
      </head>
      <body>
        ${content.innerHTML}
        <script>window.onload = function() { window.print(); window.close(); }<\/script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const date = new Date(order.createdAt);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" /> Print Bill
          </DialogTitle>
          <DialogDescription>Preview and print the bill for order #{order.orderNumber}.</DialogDescription>
        </DialogHeader>

        {/* Bill preview */}
        <div className="border rounded-lg p-4 bg-white" ref={printRef}>
          <div className="center">
            <div className="header">{restaurantName}</div>
            <div className="sub">Order #{order.orderNumber}</div>
            <div className="sub">{date.toLocaleDateString()} {date.toLocaleTimeString()}</div>
            {order.customerName && <div className="sub">Customer: {order.customerName}</div>}
          </div>

          <div className="divider" />

          <div className="items">
            {order.items.map((item, i) => (
              <div key={i}>
                <div className="row">
                  <span>{item.qty}x {item.name}</span>
                  <span>${(item.qty * item.price).toFixed(2)}</span>
                </div>
                {item.notes && <div className="item-notes">{item.notes}</div>}
              </div>
            ))}
          </div>

          <div className="divider" />

          <div className="row">
            <span>Subtotal</span>
            <span>${Number(order.subtotal).toFixed(2)}</span>
          </div>
          <div className="row">
            <span>Tax (10%)</span>
            <span>${Number(order.tax).toFixed(2)}</span>
          </div>
          <div className="divider" />
          <div className="row total-row">
            <span>TOTAL</span>
            <span>${Number(order.total).toFixed(2)}</span>
          </div>

          {order.notes && (
            <>
              <div className="divider" />
              <div className="sub">Note: {order.notes}</div>
            </>
          )}

          <div className="footer">
            <p>Thank you for dining with us!</p>
          </div>
        </div>

        <Button className="w-full" onClick={handlePrint}>
          <Printer className="h-4 w-4 mr-2" /> Print Bill
        </Button>
      </DialogContent>
    </Dialog>
  );
}
