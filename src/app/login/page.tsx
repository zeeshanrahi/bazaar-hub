"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

type AuthMode = "login" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState<boolean>(true);

  const [fullName, setFullName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setCheckingSession(false);
    });
    return () => unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg("Please enter both email and password.");
      return;
    }

    if (mode === "signup" && password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signup") {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const cleanName = fullName.trim() || cleanEmail.split("@")[0];

        if (cred.user) {
          await updateProfile(cred.user, { displayName: cleanName });
          await setDoc(
            doc(db, "users", cred.user.uid),
            {
              uid: cred.user.uid,
              name: cleanName,
              email: cleanEmail,
              role: "customer",
              createdAt: serverTimestamp(),
            },
            { merge: true }
          );
        }

        setSuccessMsg("Account created! Redirecting to checkout...");
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        setSuccessMsg("Logged in successfully! Redirecting to checkout...");
      }

      router.push("/checkout");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Authentication failed. Please check your email and password.";
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    await signOut(auth);
    setSuccessMsg("You have been logged out.");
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

      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
          <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
            Customer Account
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
            {mode === "login" ? "Sign In to BazaarHub" : "Create Customer Account"}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Sign in with your email and password to place orders securely.
          </p>

          {checkingSession ? (
            <p className="mt-6 rounded-xl bg-slate-50 p-4 text-center text-xs font-medium text-slate-500">
              Checking account session...
            </p>
          ) : currentUser ? (
            <div className="mt-6 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                  Signed In
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {currentUser.displayName || "Customer"}
                </p>
                <p className="text-xs text-slate-600">{currentUser.email}</p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/checkout"
                  className="flex-1 rounded-xl bg-slate-900 px-4 py-2.5 text-center text-xs font-bold text-white hover:bg-amber-400 hover:text-slate-950"
                >
                  Proceed to Checkout
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  Logout
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMsg("");
                    setSuccessMsg("");
                  }}
                  className={`rounded-xl py-2 text-xs font-bold transition ${
                    mode === "login"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setErrorMsg("");
                    setSuccessMsg("");
                  }}
                  className={`rounded-xl py-2 text-xs font-bold transition ${
                    mode === "signup"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Sign Up
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {mode === "signup" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="customer@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-slate-900 py-3 text-sm font-bold text-white transition hover:bg-amber-400 hover:text-slate-950 disabled:opacity-50"
                >
                  {submitting
                    ? mode === "login"
                      ? "Signing In..."
                      : "Creating Account..."
                    : mode === "login"
                    ? "Login"
                    : "Create Account"}
                </button>
              </form>
            </>
          )}

          {errorMsg && (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {errorMsg}
            </p>
          )}
          {successMsg && (
            <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              {successMsg}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}