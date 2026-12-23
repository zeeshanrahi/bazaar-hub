"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

interface OrderItemDetail {
  title: string;
  quantity: number;
  price: number;
}

interface OrderRecord {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  deliveryStatus: string;
  deliveryPartner: string;
  trackingId: string;
  estimatedDelivery: string;
  totalAmount: number;
  items: OrderItemDetail[];
}

function TrackOrderDetailContent() {
  const params = useParams();
  const orderId = typeof params?.id === "string" ? params.id : "";

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      setErrorMsg("Invalid order ID.");
      return;
    }

    const fetchOrder = async () => {
      setLoading(true);
      setErrorMsg("");

      try {
        const snap = await getDoc(doc(db, "orders", orderId));
        if (!snap.exists()) {
          setOrder(null);
          setErrorMsg("Order not found.");
          return;
        }

        const data = snap.data();
        const rawItems = Array.isArray(data.items) ? data.items : [];
        const parsedItems: OrderItemDetail[] = rawItems.map(
          (entry: Record<string, unknown>) => {
            const prod =
              entry && typeof entry.product === "object" && entry.product !== null
                ? (entry.product as Record<string, unknown>)
                : entry;
            return {
              title: String((prod && prod.title) || entry?.title || "Item"),
              quantity: Number(entry?.quantity || 1),
              price: Number((prod && prod.price) || entry?.price || 0),
            };
          }
        );

        const addrObj =
          data.shippingAddress &&
          typeof data.shippingAddress === "object" &&
          data.shippingAddress !== null
            ? (data.shippingAddress as Record<string, unknown>)
            : null;

        const addressStr = addrObj
          ? [
              addrObj.line1 || addrObj.address || "",
              addrObj.city || "",
              addrObj.state || "",
              addrObj.pincode || "",
            ]
              .filter(Boolean)
              .join(", ")
          : String(data.shippingAddress || data.address || "—");

        const orderStatus = String(data.status || "Confirmed");

        setOrder({
          id: snap.id,
          customerName: String(data.customerName || "Customer"),
          customerEmail: String(data.customerEmail || ""),
          customerPhone: String(data.customerPhone || data.phone || "—"),
          shippingAddress: addressStr || "—",
          paymentMethod: String(data.paymentMethod || "COD"),
          paymentStatus: String(
            data.paymentStatus ||
              (orderStatus.toLowerCase() === "delivered" ? "Paid" : "Pending")
          ),
          status: orderStatus,
          deliveryStatus: String(
            data.deliveryStatus ||
              (orderStatus.toLowerCase() === "delivered"
                ? "Delivered"
                : orderStatus.toLowerCase() === "shipped"
                ? "In Transit"
                : "Pending Pickup")
          ),
          deliveryPartner: String(data.deliveryPartner || "—"),
          trackingId: String(data.trackingId || "—"),
          estimatedDelivery: String(data.estimatedDelivery || "—"),
          totalAmount: Number(data.totalAmount) || 0,
          items: parsedItems,
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not load order details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [orderId]);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
              BazaarHub Order Tracking
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight">
              Order #{orderId ? orderId.slice(0, 8) : "—"}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/orders"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-100"
            >
              All Orders
            </Link>
            <Link
              href="/"
              className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              Continue Shopping
            </Link>
          </div>
        </div>

        {loading || !authReady ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Loading order details...
          </div>
        ) : errorMsg || !order ? (
          <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-800">
            {errorMsg || "Order not found."}
          </div>
        ) : (
          <>
            <section className="grid gap-4 rounded-3xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Order Status
                </p>
                <p className="mt-1 text-base font-extrabold">{order.status}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Delivery Stage
                </p>
                <p className="mt-1 text-base font-extrabold">
                  {order.deliveryStatus}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Payment
                </p>
                <p className="mt-1 text-sm font-bold">
                  {order.paymentMethod} • {order.paymentStatus}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Total Amount
                </p>
                <p className="mt-1 text-base font-extrabold">
                  ₹{order.totalAmount.toLocaleString("en-IN")}
                </p>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold">Shipment & Customer</h2>
              <div className="mt-3 space-y-1.5 text-xs text-slate-700">
                <p>
                  <span className="font-semibold">Customer:</span>{" "}
                  {order.customerName}
                  {order.customerEmail ? ` (${order.customerEmail})` : ""}
                </p>
                <p>
                  <span className="font-semibold">Phone:</span>{" "}
                  {order.customerPhone}
                </p>
                <p>
                  <span className="font-semibold">Shipping Address:</span>{" "}
                  {order.shippingAddress}
                </p>
                <p>
                  <span className="font-semibold">Courier Partner:</span>{" "}
                  {order.deliveryPartner}
                </p>
                <p>
                  <span className="font-semibold">Tracking ID:</span>{" "}
                  {order.trackingId}
                </p>
                <p>
                  <span className="font-semibold">Estimated Delivery:</span>{" "}
                  {order.estimatedDelivery}
                </p>
                {currentUser?.email && (
                  <p className="pt-1 text-[11px] text-slate-500">
                    Viewing as: {currentUser.email}
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold">
                Ordered Items ({order.items.length})
              </h2>
              {order.items.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  No line items listed on this order.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {order.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <p className="font-semibold">{item.title}</p>
                        <p className="text-[11px] text-slate-500">
                          Qty: {item.quantity} × ₹
                          {item.price.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <p className="font-bold">
                        ₹
                        {(item.price * item.quantity).toLocaleString("en-IN")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default function TrackOrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 px-4 py-10 text-center text-sm text-slate-600">
          Loading order details...
        </div>
      }
    >
      <TrackOrderDetailContent />
    </Suspense>
  );
}