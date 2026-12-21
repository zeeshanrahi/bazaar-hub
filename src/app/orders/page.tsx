"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  Package,
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  Truck,
  Box,
  Home,
  Bell,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { useStoreExtras } from "@/context/StoreExtrasContext";
import { auth, db } from "@/lib/firebase";

interface OrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  sellerName?: string;
}

interface OrderDoc {
  id: string;
  userId?: string;
  totalAmount?: number;
  subtotal?: number;
  deliveryFee?: number;
  paymentMethod?: string;
  paymentId?: string;
  couponCode?: string | null;
  discountAmount?: number;
  status?: string;
  items?: OrderItem[];
  customer?: {
    fullName?: string;
    phone?: string;
    addressLine?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  createdAt?: {
    seconds?: number;
  };
}

const TRACKING_STEPS = ["Confirmed", "Packed", "Shipped", "Delivered"] as const;

function getStepIndex(status?: string): number {
  const normalized = (status || "").toLowerCase();
  if (normalized.includes("cancel")) return -1;
  if (normalized.includes("deliver")) return 3;
  if (normalized.includes("ship")) return 2;
  if (normalized.includes("pack")) return 1;
  return 0;
}

export default function OrdersPage() {
  const { notifications, addNotification, markAllNotificationsRead } =
    useStoreExtras();

  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [orders, setOrders] = useState<OrderDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadOrders = useCallback(async (uid: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const q = query(collection(db, "orders"), where("userId", "==", uid));
      const snap = await getDocs(q);
      const list: OrderDoc[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<OrderDoc, "id">),
      }));
      list.sort(
        (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
      );
      setOrders(list);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Orders load karne mein error aaya.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthChecked(true);

      if (!user) {
        setOrders([]);
        setLoading(false);
        return;
      }

      await loadOrders(user.uid);
    });

    return () => unsub();
  }, [loadOrders]);

  const handleCancelOrder = async (orderId: string) => {
    if (!currentUser) return;
    setUpdatingId(orderId);
    try {
      await updateDoc(doc(db, "orders", orderId), {
        status: "Cancelled",
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: "Cancelled" } : o))
      );
      addNotification("Order Cancelled", `Order #${orderId} cancel kar diya gaya.`);
    } catch {
      // Ignore error if update fails
    } finally {
      setUpdatingId(null);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />

      <main className="mx-auto max-w-[1250px] px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Products
          </Link>

          {currentUser && (
            <button
              type="button"
              onClick={() => loadOrders(currentUser.uid)}
              className="inline-flex items-center gap-1.5 rounded border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Orders
            </button>
          )}
        </div>

        {/* Notifications Box */}
        {notifications.length > 0 && (
          <section className="mb-6 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-2.5 flex items-center justify-between border-b border-gray-100 pb-2">
              <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
                <Bell className="h-4 w-4 text-[#007185]" />
                Recent Alerts ({unreadCount} unread)
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="text-xs font-semibold text-[#007185] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className={`flex items-center justify-between rounded px-2.5 py-1.5 text-xs ${
                    n.read ? "bg-gray-50 text-gray-600" : "bg-[#f0f8fa] text-gray-900"
                  }`}
                >
                  <span>
                    <strong>{n.title}:</strong> {n.message}
                  </span>
                  <span className="ml-3 shrink-0 text-[11px] text-gray-400">
                    {n.createdAt}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <h1 className="mb-4 text-2xl font-bold text-gray-900">
          Your Orders & Tracking
        </h1>

        {authChecked && !currentUser ? (
          <div className="rounded-md border border-gray-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm text-gray-700">
              Apne orders dekhne ke liye pehle Sign In karein.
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
            Loading your orders...
          </div>
        ) : errorMsg ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-md border border-gray-200 bg-white p-8 text-center shadow-sm">
            <Package className="mx-auto h-10 w-10 text-gray-400" />
            <h2 className="mt-2 text-base font-bold text-gray-900">
              Abhi koi order place nahi hua hai
            </h2>
            <p className="mt-1 text-xs text-gray-600">
              Products cart mein add karke checkout karein.
            </p>
            <Link
              href="/products"
              className="mt-4 inline-block rounded-md bg-[#ffd814] px-5 py-2 text-xs font-bold text-gray-900 hover:bg-[#f7ca00]"
            >
              Shop Now
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const stepIdx = getStepIndex(order.status);
              const isCancelled =
                (order.status || "").toLowerCase() === "cancelled";

              return (
                <div
                  key={order.id}
                  className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-5 py-3 text-xs text-gray-600">
                    <div>
                      <span className="font-semibold text-gray-800">
                        Order ID:
                      </span>{" "}
                      {order.id}
                      {order.paymentId && (
                        <span className="ml-3 text-gray-500">
                          • Ref: {order.paymentId}
                        </span>
                      )}
                      {order.couponCode && (
                        <span className="ml-3 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900">
                          Coupon: {order.couponCode}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span>
                        <strong className="text-gray-800">Total:</strong> ₹
                        {(
                          order.totalAmount ??
                          order.subtotal ??
                          0
                        ).toLocaleString("en-IN")}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-bold ${
                          isCancelled
                            ? "bg-red-100 text-red-800"
                            : "bg-green-100 text-green-800"
                        }`}
                      >
                        {order.status || "Placed"}
                      </span>
                    </div>
                  </div>

                  <div className="p-5">
                    {isCancelled ? (
                      <p className="mb-4 rounded bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                        Yeh order cancel kar diya gaya hai.
                      </p>
                    ) : (
                      <div className="mb-5 grid grid-cols-2 gap-2 rounded-md border border-gray-100 bg-gray-50 p-3 sm:grid-cols-4">
                        {TRACKING_STEPS.map((labelStep, idx) => {
                          const completed = idx <= stepIdx;
                          const Icon =
                            idx === 0
                              ? CheckCircle2
                              : idx === 1
                              ? Box
                              : idx === 2
                              ? Truck
                              : Home;
                          return (
                            <div
                              key={labelStep}
                              className={`flex items-center gap-2 rounded px-2.5 py-1.5 text-xs font-semibold ${
                                completed
                                  ? "bg-green-100/80 text-green-900"
                                  : "text-gray-400"
                              }`}
                            >
                              <Icon className="h-4 w-4 shrink-0" />
                              <span>{labelStep}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="space-y-2">
                      {(order.items || []).map((item, idx) => (
                        <div
                          key={`${order.id}-${item.productId}-${idx}`}
                          className="flex items-center justify-between text-sm"
                        >
                          <Link
                            href={`/product/${item.productId}`}
                            className="font-medium text-[#007185] hover:underline"
                          >
                            {item.title} × {item.quantity}
                          </Link>
                          <span className="font-semibold text-gray-900">
                            ₹
                            {(item.price * item.quantity).toLocaleString(
                              "en-IN"
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-xs text-gray-500">
                      <div>
                        {order.customer?.city && (
                          <span>
                            Deliver to: {order.customer.fullName},{" "}
                            {order.customer.addressLine}, {order.customer.city}{" "}
                            {order.customer.pincode} • Payment:{" "}
                            {order.paymentMethod || "COD"}
                          </span>
                        )}
                      </div>

                      {!isCancelled && stepIdx < 2 && (
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => handleCancelOrder(order.id)}
                          className="rounded border border-red-300 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          {updatingId === order.id
                            ? "Cancelling..."
                            : "Cancel Order"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}