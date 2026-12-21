"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from "firebase/firestore";
import {
  Shield,
  ArrowLeft,
  RefreshCw,
  Trash2,
  Package,
  ShoppingBag,
  IndianRupee,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { auth, db } from "@/lib/firebase";

interface AdminProduct {
  id: string;
  title?: string;
  category?: string;
  price?: number;
  stock?: number;
  sellerName?: string;
}

interface AdminOrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
}

interface AdminOrder {
  id: string;
  userEmail?: string;
  totalAmount?: number;
  subtotal?: number;
  paymentMethod?: string;
  status?: string;
  customer?: {
    fullName?: string;
    city?: string;
    pincode?: string;
  };
  items?: AdminOrderItem[];
  createdAt?: {
    seconds?: number;
  };
}

const ADMIN_STATUS_OPTIONS = [
  "Confirmed",
  "Packed",
  "Shipped",
  "Delivered",
  "Cancelled",
] as const;

export default function AdminDashboardPage() {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [pSnap, oSnap] = await Promise.all([
        getDocs(collection(db, "products")),
        getDocs(collection(db, "orders")),
      ]);

      const pList: AdminProduct[] = pSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminProduct, "id">),
      }));

      const oList: AdminOrder[] = oSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminOrder, "id">),
      }));

      oList.sort(
        (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
      );

      setProducts(pList);
      setOrders(oList);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Admin data load karne mein error aaya.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthChecked(true);
      if (user) {
        loadAdminData();
      } else {
        setProducts([]);
        setOrders([]);
        setLoading(false);
      }
    });
    return () => unsub();
  }, [loadAdminData]);

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setBusyId(orderId);
    try {
      await updateDoc(doc(db, "orders", orderId), { status: nextStatus });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
    } catch {
      // Ignore update errors
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setBusyId(productId);
    try {
      await deleteDoc(doc(db, "products", productId));
      setProducts((prev) => prev.filter((p) => p.id !== productId));
    } catch {
      // Ignore delete errors
    } finally {
      setBusyId(null);
    }
  };

  const totalRevenue = orders
    .filter((o) => (o.status || "").toLowerCase() !== "cancelled")
    .reduce((sum, o) => sum + Number(o.totalAmount ?? o.subtotal ?? 0), 0);

  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />

      <main className="mx-auto max-w-[1400px] px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Storefront
          </Link>

          {currentUser && (
            <button
              type="button"
              onClick={loadAdminData}
              className="inline-flex items-center gap-1.5 rounded border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Data
            </button>
          )}
        </div>

        <div className="mb-5 flex items-center gap-2">
          <Shield className="h-6 w-6 text-[#232f3e]" />
          <h1 className="text-2xl font-bold text-gray-900">
            BazaarHub Admin Dashboard
          </h1>
        </div>

        {authChecked && !currentUser ? (
          <div className="rounded-md border border-gray-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm text-gray-700">
              Admin dashboard access karne ke liye pehle Sign In karein.
            </p>
            <Link
              href="/login"
              className="mt-4 inline-block rounded-md bg-[#ffd814] px-6 py-2 text-sm font-bold text-gray-900 hover:bg-[#f7ca00]"
            >
              Sign In
            </Link>
          </div>
        ) : loading ? (
          <div className="rounded-md border border-gray-200 bg-white p-8 text-center text-sm text-gray-600 shadow-sm">
            Loading admin metrics...
          </div>
        ) : errorMsg ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        ) : (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-md border border-gray-200 bg-white p-5 shadow-sm">
                <div>
                  <p className="text-xs font-semibold text-gray-500">
                    Total Revenue (Active)
                  </p>
                  <p className="mt-1 text-2xl font-bold text-gray-900">
                    ₹{totalRevenue.toLocaleString("en-IN")}
                  </p>
                </div>
                <IndianRupee className="h-8 w-8 text-green-700" />
              </div>

              <div className="flex items-center justify-between rounded-md border border-gray-200 bg-white p-5 shadow-sm">
                <div>
                  <p className="text-xs font-semibold text-gray-500">
                    Total Orders
                  </p>
                  <p className="mt-1 text-2xl font-bold text-gray-900">
                    {orders.length}
                  </p>
                </div>
                <ShoppingBag className="h-8 w-8 text-[#007185]" />
              </div>

              <div className="flex items-center justify-between rounded-md border border-gray-200 bg-white p-5 shadow-sm">
                <div>
                  <p className="text-xs font-semibold text-gray-500">
                    Firestore Products
                  </p>
                  <p className="mt-1 text-2xl font-bold text-gray-900">
                    {products.length}
                  </p>
                </div>
                <Package className="h-8 w-8 text-[#232f3e]" />
              </div>
            </div>

            {/* All Orders Table/List */}
            <section className="rounded-md border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 border-b border-gray-200 pb-3 text-lg font-bold text-gray-900">
                All Orders ({orders.length})
              </h2>

              {orders.length === 0 ? (
                <p className="text-xs text-gray-500">
                  Abhi koi order record nahi hai.
                </p>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gray-200 p-4 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-900">
                          Order #{order.id} • ₹
                          {Number(
                            order.totalAmount ?? order.subtotal ?? 0
                          ).toLocaleString("en-IN")}{" "}
                          • {order.paymentMethod || "COD"}
                        </p>
                        <p className="mt-1 text-gray-600">
                          {(order.items || [])
                            .map((i) => `${i.title} × ${i.quantity}`)
                            .join(", ")}
                        </p>
                        <p className="mt-0.5 text-gray-500">
                          Customer: {order.customer?.fullName || order.userEmail || "User"}{" "}
                          {order.customer?.city ? `(${order.customer.city})` : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="font-semibold text-gray-700">
                          Status:
                        </label>
                        <select
                          disabled={busyId === order.id}
                          value={order.status || "Confirmed"}
                          onChange={(e) =>
                            handleStatusChange(order.id, e.target.value)
                          }
                          className="rounded border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900"
                        >
                          {ADMIN_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* All Products Management */}
            <section className="rounded-md border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 border-b border-gray-200 pb-3 text-lg font-bold text-gray-900">
                Firestore Products ({products.length})
              </h2>

              {products.length === 0 ? (
                <p className="text-xs text-gray-500">
                  Firestore `products` collection mein abhi koi item nahi hai.
                </p>
              ) : (
                <div className="divide-y divide-gray-200">
                  {products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-900">
                          {prod.title || "Untitled"}
                        </p>
                        <p className="mt-0.5 text-gray-600">
                          {prod.category || "General"} • Seller:{" "}
                          {prod.sellerName || "BazaarHub Seller"} • Stock:{" "}
                          {prod.stock ?? 0} • ₹
                          {Number(prod.price || 0).toLocaleString("en-IN")}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={busyId === prod.id}
                        onClick={() => handleDeleteProduct(prod.id)}
                        className="inline-flex items-center gap-1 rounded border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {busyId === prod.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}