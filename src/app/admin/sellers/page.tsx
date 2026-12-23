"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

type SellerStatus = "Pending" | "Approved" | "Suspended";

interface SellerRow {
  id: string;
  storeName: string;
  ownerName: string;
  email: string;
  phone: string;
  category: string;
  status: SellerStatus;
}

export default function AdminSellersPage() {
  const [sellers, setSellers] = useState<SellerRow[]>([]);
  const [storeName, setStoreName] = useState<string>("");
  const [ownerName, setOwnerName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [category, setCategory] = useState<string>("");

  const [statusFilter, setStatusFilter] = useState<"all" | SellerStatus>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(true);
  const [adding, setAdding] = useState<boolean>(false);
  const [updatingId, setUpdatingId] = useState<string>("");
  const [deletingId, setDeletingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadSellers = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const snap = await getDocs(collection(db, "sellers"));
      const list: SellerRow[] = snap.docs.map((d) => {
        const data = d.data();
        const rawStatus = String(data.status || "Pending");
        const normalizedStatus: SellerStatus =
          rawStatus === "Approved" || rawStatus === "Suspended"
            ? rawStatus
            : "Pending";

        return {
          id: d.id,
          storeName: String(data.storeName || data.name || "Unnamed Store"),
          ownerName: String(data.ownerName || ""),
          email: String(data.email || ""),
          phone: String(data.phone || ""),
          category: String(data.category || "General"),
          status: normalizedStatus,
        };
      });

      setSellers(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load sellers."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSellers();
  }, []);

  const filteredSellers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sellers.filter((s) => {
      const matchesStatus =
        statusFilter === "all" ? true : s.status === statusFilter;
      const matchesQuery =
        !q ||
        s.storeName.toLowerCase().includes(q) ||
        s.ownerName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [sellers, statusFilter, searchQuery]);

  const handleAddSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const cleanStore = storeName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanStore || !cleanEmail) {
      setErrorMsg("Store name and email are required.");
      return;
    }

    setAdding(true);
    try {
      await addDoc(collection(db, "sellers"), {
        storeName: cleanStore,
        ownerName: ownerName.trim(),
        email: cleanEmail,
        phone: phone.trim(),
        category: category.trim() || "General",
        status: "Pending",
        createdAt: serverTimestamp(),
      });

      setStoreName("");
      setOwnerName("");
      setEmail("");
      setPhone("");
      setCategory("");
      setStatusMsg(`Added seller "${cleanStore}" as Pending.`);
      await loadSellers();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to add seller."
      );
    } finally {
      setAdding(false);
    }
  };

  const handleStatusChange = async (
    seller: SellerRow,
    nextStatus: SellerStatus
  ) => {
    setStatusMsg("");
    setErrorMsg("");
    setUpdatingId(seller.id);

    try {
      await updateDoc(doc(db, "sellers", seller.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      setStatusMsg(`Updated "${seller.storeName}" status to ${nextStatus}.`);
      setSellers((prev) =>
        prev.map((item) =>
          item.id === seller.id ? { ...item, status: nextStatus } : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update seller status."
      );
    } finally {
      setUpdatingId("");
    }
  };

  const handleDeleteSeller = async (seller: SellerRow) => {
    setStatusMsg("");
    setErrorMsg("");
    setDeletingId(seller.id);

    try {
      await deleteDoc(doc(db, "sellers", seller.id));
      setStatusMsg(`Removed seller "${seller.storeName}".`);
      setSellers((prev) => prev.filter((item) => item.id !== seller.id));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to delete seller."
      );
    } finally {
      setDeletingId("");
    }
  };

  const badgeStyle = (status: SellerStatus) => {
    if (status === "Approved") return "bg-emerald-100 text-emerald-800";
    if (status === "Suspended") return "bg-rose-100 text-rose-800";
    return "bg-amber-100 text-amber-900";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Seller Management
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Onboard marketplace vendors, approve pending stores, or suspend non-compliant accounts.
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
        onSubmit={handleAddSeller}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-base font-bold">Register / Add Seller</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            required
            placeholder="Store Name *"
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
          <input
            type="text"
            placeholder="Owner Name"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
          <input
            type="email"
            required
            placeholder="Seller Email *"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
          <input
            type="text"
            placeholder="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
          <input
            type="text"
            placeholder="Primary Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={adding}
            className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
          >
            {adding ? "Adding..." : "+ Add Seller"}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search by store, owner, email, or category..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />

        <div className="flex flex-wrap gap-2">
          {(["all", "Pending", "Approved", "Suspended"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                statusFilter === tab
                  ? "bg-amber-400 text-slate-950"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {tab === "all" ? "All" : tab}
            </button>
          ))}
        </div>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Sellers ({filteredSellers.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading sellers...</p>
        ) : filteredSellers.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No sellers found for this filter.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Store</th>
                  <th className="py-2.5 pr-4 font-semibold">Owner / Contact</th>
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSellers.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 pr-4 font-bold">{s.storeName}</td>
                    <td className="py-3 pr-4">
                      <p className="font-medium">{s.ownerName || "—"}</p>
                      <p className="text-[11px] text-slate-500">
                        {s.email}
                        {s.phone ? ` • ${s.phone}` : ""}
                      </p>
                    </td>
                    <td className="py-3 pr-4">{s.category}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeStyle(
                          s.status
                        )}`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {s.status !== "Approved" && (
                          <button
                            type="button"
                            disabled={updatingId === s.id}
                            onClick={() => handleStatusChange(s, "Approved")}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                          >
                            Approve
                          </button>
                        )}
                        {s.status !== "Suspended" && (
                          <button
                            type="button"
                            disabled={updatingId === s.id}
                            onClick={() => handleStatusChange(s, "Suspended")}
                            className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                          >
                            Suspend
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={deletingId === s.id}
                          onClick={() => handleDeleteSeller(s)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          {deletingId === s.id ? "..." : "Delete"}
                        </button>
                      </div>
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