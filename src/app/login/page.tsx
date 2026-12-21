"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import Navbar from "@/components/Navbar";
import { auth, db } from "@/lib/firebase";

export default function LoginPage() {
  const router = useRouter();
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (isRegister) {
        const cleanName = name.trim() || "BazaarHub User";
        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );

        await updateProfile(credential.user, { displayName: cleanName });

        await setDoc(doc(db, "users", credential.user.uid), {
          uid: credential.user.uid,
          name: cleanName,
          email: email.trim(),
          role: "customer",
          createdAt: serverTimestamp(),
        });

        setSuccessMsg("Account ban gaya! Redirecting to BazaarHub...");
        router.push("/");
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        setSuccessMsg("Login successful! Redirecting to BazaarHub...");
        router.push("/");
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Authentication failed.";
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />

      <main className="mx-auto flex max-w-md flex-col items-center px-4 py-10">
        <div className="w-full rounded-md border border-gray-300 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">
            {isRegister ? "Create Account" : "Sign In"}
          </h1>
          <p className="mt-1 text-xs text-gray-600">
            {isRegister
              ? "Naya BazaarHub customer account banayein."
              : "Apne BazaarHub account mein sign in karein."}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {isRegister && (
              <div>
                <label
                  htmlFor="full-name"
                  className="block text-xs font-bold text-gray-700"
                >
                  Full Name
                </label>
                <input
                  id="full-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-bold text-gray-700"
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-bold text-gray-700"
              >
                Password (min 6 characters)
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
              />
            </div>

            {errorMsg && (
              <p className="rounded bg-red-50 p-2.5 text-xs font-medium text-red-700">
                {errorMsg}
              </p>
            )}

            {successMsg && (
              <p className="rounded bg-green-50 p-2.5 text-xs font-medium text-green-800">
                {successMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[#ffd814] py-2.5 text-sm font-bold text-gray-900 transition hover:bg-[#f7ca00] disabled:opacity-50"
            >
              {loading
                ? "Please wait..."
                : isRegister
                ? "Create BazaarHub Account"
                : "Sign In"}
            </button>
          </form>

          <div className="mt-5 border-t border-gray-200 pt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setIsRegister((prev) => !prev);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className="text-xs font-semibold text-[#007185] hover:underline"
            >
              {isRegister
                ? "Already have an account? Sign In"
                : "New to BazaarHub? Create an account"}
            </button>
          </div>
        </div>

        <Link
          href="/"
          className="mt-4 text-xs font-semibold text-[#007185] hover:underline"
        >
          ← Back to Home
        </Link>
      </main>
    </div>
  );
}