"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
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
  addDoc,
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
type AdminTab = "products" | "orders" | "admins";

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
  imageUrl?: string;
  description?: string;
}

interface AdminRecord {
  email: string;
  role: string;
  protected?: boolean;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function getAuthErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    return String((err as { code?: string }).code || "");
  }
  return "";
}

export default function AdminPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean>(false);
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("products");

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

  // Search / filters
  const [productSearch, setProductSearch] = useState<string>("");
  const [orderFilter, setOrderFilter] = useState<string>("ALL");

  // Admin-only Add Product form state
  const [prodTitle, setProdTitle] = useState<string>("");
  const [prodPrice, setProdPrice] = useState<string>("");
  const [prodStock, setProdStock] = useState<string>("10");
  const [prodCategory, setProdCategory] = useState<string>("Electronics");
  const [prodImageUrl, setProdImageUrl] = useState<string>("");
  const [prodDescription, setProdDescription] = useState<string>("");
  const [addingProduct, setAddingProduct] = useState<boolean>(false);

  // Add new admin form state
  const [newAdminEmail, setNewAdminEmail] = useState<string>("");
  const [newAdminPassword, setNewAdminPassword] = useState<string>("");
  const [createAuthAccount, setCreateAuthAccount] = useState<boolean>(false);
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
      const code = getAuthErrorCode(err);

      if (
        emailClean === PRIMARY_ADMIN_EMAIL &&
        passwordClean === PRIMARY_ADMIN_PASSWORD &&
        code === "auth/user-not-found"
      ) {
        try {
          await createUserWithEmailAndPassword(auth, emailClean, passwordClean);
          await ensurePrimaryAdminDoc();
          setLoginMessage("Primary admin account created and signed in.");
        } catch (createErr) {
          const cMsg =
            createErr instanceof Error
              ? createErr.message
              : "Could not initialize primary admin account.";
          setLoginMessage(cMsg);
        }
      } else if (
        emailClean === PRIMARY_ADMIN_EMAIL &&
        (code === "auth/invalid-credential" || code === "auth/wrong-password")
      ) {
        setLoginMessage(
          "Account already exists in Firebase Auth with a different password. Reset its password in Firebase Auth or use Send Password Link."
        );
      } else {
        const msg = err instanceof Error ? err.message : "Invalid email or password.";
        setLoginMessage(msg);
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthorizedAdmin || !currentUser) {
      setErrorBanner("Only authorized admins can add products.");
      return;
    }

    const cleanTitle = prodTitle.trim();
    const numericPrice = Number(prodPrice);
    const numericStock = Math.max(0, Number(prodStock) || 0);

    if (!cleanTitle || Number.isNaN(numericPrice) || numericPrice <= 0) {
      setErrorBanner("Please enter a valid product title and positive price.");
      return;
    }

    setAddingProduct(true);
    setStatusBanner("");
    setErrorBanner("");

    try {
      const docRef = await addDoc(collection(db, "products"), {
        title: cleanTitle,
        price: numericPrice,
        stock: numericStock,
        category: prodCategory.trim() || "General",
        imageUrl: prodImageUrl.trim(),
        description: prodDescription.trim(),
        sellerName: "BazaarHub Admin",
        addedByAdmin: normalizeEmail(currentUser.email || PRIMARY_ADMIN_EMAIL),
        createdAt: serverTimestamp(),
      });

      setProducts((prev) => [
        {
          id: docRef.id,
          title: cleanTitle,
          price: numericPrice,
          stock: numericStock,
          category: prodCategory.trim() || "General",
          imageUrl: prodImageUrl.trim(),
          description: prodDescription.trim(),
          sellerName: "BazaarHub Admin",
        },
        ...prev,
      ]);

      setProdTitle("");
      setProdPrice("");
      setProdStock("10");
      setProdImageUrl("");
      setProdDescription("");
      setStatusBanner(`Product "${cleanTitle}" published to store.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to add product.";
      setErrorBanner(msg);
    } finally {
      setAddingProduct(false);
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
      setStatusBanner(`Order #${orderId} status updated to ${nextStatus}.`);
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
      setStatusBanner("Product deleted.");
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
        try {
          const previousUserEmail = currentUser?.email ? normalizeEmail(currentUser.email) : "";
          await createUserWithEmailAndPassword(auth, emailClean, newAdminPassword.trim());
          note = `Added ${emailClean} as admin and created Auth account.`;
          if (previousUserEmail === PRIMARY_ADMIN_EMAIL) {
            await signInWithEmailAndPassword(auth, PRIMARY_ADMIN_EMAIL, PRIMARY_ADMIN_PASSWORD);
          }
        } catch (authErr: unknown) {
          const code = getAuthErrorCode(authErr);
          if (code === "auth/email-already-in-use") {
            note = `Added ${emailClean} to admins (Auth account already exists; use Send Password Link if needed).`;
          } else {
            throw authErr;
          }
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

  const totalRevenue = useMemo(
    () =>
      orders.reduce((sum, o) => {
        if (o.status === "Cancelled") return sum;
        return sum + (Number(o.totalAmount) || 0);
      }, 0),
    [orders]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        (p.title || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === "ALL") return orders;
    return orders.filter((o) => (o.status || "Confirmed") === orderFilter);
  }, [orders, orderFilter]);

  if (authLoading || checkingAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm font-medium text-slate-600 shadow-sm">
          Verifying admin session...
        </div>
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 via-white to-slate-100 p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-lg">
          <div className="inline-flex items-center rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
            BazaarHub Admin
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            Admin Console Login
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Only authorized admins can add products, manage orders, and control roles.
          </p>

          <form onSubmit={handleAdminLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Admin Email
              </label>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Password
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-900 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              {loginBusy ? "Signing in..." : "Sign In"}
            </button>
          </form>

          {loginMessage && (
            <p className="mt-4 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
              {loginMessage}
            </p>
          )}
        </div>
      </main>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-7 shadow-sm">
          <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
            Restricted Area
          </span>
          <h1 className="mt-3 text-xl font-bold text-slate-900">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600">
            Signed-in account <span className="font-medium text-slate-900">{currentUser.email}</span>{" "}
            does not have admin privileges.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Sign Out
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                BazaarHub Admin
              </h1>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Admin Only
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Logged in as <span className="font-medium text-slate-700">{currentUser.email}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={loadDashboardData}
              disabled={dataLoading}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {dataLoading ? "Syncing..." : "Refresh"}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {statusBanner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
            {statusBanner}
          </div>
        )}
        {errorBanner && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900">
            {errorBanner}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Net Revenue
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              ₹{totalRevenue.toLocaleString("en-IN")}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Orders
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{orders.length}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Catalog Products
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{products.length}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Admin Accounts
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{admins.length}</p>
          </div>
        </section>

        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "products"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            Products & Add Product
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "orders"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("admins")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "admins"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            Manage Admins ({admins.length})
          </button>
        </div>

        {activeTab === "products" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
              <h2 className="text-lg font-bold text-slate-900">Add New Product</h2>
              <p className="mt-1 text-xs text-slate-500">
                Only admins can publish new products directly to the store.
              </p>

              <form onSubmit={handleAddProduct} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Product Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Wireless ANC Headphones"
                    value={prodTitle}
                    onChange={(e) => setProdTitle(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Price (₹) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      placeholder="1499"
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Stock
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={prodStock}
                      onChange={(e) => setProdStock(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <input
                    type="text"
                    placeholder="Electronics, Fashion, Home..."
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Image URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={prodImageUrl}
                    onChange={(e) => setProdImageUrl(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Short product details..."
                    value={prodDescription}
                    onChange={(e) => setProdDescription(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={addingProduct}
                  className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {addingProduct ? "Adding Product..." : "Publish Product"}
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">
                  Catalog Products ({filteredProducts.length})
                </h2>
                <input
                  type="text"
                  placeholder="Search title or category..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs outline-none focus:border-slate-900 sm:w-60"
                />
              </div>

              {filteredProducts.length === 0 ? (
                <p className="mt-6 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                  No products match your filter.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {filteredProducts.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                    >
                      <div className="flex items-center gap-3.5">
                        {prod.imageUrl ? (
                          <img
                            src={prod.imageUrl}
                            alt={prod.title || "Product"}
                            className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-400">
                            IMG
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {prod.title || prod.id}
                          </p>
                          <p className="text-xs text-slate-500">
                            {prod.category || "General"} • Stock: {prod.stock ?? 0} •{" "}
                            <span className="font-semibold text-slate-800">
                              ₹{Number(prod.price || 0).toLocaleString("en-IN")}
                            </span>
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(prod.id)}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "orders" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                Customer Orders ({filteredOrders.length})
              </h2>
              <select
                value={orderFilter}
                onChange={(e) => setOrderFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {filteredOrders.length === 0 ? (
              <p className="mt-6 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                No orders found.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50/60"
                  >
                    <div className="space-y-1 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">#{order.id.slice(0, 8)}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {order.paymentMethod || "COD"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {order.customerName || order.customerEmail || "Customer"} •{" "}
                        {order.city || "India"} •{" "}
                        <span className="font-semibold text-slate-900">
                          ₹{Number(order.totalAmount || 0).toLocaleString("en-IN")}
                        </span>
                      </p>
                      {Array.isArray(order.items) && order.items.length > 0 && (
                        <p className="text-xs text-slate-400">
                          {order.items
                            .map(
                              (item) =>
                                `${item.title || item.name || "Item"} ×${
                                  item.quantity || item.qty || 1
                                }`
                            )
                            .join(", ")}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-slate-500">Status</label>
                      <select
                        value={order.status || "Confirmed"}
                        onChange={(e) =>
                          handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                        }
                        className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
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
        )}

        {activeTab === "admins" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-slate-900">Manage Admins</h2>
            <p className="mt-1 text-xs text-slate-500">
              {PRIMARY_ADMIN_EMAIL} is permanently protected as Super Admin.
            </p>

            <form onSubmit={handleAddAdmin} className="mt-4 grid gap-3 md:grid-cols-12">
              <input
                type="email"
                placeholder="New admin email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                required
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm md:col-span-4"
              />
              <input
                type="password"
                placeholder="Optional password (6+ chars)"
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm md:col-span-3"
              />
              <label className="flex items-center gap-2 px-1 text-xs font-medium text-slate-700 md:col-span-3">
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
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 md:col-span-2"
              >
                {addingAdmin ? "Saving..." : "Add Admin"}
              </button>
            </form>

            <div className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
              {admins.map((adm) => {
                const clean = normalizeEmail(adm.email);
                const isProtected = clean === PRIMARY_ADMIN_EMAIL || Boolean(adm.protected);
                return (
                  <div
                    key={clean}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-semibold text-slate-900">{clean}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isProtected
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {isProtected ? "Protected Super Admin" : adm.role || "admin"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSendPasswordLink(clean)}
                        className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Send Password Link
                      </button>

                      {!isProtected && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAdmin(clean)}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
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
        )}
      </div>
    </main>
  );
}