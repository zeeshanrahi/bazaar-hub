"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface DashboardOrder {
  id: string;
  customerName: string;
  customerEmail: string;
  totalAmount: number;
  status: string;
  paymentMethod: string;
  createdAtMillis: number;
}

interface DashboardProduct {
  id: string;
  title: string;
  price: number;
  stock: number;
  category: string;
}

export default function AdminDashboardPage() {
  const [orders, setOrders] = useState<DashboardOrder[]>([]);
  const [products, setProducts] = useState<DashboardProduct[]>([]);
  const [usersCount, setUsersCount] = useState<number>(0);
  const [todayMillis, setTodayMillis] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    setTodayMillis(startOfToday.getTime());
  }, []);

  useEffect(() => {
    const loadDashboardData = async () => {
      setLoading(true);
      setErrorMsg("");

      try {
        const [ordersSnap, productsSnap, usersSnap] = await Promise.all([
          getDocs(collection(db, "orders")),
          getDocs(collection(db, "products")),
          getDocs(collection(db, "users")).catch(() => null),
        ]);

        const parsedOrders: DashboardOrder[] = ordersSnap.docs.map((docSnap) => {
          const d = docSnap.data();
          let createdAtMillis = 0;
          if (d.createdAt && typeof d.createdAt.toMillis === "function") {
            createdAtMillis = d.createdAt.toMillis();
          } else if (typeof d.createdAt === "number") {
            createdAtMillis = d.createdAt;
          }

          return {
            id: docSnap.id,
            customerName: String(d.customerName || "Customer"),
            customerEmail: String(d.customerEmail || ""),
            totalAmount: Number(d.totalAmount) || 0,
            status: String(d.status || "Confirmed"),
            paymentMethod: String(d.paymentMethod || "COD"),
            createdAtMillis,
          };
        });

        parsedOrders.sort((a, b) => b.createdAtMillis - a.createdAtMillis);

        const parsedProducts: DashboardProduct[] = productsSnap.docs.map(
          (docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              title: String(d.title || "Untitled Product"),
              price: Number(d.price) || 0,
              stock: d.stock !== undefined ? Number(d.stock) : 10,
              category: String(d.category || "General"),
            };
          }
        );

        setOrders(parsedOrders);
        setProducts(parsedProducts);
        setUsersCount(usersSnap ? usersSnap.size : 0);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Could not load dashboard overview data.";
        setErrorMsg(msg);
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  const stats = useMemo(() => {
    const nonCancelledOrders = orders.filter(
      (o) => o.status.toLowerCase() !== "cancelled"
    );
    const totalRevenue = nonCancelledOrders.reduce(
      (sum, o) => sum + o.totalAmount,
      0
    );

    const todaysRevenue =
      todayMillis > 0
        ? nonCancelledOrders
            .filter((o) => o.createdAtMillis >= todayMillis)
            .reduce((sum, o) => sum + o.totalAmount, 0)
        : 0;

    const pendingOrders = orders.filter((o) => {
      const s = o.status.toLowerCase();
      return s !== "delivered" && s !== "cancelled";
    }).length;

    const completedOrders = orders.filter(
      (o) => o.status.toLowerCase() === "delivered"
    ).length;

    const cancelledOrders = orders.filter(
      (o) => o.status.toLowerCase() === "cancelled"
    ).length;

    const outOfStockProducts = products.filter((p) => p.stock <= 0).length;

    return {
      totalRevenue,
      todaysRevenue,
      totalOrders: orders.length,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      totalProducts: products.length,
      outOfStockProducts,
      usersCount,
    };
  }, [orders, products, usersCount, todayMillis]);

  const formatDate = (millis: number) => {
    if (!millis) return "Recent";
    try {
      return new Date(millis).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Recent";
    }
  };

  const kpiCards = [
    {
      label: "Total Revenue",
      value: `₹${stats.totalRevenue.toLocaleString("en-IN")}`,
      sub: "Excludes cancelled orders",
    },
    {
      label: "Today's Revenue",
      value: `₹${stats.todaysRevenue.toLocaleString("en-IN")}`,
      sub: "Placed today",
    },
    {
      label: "Total Orders",
      value: String(stats.totalOrders),
      sub: `${stats.completedOrders} delivered • ${stats.cancelledOrders} cancelled`,
    },
    {
      label: "Pending Orders",
      value: String(stats.pendingOrders),
      sub: "In progress / unfulfilled",
    },
    {
      label: "Active Products",
      value: String(stats.totalProducts),
      sub: `${stats.outOfStockProducts} out of stock`,
    },
    {
      label: "Registered Users",
      value: String(stats.usersCount),
      sub: "From users collection",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Live metrics from your Firestore products, orders, and users collections.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/products"
            className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
          >
            + Manage Products
          </Link>
          <Link
            href="/admin/orders"
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            Manage Orders
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {card.label}
              </p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight">
                {card.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {card.sub}
              </p>
            </div>
          ))}
        </section>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Recent Orders</h2>
          <Link
            href="/admin/orders"
            className="text-xs font-semibold text-amber-600 hover:underline dark:text-amber-400"
          >
            View All →
          </Link>
        </div>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading recent orders...</p>
        ) : orders.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No orders found in Firestore yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Order ID</th>
                  <th className="py-2.5 pr-4 font-semibold">Customer</th>
                  <th className="py-2.5 pr-4 font-semibold">Payment</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 pr-4 font-semibold">Date</th>
                  <th className="py-2.5 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {orders.slice(0, 6).map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 pr-4 font-bold">#{ord.id.slice(0, 8)}</td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold">{ord.customerName}</p>
                      {ord.customerEmail && (
                        <p className="text-[11px] text-slate-500">
                          {ord.customerEmail}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4">{ord.paymentMethod}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-500">
                      {formatDate(ord.createdAtMillis)}
                    </td>
                    <td className="py-3 text-right font-extrabold">
                      ₹{ord.totalAmount.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}