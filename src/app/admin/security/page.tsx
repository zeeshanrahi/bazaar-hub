"use client";

import React, { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const SUPER_ADMIN_EMAIL = "zeeshanrahi146@gmail.com";

interface AdminRecord {
  id: string;
  email: string;
  role: string;
  protected: boolean;
}

export default function AdminSecurityPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
    });
    return () => unsub();
  }, []);

  const loadAdmins = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const snap = await getDocs(collection(db, "admins"));
      const list: AdminRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const emailVal = String(data.email || d.id).trim().toLowerCase();
        const isSuper = emailVal === SUPER_ADMIN_EMAIL.toLowerCase();
        return {
          id: d.id,
          email: emailVal,
          role: isSuper ? "Super Admin" : String(data.role || "Admin"),
          protected: isSuper,
        };
      });

      const hasSuper = list.some(
        (item) => item.email === SUPER_ADMIN_EMAIL.toLowerCase()
      );
      if (!hasSuper) {
        list.unshift({
          id: SUPER_ADMIN_EMAIL.toLowerCase(),
          email: SUPER_ADMIN_EMAIL.toLowerCase(),
          role: "Super Admin",
          protected: true,
        });
      }

      list.sort((a, b) => (a.protected === b.protected ? 0 : a.protected ? -1 : 1));
      setAdmins(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load admins list."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmins();
  }, []);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const cleanEmail = newAdminEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMsg("Please enter a valid admin email address.");
      return;
    }

    setSaving(true);
    try {
      const isSuper = cleanEmail === SUPER_ADMIN_EMAIL.toLowerCase();
      await setDoc(
        doc(db, "admins", cleanEmail),
        {
          email: cleanEmail,
          role: isSuper ? "Super Admin" : "Admin",
          protected: isSuper,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setNewAdminEmail("");
      setStatusMsg(`Saved admin access for ${cleanEmail}.`);
      await loadAdmins();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to add admin."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveAdmin = async (admin: AdminRecord) => {
    setStatusMsg("");
    setErrorMsg("");

    if (
      admin.protected ||
      admin.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
    ) {
      setErrorMsg(
        `${SUPER_ADMIN_EMAIL} is the protected Super Admin and cannot be removed.`
      );
      return;
    }

    try {
      await deleteDoc(doc(db, "admins", admin.id));
      setStatusMsg(`Removed admin access for ${admin.email}.`);
      await loadAdmins();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to remove admin."
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Security & Permissions
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Super Admin ({SUPER_ADMIN_EMAIL}) is permanently protected. Manage authorized admin emails below.
        </p>
      </div>

      {currentUser?.email && (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
          Current signed-in account:{" "}
          <span className="font-bold">{currentUser.email}</span>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Add Admin Form */}
      <form
        onSubmit={handleAddAdmin}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-base font-bold">Add Authorized Admin</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Enter an email address to grant access to `/admin` routes.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <input
            type="email"
            required
            placeholder="admin@example.com"
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            className="min-w-[240px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-amber-400 hover:text-slate-950 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Add Admin"}
          </button>
        </div>
      </form>

      {/* Admins List */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">Authorized Admins</h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading admins...</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Email</th>
                  <th className="py-2.5 pr-4 font-semibold">Role</th>
                  <th className="py-2.5 pr-4 font-semibold">Protection</th>
                  <th className="py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {admins.map((admin) => (
                  <tr key={admin.id}>
                    <td className="py-3 pr-4 font-semibold">{admin.email}</td>
                    <td className="py-3 pr-4">{admin.role}</td>
                    <td className="py-3 pr-4">
                      {admin.protected ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                          Protected Super Admin
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Standard Admin
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {admin.protected ? (
                        <span className="text-[11px] font-semibold text-slate-400">
                          Locked
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRemoveAdmin(admin)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                        >
                          Remove
                        </button>
                      )}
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