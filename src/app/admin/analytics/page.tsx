"use client";

import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface AnalyticsOrder {
  id: string;
  customerName: string;
  totalAmount: number;
  status: string;
  paymentMethod: string;
}

interface AnalyticsProduct {
  id: string;
  title: string;
  price: number;
  stock: number;
  category: string;
}

export default function AdminAnalyticsPage() {
  const [orders, setOrders] = useState<AnalyticsOrder[]>([]);
  const [products, setProducts] = useState<AnalyticsProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    const loadAnalytics = async () => {
      setLoading(true);
      setErrorMsg("");

      try {
        const [ordersSnap, productsSnap] = await Promise.all([
          getDocs(collection(db, "orders")),
          getDocs(collection(db, "products")),
        ]);

        const parsedOrders: AnalyticsOrder[] = ordersSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            customerName: String(data.customerName || "Customer"),
            totalAmount: Number(data.totalAmount) || 0,
            status: String(data.status || "Confirmed"),
            paymentMethod: String(data.paymentMethod || "COD"),
          };
        });

        const parsedProducts: AnalyticsProduct[] = productsSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || "Untitled Product"),
            price: Number(data.price) || 0,
            stock: data.stock !== undefined ? Number(data.stock) : 10,
            category: String(data.category || "General"),
          };
        });

        setOrders(parsedOrders);
        setProducts(parsedProducts);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not load analytics data."
        );
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, []);

  const reportMetrics = useMemo(() => {
    const validOrders = orders.filter(
      (o) => o.status.toLowerCase() !== "cancelled"
    );
    const grossRevenue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
    const avgOrderValue =
      validOrders.length > 0 ? Math.round(grossRevenue / validOrders.length) : 0;

    const statusCounts = new Map<string, number>();
    orders.forEach((o) => {
      const key = o.status || "Confirmed";
      statusCounts.set(key, (statusCounts.get(key) || 0) + 1);
    });

    const paymentBreakdown = new Map<string, { count: number; revenue: number }>();
    validOrders.forEach((o) => {
      const method = o.paymentMethod || "COD";
      const prev = paymentBreakdown.get(method) || { count: 0, revenue: 0 };
      paymentBreakdown.set(method, {
        count: prev.count + 1,
        revenue: prev.revenue + o.totalAmount,
      });
    });

    const categoryStats = new Map<string, { count: number; stock: number }>();
    products.forEach((p) => {
      const cat = p.category || "General";
      const prev = categoryStats.get(cat) || { count: 0, stock: 0 };
      categoryStats.set(cat, {
        count: prev.count + 1,
        stock: prev.stock + Math.max(0, p.stock),
      });
    });

    return {
      grossRevenue,
      avgOrderValue,
      totalOrders: orders.length,
      totalProducts: products.length,
      statusList: Array.from(statusCounts.entries()),
      paymentList: Array.from(paymentBreakdown.entries()),
      categoryList: Array.from(categoryStats.entries()),
    };
  }, [orders, products]);

  const exportOrdersCsv = () => {
    const headers = ["Order ID", "Customer", "Payment Method", "Status", "Amount"];
    const lines = orders.map((o) =>
      [
        `"${o.id}"`,
        `"${o.customerName.replace(/"/g, '""')}"`,
        `"${o.paymentMethod.replace(/"/g, '""')}"`,
        `"${o.status.replace(/"/g, '""')}"`,
        String(o.totalAmount),
      ].join(",")
    );
    const csvContent = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "bazaarhub-orders-report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Analytics & Reports
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Track order status distribution, payment channels, category inventory, and export CSV reports.
          </p>
        </div>

        <button
          type="button"
          onClick={exportOrdersCsv}
          disabled={orders.length === 0}
          className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
        >
          Export Orders CSV
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Top Metrics */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Net Gross Revenue
          </p>
          <p className="mt-2 text-2xl font-extrabold">
            ₹{reportMetrics.grossRevenue.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Average Order Value
          </p>
          <p className="mt-2 text-2xl font-extrabold">
            ₹{reportMetrics.avgOrderValue.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Total Recorded Orders
          </p>
          <p className="mt-2 text-2xl font-extrabold">
            {reportMetrics.totalOrders}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Total Catalog Products
          </p>
          <p className="mt-2 text-2xl font-extrabold">
            {reportMetrics.totalProducts}
          </p>
        </div>
      </section>

      {loading ? (
        <p className="text-xs text-slate-500">Generating analytics reports...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Order Status Breakdown */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold">Orders by Status</h2>
            {reportMetrics.statusList.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">No order data yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {reportMetrics.statusList.map(([st, count]) => {
                  const pct =
                    reportMetrics.totalOrders > 0
                      ? Math.round((count / reportMetrics.totalOrders) * 100)
                      : 0;
                  return (
                    <div key={st} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{st}</span>
                        <span>
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-amber-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Payment Method Breakdown */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold">Revenue by Payment Method</h2>
            {reportMetrics.paymentList.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">No payment data yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2 pr-4 font-semibold">Method</th>
                      <th className="py-2 pr-4 font-semibold">Orders</th>
                      <th className="py-2 text-right font-semibold">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {reportMetrics.paymentList.map(([method, info]) => (
                      <tr key={method}>
                        <td className="py-2.5 pr-4 font-bold">{method}</td>
                        <td className="py-2.5 pr-4">{info.count}</td>
                        <td className="py-2.5 text-right font-extrabold">
                          ₹{info.revenue.toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Category Stock Breakdown */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            <h2 className="text-base font-bold">Inventory by Category</h2>
            {reportMetrics.categoryList.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">No product data yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-semibold">Category</th>
                      <th className="py-2.5 pr-4 font-semibold">Products</th>
                      <th className="py-2.5 text-right font-semibold">Total Stock Units</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {reportMetrics.categoryList.map(([cat, info]) => (
                      <tr key={cat}>
                        <td className="py-2.5 pr-4 font-bold">{cat}</td>
                        <td className="py-2.5 pr-4">{info.count}</td>
                        <td className="py-2.5 text-right font-extrabold">
                          {info.stock}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}