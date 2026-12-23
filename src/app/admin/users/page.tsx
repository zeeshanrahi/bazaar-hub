"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "Active" | "Blocked";
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const [newName, setNewName] = useState<string>("");
  const [newEmail, setNewEmail] = useState<string>("");
  const [newRole, setNewRole] = useState<string>("customer");

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [updatingId, setUpdatingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadUsers = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const snap = await getDocs(collection(db, "users"));
      const list: UserRow[] = snap.docs.map((d) => {
        const data = d.data();
        const emailVal = String(data.email || d.id).trim();
        return {
          id: d.id,
          name: String(
            data.name || data.displayName || emailVal.split("@")[0] || "User"
          ),
          email: emailVal,
          role: String(data.role || "customer"),
          status: data.blocked === true ? "Blocked" : "Active",
        };
      });

      setUsers(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load users from Firestore."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole =
        roleFilter === "all"
          ? true
          : u.role.toLowerCase() === roleFilter.toLowerCase();
      const matchesQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  }, [users, searchQuery, roleFilter]);

  const handleCreateOrUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const normalizedEmail = newEmail.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setErrorMsg("Please enter a valid user email.");
      return;
    }

    setSaving(true);
    try {
      await setDoc(
        doc(db, "users", normalizedEmail),
        {
          name: newName.trim() || normalizedEmail.split("@")[0],
          email: normalizedEmail,
          role: newRole,
          blocked: false,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setNewName("");
      setNewEmail("");
      setNewRole("customer");
      setStatusMsg(`Saved user profile for ${normalizedEmail}.`);
      await loadUsers();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save user record."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBlock = async (userRow: UserRow) => {
    setStatusMsg("");
    setErrorMsg("");
    setUpdatingId(userRow.id);

    const nextBlocked = userRow.status === "Active";
    try {
      await updateDoc(doc(db, "users", userRow.id), {
        blocked: nextBlocked,
        updatedAt: serverTimestamp(),
      });

      setStatusMsg(
        `${userRow.email} is now ${nextBlocked ? "Blocked" : "Active"}.`
      );
      setUsers((prev) =>
        prev.map((item) =>
          item.id === userRow.id
            ? { ...item, status: nextBlocked ? "Blocked" : "Active" }
            : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update user status."
      );
    } finally {
      setUpdatingId("");
    }
  };

  const handleRoleChange = async (userRow: UserRow, nextRole: string) => {
    setStatusMsg("");
    setErrorMsg("");
    setUpdatingId(userRow.id);

    try {
      await updateDoc(doc(db, "users", userRow.id), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      setStatusMsg(`Updated role for ${userRow.email} to ${nextRole}.`);
      setUsers((prev) =>
        prev.map((item) =>
          item.id === userRow.id ? { ...item, role: nextRole } : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update user role."
      );
    } finally {
      setUpdatingId("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          User Management
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Search registered users, manage roles, and block or unblock accounts.
        </p>
      </div>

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

      <form
        onSubmit={handleCreateOrUpdateUser}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-base font-bold">Add / Sync User Profile</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            placeholder="Full Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
          <input
            type="email"
            required
            placeholder="user@example.com *"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
          <select
            value={newRole}
            onChange={(e) => setNewRole(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="customer">Customer</option>
            <option value="seller">Seller</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save User"}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search by name, email, or role..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />

        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="all">All Roles</option>
          <option value="customer">Customer</option>
          <option value="seller">Seller</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">Users ({filteredUsers.length})</h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading users...</p>
        ) : filteredUsers.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No user records found in Firestore yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">User</th>
                  <th className="py-2.5 pr-4 font-semibold">Email</th>
                  <th className="py-2.5 pr-4 font-semibold">Role</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4 font-bold">{u.name}</td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {u.email}
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        aria-label={`Role for ${u.email}`}
                        disabled={updatingId === u.id}
                        value={u.role}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <option value="customer">customer</option>
                        <option value="seller">seller</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          u.status === "Active"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={updatingId === u.id}
                        onClick={() => handleToggleBlock(u)}
                        className={`rounded-lg px-3 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                          u.status === "Active"
                            ? "bg-rose-600 text-white hover:bg-rose-500"
                            : "bg-emerald-600 text-white hover:bg-emerald-500"
                        }`}
                      >
                        {updatingId === u.id
                          ? "..."
                          : u.status === "Active"
                          ? "Block"
                          : "Unblock"}
                      </button>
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