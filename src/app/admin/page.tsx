"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const PRIMARY_ADMIN_EMAIL = "zeeshanrahi146@gmail.com";
const PRIMARY_ADMIN_PASSWORD = "@zeeshanrahi76";

const ORDER_STATUSES = [
  "Confirmed",
  "Packed",
  "Shipped",
  "Delivered",
  "Cancelled",
] as const;

type OrderStatus = (typeof ORDER_STATUSES)[number];

interface OrderItem {
  title?: string;
  name?: string;
  quantity?: number;
  qty?: number;
  price?: number;
}

interface OrderRecord {
  id: string;
  userId?: string;
  customerName?: string;
  customerEmail?: string;
  city?: string;
  totalAmount?: number;
  paymentMethod?: string;
  status?: string;
  items?: OrderItem[];
}

interface ProductRecord {
  id: string;
  title?: string;
  category?: string;
  sellerName?: string;
  stock?: number;
  price?: number;
}

interface AdminRecord {
  email: string;
  role: string;
  protected?: boolean;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export default function AdminPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean>(false);
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(false);

  // Admin login form state
  const [loginEmail, setLoginEmail] = useState<string>(PRIMARY_ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState<string>(PRIMARY_ADMIN_PASSWORD);
  const [loginBusy, setLoginBusy] = useState<boolean>(false);
  const [loginMessage, setLoginMessage] = useState<string>("");

  // Dashboard data state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<string>("");
  const [errorBanner, setErrorBanner] = useState<string>("");

  // Add new admin form state
  const [newAdminEmail, setNewAdminEmail] = useState<string>("");
  const [newAdminPassword, setNewAdminPassword] = useState<string>("");
  const [createAuthAccount, setCreateAuthAccount] = useState<boolean>(true);
  const [addingAdmin, setAddingAdmin] = useState<boolean>(false);

  const ensurePrimaryAdminDoc = useCallback(async () => {
    const primaryRef = doc(db, "admins", PRIMARY_ADMIN_EMAIL);
    await setDoc(
      primaryRef,
      {
        email: PRIMARY_ADMIN_EMAIL,
        role: "super_admin",
        protected: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }, []);

  const loadDashboardData = useCallback(async () => {
    setDataLoading(true);
    setErrorBanner("");
    try {
      await ensurePrimaryAdminDoc();

      const [ordersSnap, productsSnap, adminsSnap] = await Promise.all([
        getDocs(collection(db, "orders")),
        getDocs(collection(db, "products")),
        getDocs(collection(db, "admins")),
      ]);

      const loadedOrders: OrderRecord[] = ordersSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<OrderRecord, "id">),
      }));

      const loadedProducts: ProductRecord[] = productsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ProductRecord, "id">),
      }));

      const loadedAdminsMap = new Map<string, AdminRecord>();
      loadedAdminsMap.set(PRIMARY_ADMIN_EMAIL, {
        email: PRIMARY_ADMIN_EMAIL,
        role: "super_admin",
        protected: true,
      });

      adminsSnap.docs.forEach((d) => {
        const raw = d.data() as Partial<AdminRecord>;
        const em = normalizeEmail(raw.email || d.id);
        if (em) {
          loadedAdminsMap.set(em, {
            email: em,
            role: em === PRIMARY_ADMIN_EMAIL ? "super_admin" : raw.role || "admin",
            protected: em === PRIMARY_ADMIN_EMAIL ? true : Boolean(raw.protected),
          });
        }
      });

      setOrders(loadedOrders);
      setProducts(loadedProducts);
      setAdmins(Array.from(loadedAdminsMap.values()));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load admin data.";
      setErrorBanner(msg);
    } finally {
      setDataLoading(false);
    }
  }, [ensurePrimaryAdminDoc]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthLoading(false);

      if (!user?.email) {
        setIsAuthorizedAdmin(false);
        return;
      }

      setCheckingAdmin(true);
      setErrorBanner("");
      try {
        const userEmail = normalizeEmail(user.email);

        if (userEmail === PRIMARY_ADMIN_EMAIL) {
          await ensurePrimaryAdminDoc();
          setIsAuthorizedAdmin(true);
          await loadDashboardData();
        } else {
          const adminDocRef = doc(db, "admins", userEmail);
          const adminSnap = await getDoc(adminDocRef);
          const allowed = adminSnap.exists();
          setIsAuthorizedAdmin(allowed);
          if (allowed) {
            await loadDashboardData();
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not verify admin role.";
        setErrorBanner(msg);
        setIsAuthorizedAdmin(false);
      } finally {
        setCheckingAdmin(false);
      }
    });

    return () => unsubscribe();
  }, [ensurePrimaryAdminDoc, loadDashboardData]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginMessage("");
    setErrorBanner("");

    const emailClean = normalizeEmail(loginEmail);
    const passwordClean = loginPassword;

    if (!emailClean || !passwordClean) {
      setLoginMessage("Please enter both admin email and password.");
      setLoginBusy(false);
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, emailClean, passwordClean);
      setLoginMessage("Signed in successfully.");
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: string }).code)
          : "";

      // If primary admin account does not exist yet in Firebase Auth, initialize it with configured password
      if (
        emailClean === PRIMARY_ADMIN_EMAIL &&
        passwordClean === PRIMARY_ADMIN_PASSWORD &&
        (code === "auth/user-not-found" || code === "auth/invalid-credential")
      ) {
        try {
          await createUserWithEmailAndPassword(auth, emailClean, passwordClean);
          await ensurePrimaryAdminDoc();
          setLoginMessage("Primary admin account initialized and signed in.");
        } catch (createErr) {
          const cMsg =
            createErr instanceof Error
              ? createErr.message
              : "Could not initialize primary admin account.";
          setLoginMessage(cMsg);
        }
      } else {
        const msg = err instanceof Error ? err.message : "Invalid email or password.";
        setLoginMessage(msg);
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setStatusBanner("");
    setErrorBanner("");
    try {
      await updateDoc(doc(db, "orders", orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((ord) => (ord.id === orderId ? { ...ord, status: nextStatus } : ord))
      );
      setStatusBanner(`Order ${orderId} status updated to ${nextStatus}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update order status.";
      setErrorBanner(msg);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setStatusBanner("");
    setErrorBanner("");
    try {
      await deleteDoc(doc(db, "products", productId));
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      setStatusBanner(`Product ${productId} deleted.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete product.";
      setErrorBanner(msg);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner("");
    setErrorBanner("");

    const emailClean = normalizeEmail(newAdminEmail);
    if (!emailClean || !emailClean.includes("@")) {
      setErrorBanner("Please enter a valid admin email address.");
      return;
    }

    setAddingAdmin(true);
    try {
      const isPrimary = emailClean === PRIMARY_ADMIN_EMAIL;
      await setDoc(
        doc(db, "admins", emailClean),
        {
          email: emailClean,
          role: isPrimary ? "super_admin" : "admin",
          protected: isPrimary,
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );

      let note = `Added ${emailClean} to admins list.`;

      if (createAuthAccount && newAdminPassword.trim().length >= 6) {
        // Note: Client SDK createUserWithEmailAndPassword signs in the newly created user.
        // We sign back in as primary admin if current session switches.
        const previousUserEmail = currentUser?.email ? normalizeEmail(currentUser.email) : "";
        await createUserWithEmailAndPassword(auth, emailClean, newAdminPassword.trim());
        note = `Added ${emailClean} as admin and created Auth account.`;

        if (previousUserEmail === PRIMARY_ADMIN_EMAIL) {
          await signInWithEmailAndPassword(auth, PRIMARY_ADMIN_EMAIL, PRIMARY_ADMIN_PASSWORD);
        }
      } else {
        try {
          await sendPasswordResetEmail(auth, emailClean);
          note = `Added ${emailClean} to admins and sent password setup/reset email.`;
        } catch {
          note = `Added ${emailClean} to admins list (create user in Firebase Auth or set password as needed).`;
        }
      }

      setNewAdminEmail("");
      setNewAdminPassword("");
      setStatusBanner(note);
      await loadDashboardData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to add new admin.";
      setErrorBanner(msg);
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleSendPasswordLink = async (targetEmail: string) => {
    setStatusBanner("");
    setErrorBanner("");
    try {
      await sendPasswordResetEmail(auth, normalizeEmail(targetEmail));
      setStatusBanner(`Password reset/setup email sent to ${targetEmail}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not send password email.";
      setErrorBanner(msg);
    }
  };

  const handleRemoveAdmin = async (targetEmail: string) => {
    const clean = normalizeEmail(targetEmail);
    if (clean === PRIMARY_ADMIN_EMAIL) {
      setErrorBanner(`${PRIMARY_ADMIN_EMAIL} is protected and cannot be deleted.`);
      return;
    }

    setStatusBanner("");
    setErrorBanner("");
    try {
      await deleteDoc(doc(db, "admins", clean));
      setAdmins((prev) => prev.filter((a) => normalizeEmail(a.email) !== clean));
      setStatusBanner(`Removed admin access for ${clean}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to remove admin.";
      setErrorBanner(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAuthorizedAdmin(false);
    setOrders([]);
    setProducts([]);
    setAdmins([]);
  };

  if (authLoading || checkingAdmin) {
    return (
      <main className="mx-auto max-w-6xl p-6">
        <p className="text-sm text-gray-600">Checking admin session...</p>
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="mx-auto max-w-md p-6">
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-gray-900">BazaarHub Admin Login</h1>
          <p className="mt-1 text-sm text-gray-600">
            Sign in with admin email and password to access the dashboard.
          </p>

          <form onSubmit={handleAdminLogin} className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Admin Email</label>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Password</label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {loginBusy ? "Signing in..." : "Sign In to Admin"}
            </button>
          </form>

          {loginMessage && (
            <p className="mt-3 text-sm text-amber-700">{loginMessage}</p>
          )}
        </div>
      </main>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <h1 className="text-lg font-bold text-red-900">Access Denied</h1>
          <p className="mt-2 text-sm text-red-700">
            Signed-in account ({currentUser.email}) does not have admin permission.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
          >
            Sign Out
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 p-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">BazaarHub Admin Panel</h1>
          <p className="text-sm text-gray-600">
            Signed in as <span className="font-medium">{currentUser.email}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadDashboardData}
            disabled={dataLoading}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium hover:bg-gray-50"
          >
            {dataLoading ? "Refreshing..." : "Refresh Data"}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-lg bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800"
          >
            Sign Out
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {statusBanner}
        </div>
      )}

      {errorBanner && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorBanner}
        </div>
      )}

      {/* Manage Admins Section */}
      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">Manage Admins</h2>
        <p className="mt-1 text-sm text-gray-600">
          Super admin ({PRIMARY_ADMIN_EMAIL}) is protected and cannot be deleted. Add new
          admins below.
        </p>

        <form onSubmit={handleAddAdmin} className="mt-4 grid gap-3 md:grid-cols-3">
          <input
            type="email"
            placeholder="New admin email (e.g. team@bazaarhub.com)"
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            required
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />

          <input
            type="password"
            placeholder="Password (min 6 chars, optional)"
            value={newAdminPassword}
            onChange={(e) => setNewAdminPassword(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-gray-700">
              <input
                type="checkbox"
                checked={createAuthAccount}
                onChange={(e) => setCreateAuthAccount(e.target.checked)}
              />
              Create Auth login
            </label>
            <button
              type="submit"
              disabled={addingAdmin}
              className="ml-auto rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {addingAdmin ? "Adding..." : "Add Admin"}
            </button>
          </div>
        </form>

        <div className="mt-5 divide-y divide-gray-100 border-t">
          {admins.map((adm) => {
            const clean = normalizeEmail(adm.email);
            const isProtected = clean === PRIMARY_ADMIN_EMAIL || Boolean(adm.protected);
            return (
              <div
                key={clean}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <span className="font-medium text-gray-900">{clean}</span>{" "}
                  <span className="ml-2 rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                    {isProtected ? "Protected Super Admin" : adm.role || "admin"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendPasswordLink(clean)}
                    className="rounded border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Send Password Link
                  </button>

                  {!isProtected && (
                    <button
                      type="button"
                      onClick={() => handleRemoveAdmin(clean)}
                      className="rounded border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* All Orders Section */}
      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">
          All Orders ({orders.length})
        </h2>

        {orders.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">No orders found.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-gray-200 p-4"
              >
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-gray-900">Order #{order.id}</p>
                  <p className="text-gray-600">
                    Customer: {order.customerName || order.customerEmail || "N/A"} | City:{" "}
                    {order.city || "N/A"}
                  </p>
                  <p className="text-gray-600">
                    Payment: {order.paymentMethod || "COD"} | Total: ₹
                    {order.totalAmount ?? 0}
                  </p>
                  {Array.isArray(order.items) && order.items.length > 0 && (
                    <p className="text-xs text-gray-500">
                      Items:{" "}
                      {order.items
                        .map(
                          (item) =>
                            `${item.title || item.name || "Item"} x${
                              item.quantity || item.qty || 1
                            }`
                        )
                        .join(", ")}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-gray-700">Status:</label>
                  <select
                    value={order.status || "Confirmed"}
                    onChange={(e) =>
                      handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                    }
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                  >
                    {ORDER_STATUSES.map((st) => (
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

      {/* Firestore Products Section */}
      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900">
          Firestore Products ({products.length})
        </h2>

        {products.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">No products found.</p>
        ) : (
          <div className="mt-4 divide-y divide-gray-100">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-gray-900">{prod.title || prod.id}</p>
                  <p className="text-xs text-gray-500">
                    Category: {prod.category || "General"} | Seller:{" "}
                    {prod.sellerName || "BazaarHub"} | Stock: {prod.stock ?? 0} | Price: ₹
                    {prod.price ?? 0}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteProduct(prod.id)}
                  className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}