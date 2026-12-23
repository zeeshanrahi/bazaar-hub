"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const SUPER_ADMIN_EMAIL = "zeeshanrahi146@gmail.com";

interface NavItem {
  label: string;
  href: string;
  badge?: string;
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard Overview", href: "/admin" },
  { label: "Security & Admins", href: "/admin/security", badge: "Super" },
  { label: "User Management", href: "/admin/users" },
  { label: "Seller Management", href: "/admin/sellers" },
  { label: "Product Management", href: "/admin/products" },
  { label: "Category Management", href: "/admin/categories" },
  { label: "Order Management", href: "/admin/orders" },
  { label: "Delivery Management", href: "/admin/delivery" },
  { label: "Payment Management", href: "/admin/payments" },
  { label: "Commission & Payouts", href: "/admin/commission" },
  { label: "Coupons & Offers", href: "/admin/coupons" },
  { label: "Banner Management", href: "/admin/banners" },
  { label: "Reviews & Ratings", href: "/admin/reviews" },
  { label: "Customer Complaints", href: "/admin/complaints" },
  { label: "Analytics & Reports", href: "/admin/analytics" },
  { label: "Store Settings", href: "/admin/settings" },
];

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean>(false);
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(false);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [darkMode, setDarkMode] = useState<boolean>(false);

  const [emailInput, setEmailInput] = useState<string>("");
  const [passwordInput, setPasswordInput] = useState<string>("");
  const [loginError, setLoginError] = useState<string>("");
  const [submittingLogin, setSubmittingLogin] = useState<boolean>(false);

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("bazaarhub_admin_theme");
      if (savedTheme === "dark") {
        setDarkMode(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "bazaarhub_admin_theme",
          next ? "dark" : "light"
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);

      if (!currentUser || !currentUser.email) {
        setIsAuthorizedAdmin(false);
        return;
      }

      const normalizedEmail = currentUser.email.trim().toLowerCase();
      if (normalizedEmail === SUPER_ADMIN_EMAIL.toLowerCase()) {
        setIsAuthorizedAdmin(true);
        return;
      }

      setCheckingAdmin(true);
      try {
        const adminDocRef = doc(db, "admins", normalizedEmail);
        const adminSnap = await getDoc(adminDocRef);
        setIsAuthorizedAdmin(adminSnap.exists());
      } catch {
        setIsAuthorizedAdmin(false);
      } finally {
        setCheckingAdmin(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setSubmittingLogin(true);

    try {
      await signInWithEmailAndPassword(
        auth,
        emailInput.trim(),
        passwordInput
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please check your credentials.";
      setLoginError(message);
    } finally {
      setSubmittingLogin(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setIsAuthorizedAdmin(false);
      router.push("/admin");
    } catch {
      // ignore sign out error
    }
  };

  const isSuperAdmin =
    user?.email?.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  if (authLoading || checkingAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 px-6 py-4 text-sm font-medium">
          Verifying BazaarHub Admin Session...
        </div>
      </div>
    );
  }

  if (!user || !isAuthorizedAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-slate-100">
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
          <div className="mb-6">
            <span className="inline-block rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-300">
              BazaarHub Control Center
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
              Admin Sign In
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Restricted to authorized BazaarHub administrators and Super Admin.
            </p>
          </div>

          {user && !isAuthorizedAdmin && (
            <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              Signed in as <span className="font-semibold">{user.email}</span>,
              but this account does not have admin access.
            </div>
          )}

          {loginError && (
            <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder={SUPER_ADMIN_EMAIL}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>

            <button
              type="submit"
              disabled={submittingLogin}
              className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              {submittingLogin ? "Signing in..." : "Sign In to Admin Panel"}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
            <Link href="/" className="hover:text-amber-300">
              ← Back to Storefront
            </Link>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="text-rose-300 hover:underline"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="flex min-h-screen bg-slate-100 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
        {sidebarOpen && (
          <aside className="flex w-72 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <Link
                  href="/admin"
                  className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
                >
                  Bazaar<span className="text-amber-500">Hub</span>
                </Link>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Admin Console
                </p>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                {isSuperAdmin ? "Super Admin" : "Admin"}
              </span>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {ADMIN_NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href ||
                      pathname?.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                      isActive
                        ? "bg-amber-400 text-slate-950 shadow-xs"
                        : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.badge && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? "bg-slate-950/15 text-slate-950"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-slate-200 p-4 dark:border-slate-800">
              <div className="mb-3 rounded-xl bg-slate-100 p-3 dark:bg-slate-800/70">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Signed in as
                </p>
                <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {user.email}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/"
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-center text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Storefront
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  Logout
                </button>
              </div>
            </div>
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-6 py-3.5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                {sidebarOpen ? "Hide Menu" : "Show Menu"}
              </button>
              <span className="hidden text-xs font-medium text-slate-500 sm:inline dark:text-slate-400">
                {pathname}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleDarkMode}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                {darkMode ? "Light Mode" : "Dark Mode"}
              </button>
            </div>
          </header>

          <main className="flex-1 p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}