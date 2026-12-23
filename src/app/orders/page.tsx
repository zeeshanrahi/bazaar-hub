"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

interface OrderItem {
  id?: string;
  title: string;
  price: number;
  quantity: number;
  imageUrl?: string;
}

interface OrderRecord {
  id: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  address: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: string;
  promoCode?: string;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  status: string;
  items: OrderItem[];
  createdAtMillis: number;
}

const STEPS = ["Confirmed", "Packed", "Shipped", "Out for Delivery", "Delivered"];

export default function OrdersPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [searchTerm, setSearchTerm] = useState<string>("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady) return;

    if (!currentUser) {
      setOrders([]);
      setLoadingOrders(false);
      return;
    }

    const fetchOrders = async () => {
      setLoadingOrders(true);
      setErrorMsg("");
      try {
        const q = query(
          collection(db, "orders"),
          where("userId", "==", currentUser.uid)
        );
        const snap = await getDocs(q);

        const list: OrderRecord[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          let createdAtMillis = 0;
          if (d.createdAt && typeof d.createdAt.toMillis === "function") {
            createdAtMillis = d.createdAt.toMillis();
          } else if (typeof d.createdAt === "number") {
            createdAtMillis = d.createdAt;
          }

          const rawItems = Array.isArray(d.items) ? d.items : [];
          const items: OrderItem[] = rawItems.map((it: Record<string, unknown>) => ({
            id: String(it.id || ""),
            title: String(it.title || "Product"),
            price: Number(it.price) || 0,
            quantity: Number(it.quantity) || 1,
            imageUrl: String(it.imageUrl || ""),
          }));

          return {
            id: docSnap.id,
            userId: String(d.userId || ""),
            customerName: String(d.customerName || "Customer"),
            customerPhone: String(d.customerPhone || ""),
            customerEmail: String(d.customerEmail || ""),
            address: String(d.address || ""),
            landmark: String(d.landmark || ""),
            city: String(d.city || ""),
            state: String(d.state || ""),
            pincode: String(d.pincode || ""),
            paymentMethod: String(d.paymentMethod || "COD"),
            promoCode: String(d.promoCode || ""),
            subtotal: Number(d.subtotal) || 0,
            deliveryFee: Number(d.deliveryFee) || 0,
            discountAmount: Number(d.discountAmount) || 0,
            totalAmount: Number(d.totalAmount) || 0,
            status: String(d.status || "Confirmed"),
            items,
            createdAtMillis,
          };
        });

        list.sort((a, b) => b.createdAtMillis - a.createdAtMillis);
        setOrders(list);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Could not load your orders.";
        setErrorMsg(msg);
      } finally {
        setLoadingOrders(false);
      }
    };

    fetchOrders();
  }, [authReady, currentUser]);

  const statusOptions = useMemo(() => {
    const unique = new Set<string>(["All"]);
    orders.forEach((o) => {
      if (o.status) unique.add(o.status);
    });
    return Array.from(unique);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus =
        statusFilter === "All" ||
        order.status.toLowerCase() === statusFilter.toLowerCase();

      const matchesSearch =
        !q ||
        order.id.toLowerCase().includes(q) ||
        order.items.some((item) => item.title.toLowerCase().includes(q));

      return matchesStatus && matchesSearch;
    });
  }, [orders, statusFilter, searchTerm]);

  const formatDate = (millis: number) => {
    if (!millis) return "Recent Order";
    try {
      return new Date(millis).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Recent Order";
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-base font-black text-amber-400">
              B
            </span>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Bazaar<span className="text-amber-500">Hub</span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              ← Store
            </Link>
            <Link
              href="/checkout"
              className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Checkout
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              My Orders & Tracking
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track your placed orders live, view items, and check delivery status.
            </p>
          </div>
          {currentUser && (
            <p className="text-xs font-semibold text-slate-600">
              {currentUser.email}
            </p>
          )}
        </div>

        {!authReady ? (
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Checking your account...
          </div>
        ) : !currentUser ? (
          <div className="mt-8 rounded-3xl border border-amber-200 bg-white p-10 text-center shadow-xs">
            <p className="text-base font-bold text-slate-900">
              Please login to view your orders
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Sign in with your customer email and password to see your order history.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-400 hover:text-slate-950"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {statusOptions.map((st) => {
                  const active = statusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                placeholder="Search order ID or item..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-slate-900 sm:w-64"
              />
            </div>

            {errorMsg && (
              <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                {errorMsg}
              </div>
            )}

            {loadingOrders ? (
              <div className="mt-6 space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-40 animate-pulse rounded-3xl border border-slate-200 bg-white p-6"
                  />
                ))}
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <p className="text-base font-bold text-slate-900">No orders found</p>
                <p className="mt-1 text-sm text-slate-500">
                  {orders.length === 0
                    ? "You haven't placed any orders yet."
                    : "Try clearing your search or status filter."}
                </p>
                <Link
                  href="/"
                  className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-400 hover:text-slate-950"
                >
                  Shop Now
                </Link>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                {filteredOrders.map((order) => {
                  const stepIdx = STEPS.findIndex(
                    (s) => s.toLowerCase() === order.status.toLowerCase()
                  );
                  const activeIdx = stepIdx >= 0 ? stepIdx : 0;
                  const progressPercent = ((activeIdx + 1) / STEPS.length) * 100;

                  return (
                    <article
                      key={order.id}
                      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Order #{order.id.slice(0, 10)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Placed on {formatDate(order.createdAtMillis)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                            {order.paymentMethod}
                          </span>
                          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                            {order.status}
                          </span>
                          <Link
                            href={`/orders/${order.id}`}
                            className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-400 hover:text-slate-950"
                          >
                            Track Order →
                          </Link>
                        </div>
                      </div>

                      {/* Mini Progress Bar */}
                      <div className="mt-4">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all duration-500"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex justify-between text-[10px] font-semibold text-slate-400">
                          {STEPS.map((st, idx) => (
                            <span
                              key={st}
                              className={idx <= activeIdx ? "text-slate-800" : ""}
                            >
                              {st}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 space-y-3">
                        {order.items.map((item, idx) => (
                          <div
                            key={`${order.id}-${item.id || idx}`}
                            className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3"
                          >
                            <div className="flex items-center gap-3">
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  className="h-12 w-12 rounded-xl object-cover"
                                />
                              ) : (
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-200 text-[10px] font-bold text-slate-500">
                                  IMG
                                </div>
                              )}
                              <div>
                                <p className="text-sm font-bold text-slate-900">
                                  {item.title}
                                </p>
                                <p className="text-xs text-slate-500">
                                  Qty: {item.quantity} × ₹{item.price.toLocaleString("en-IN")}
                                </p>
                              </div>
                            </div>
                            <p className="text-sm font-bold text-slate-900">
                              ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4 text-xs">
                        <div className="max-w-md text-slate-600">
                          <p className="font-bold text-slate-900">
                            Deliver to: {order.customerName} ({order.customerPhone})
                          </p>
                          <p className="mt-0.5">
                            {order.address}
                            {order.landmark ? `, Near ${order.landmark}` : ""}, {order.city},{" "}
                            {order.state} - {order.pincode}
                          </p>
                        </div>

                        <div className="text-right">
                          {order.discountAmount > 0 && (
                            <p className="font-semibold text-emerald-700">
                              Discount{order.promoCode ? ` (${order.promoCode})` : ""}: -₹
                              {order.discountAmount.toLocaleString("en-IN")}
                            </p>
                          )}
                          <p className="text-slate-500">
                            Delivery: {order.deliveryFee === 0 ? "FREE" : `₹${order.deliveryFee}`}
                          </p>
                          <p className="mt-1 text-base font-extrabold text-slate-900">
                            Total: ₹{order.totalAmount.toLocaleString("en-IN")}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}