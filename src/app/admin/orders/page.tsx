"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

const ORDER_STATUSES = [
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
] as const;

interface OrderItemSummary {
  title: string;
  quantity: number;
  price: number;
}

interface AdminOrderRow {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: string;
  status: string;
  totalAmount: number;
  createdAtMillis: number;
  items: OrderItemSummary[];
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [updatingId, setUpdatingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadOrders = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const snap = await getDocs(collection(db, "orders"));
      const parsed: AdminOrderRow[] = snap.docs.map((d) => {
        const data = d.data();

        let createdAtMillis = 0;
        if (data.createdAt && typeof data.createdAt.toMillis === "function") {
          createdAtMillis = data.createdAt.toMillis();
        } else if (typeof data.createdAt === "number") {
          createdAtMillis = data.createdAt;
        }

        const rawItems = Array.isArray(data.items) ? data.items : [];
        const items: OrderItemSummary[] = rawItems.map(
          (entry: Record<string, unknown>) => {
            const prod =
              entry && typeof entry.product === "object" && entry.product !== null
                ? (entry.product as Record<string, unknown>)
                : entry;
            return {
              title: String(
                (prod && prod.title) || entry?.title || "Item"
              ),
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

        return {
          id: d.id,
          customerName: String(data.customerName || "Customer"),
          customerEmail: String(data.customerEmail || ""),
          customerPhone: String(data.customerPhone || data.phone || "—"),
          shippingAddress: addressStr || "—",
          paymentMethod: String(data.paymentMethod || "COD"),
          status: String(data.status || "Confirmed"),
          totalAmount: Number(data.totalAmount) || 0,
          createdAtMillis,
          items,
        };
      });

      parsed.sort((a, b) => b.createdAtMillis - a.createdAtMillis);
      setOrders(parsed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load orders."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      const matchesStatus =
        statusFilter === "all"
          ? true
          : ord.status.toLowerCase() === statusFilter.toLowerCase();
      const matchesSearch =
        !q ||
        ord.id.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerEmail.toLowerCase().includes(q) ||
        ord.customerPhone.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [orders, searchQuery, statusFilter]);

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setStatusMsg("");
    setErrorMsg("");
    setUpdatingId(orderId);

    try {
      await updateDoc(doc(db, "orders", orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setStatusMsg(`Order #${orderId.slice(0, 8)} marked as ${nextStatus}.`);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update order status."
      );
    } finally {
      setUpdatingId("");
    }
  };

  const formatDate = (millis: number) => {
    if (!millis) return "Recent";
    try {
      return new Date(millis).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Recent";
    }
  };

  const statusBadgeClass = (status: string) => {
    const s = status.toLowerCase();
    if (s === "delivered") return "bg-emerald-100 text-emerald-800";
    if (s === "cancelled") return "bg-rose-100 text-rose-800";
    if (s === "shipped") return "bg-sky-100 text-sky-800";
    if (s === "processing") return "bg-amber-100 text-amber-900";
    return "bg-indigo-100 text-indigo-800";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Order Management
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Inspect customer orders, update fulfillment statuses, and view ordered line items.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search order ID, customer name, email, or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />

        <div className="flex flex-wrap gap-1.5">
          {["all", ...ORDER_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition ${
                statusFilter.toLowerCase() === st.toLowerCase()
                  ? "bg-amber-400 text-slate-950"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Orders ({filteredOrders.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading orders...</p>
        ) : filteredOrders.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No orders found matching your filter.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Order</th>
                  <th className="py-2.5 pr-4 font-semibold">Customer</th>
                  <th className="py-2.5 pr-4 font-semibold">Payment</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 pr-4 font-semibold">Amount</th>
                  <th className="py-2.5 text-right font-semibold">Update / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredOrders.map((ord) => {
                  const isExpanded = expandedId === ord.id;
                  return (
                    <React.Fragment key={ord.id}>
                      <tr>
                        <td className="py-3 pr-4">
                          <p className="font-bold">#{ord.id.slice(0, 8)}</p>
                          <p className="text-[11px] text-slate-500">
                            {formatDate(ord.createdAtMillis)}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold">{ord.customerName}</p>
                          <p className="text-[11px] text-slate-500">
                            {ord.customerEmail || ord.customerPhone}
                          </p>
                        </td>
                        <td className="py-3 pr-4">{ord.paymentMethod}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(
                              ord.status
                            )}`}
                          >
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-extrabold">
                          ₹{ord.totalAmount.toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <select
                              aria-label={`Change status for order ${ord.id}`}
                              disabled={updatingId === ord.id}
                              value={ord.status}
                              onChange={(e) =>
                                handleStatusChange(ord.id, e.target.value)
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                              {!ORDER_STATUSES.some(
                                (s) =>
                                  s.toLowerCase() === ord.status.toLowerCase()
                              ) && (
                                <option value={ord.status}>{ord.status}</option>
                              )}
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId(isExpanded ? null : ord.id)
                              }
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              {isExpanded ? "Hide" : "Items"}
                            </button>

                            <Link
                              href={`/orders/${ord.id}`}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100"
                            >
                              Track
                            </Link>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/80 dark:bg-slate-800/40">
                          <td colSpan={6} className="px-4 py-3 text-xs">
                            <p className="font-semibold">
                              Shipping Address:{" "}
                              <span className="font-normal text-slate-600 dark:text-slate-300">
                                {ord.shippingAddress}
                              </span>
                            </p>
                            <div className="mt-2 space-y-1">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Items ({ord.items.length})
                              </p>
                              {ord.items.length === 0 ? (
                                <p className="text-[11px] text-slate-500">
                                  No itemized breakdown recorded on this order.
                                </p>
                              ) : (
                                ord.items.map((item, idx) => (
                                  <div
                                    key={idx}
                                    className="flex items-center justify-between text-xs"
                                  >
                                    <span>
                                      {item.title} × {item.quantity}
                                    </span>
                                    <span className="font-semibold">
                                      ₹
                                      {(
                                        item.price * item.quantity
                                      ).toLocaleString("en-IN")}
                                    </span>
                                  </div>
                                ))
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}