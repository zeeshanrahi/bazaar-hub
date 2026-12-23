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

type DiscountType = "PERCENT" | "FLAT";

interface CouponRow {
  id: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [code, setCode] = useState<string>("");
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENT");
  const [discountValue, setDiscountValue] = useState<string>("10");
  const [minOrderAmount, setMinOrderAmount] = useState<string>("0");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadCoupons = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const snap = await getDocs(collection(db, "coupons"));
      const list: CouponRow[] = snap.docs.map((d) => {
        const data = d.data();
        const rawType = String(data.discountType || "PERCENT").toUpperCase();
        const normalizedType: DiscountType =
          rawType === "FLAT" ? "FLAT" : "PERCENT";

        return {
          id: d.id,
          code: String(data.code || d.id).toUpperCase(),
          discountType: normalizedType,
          discountValue: Number(data.discountValue) || 0,
          minOrderAmount: Number(data.minOrderAmount) || 0,
          active: data.active !== false,
        };
      });

      setCoupons(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load coupons."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoupons();
  }, []);

  const filteredCoupons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return coupons;
    return coupons.filter((c) => c.code.toLowerCase().includes(q));
  }, [coupons, searchQuery]);

  const resetForm = () => {
    setEditingId(null);
    setCode("");
    setDiscountType("PERCENT");
    setDiscountValue("10");
    setMinOrderAmount("0");
  };

  const handleStartEdit = (coupon: CouponRow) => {
    setStatusMsg("");
    setErrorMsg("");
    setEditingId(coupon.id);
    setCode(coupon.code);
    setDiscountType(coupon.discountType);
    setDiscountValue(String(coupon.discountValue));
    setMinOrderAmount(String(coupon.minOrderAmount));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, "");
    const valNum = Number(discountValue);
    const minOrderNum = Number(minOrderAmount);

    if (!cleanCode) {
      setErrorMsg("Coupon code is required.");
      return;
    }
    if (Number.isNaN(valNum) || valNum <= 0) {
      setErrorMsg("Discount value must be greater than 0.");
      return;
    }
    if (discountType === "PERCENT" && valNum > 100) {
      setErrorMsg("Percentage discount cannot exceed 100%.");
      return;
    }
    if (Number.isNaN(minOrderNum) || minOrderNum < 0) {
      setErrorMsg("Minimum order amount cannot be negative.");
      return;
    }

    const payload = {
      code: cleanCode,
      discountType,
      discountValue: valNum,
      minOrderAmount: minOrderNum,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, "coupons", editingId), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        setStatusMsg(`Updated coupon "${cleanCode}".`);
      } else {
        await addDoc(collection(db, "coupons"), {
          ...payload,
          active: true,
          createdAt: serverTimestamp(),
        });
        setStatusMsg(`Created coupon "${cleanCode}".`);
      }

      resetForm();
      await loadCoupons();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save coupon."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (coupon: CouponRow) => {
    setStatusMsg("");
    setErrorMsg("");

    try {
      const nextActive = !coupon.active;
      await updateDoc(doc(db, "coupons", coupon.id), {
        active: nextActive,
      });
      setStatusMsg(
        `Coupon "${coupon.code}" is now ${nextActive ? "Active" : "Inactive"}.`
      );
      setCoupons((prev) =>
        prev.map((item) =>
          item.id === coupon.id ? { ...item, active: nextActive } : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update coupon status."
      );
    }
  };

  const handleDeleteCoupon = async (coupon: CouponRow) => {
    setStatusMsg("");
    setErrorMsg("");
    setDeletingId(coupon.id);

    try {
      await deleteDoc(doc(db, "coupons", coupon.id));
      setStatusMsg(`Deleted coupon "${coupon.code}".`);
      if (editingId === coupon.id) {
        resetForm();
      }
      setCoupons((prev) => prev.filter((item) => item.id !== coupon.id));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not delete coupon."
      );
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Coupons & Offers
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Create percentage or flat discount codes, configure minimum order thresholds, and toggle availability.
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

      {/* Create / Edit Coupon Form */}
      <form
        onSubmit={handleSaveCoupon}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">
            {editingId ? "Edit Coupon" : "Create Coupon"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Coupon Code (e.g., BAZAAR10) *"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs font-bold uppercase outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <select
            value={discountType}
            onChange={(e) =>
              setDiscountType(
                e.target.value === "FLAT" ? "FLAT" : "PERCENT"
              )
            }
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="PERCENT">Percentage (%)</option>
            <option value="FLAT">Flat Amount (₹)</option>
          </select>

          <input
            type="number"
            required
            min="1"
            step="0.5"
            placeholder={
              discountType === "PERCENT" ? "Discount % *" : "Discount ₹ *"
            }
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <input
            type="number"
            min="0"
            step="1"
            placeholder="Min Order (₹)"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : editingId
              ? "Update Coupon"
              : "+ Save Coupon"}
          </button>
        </div>
      </form>

      {/* Search */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search coupon code..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />
      </div>

      {/* Coupons Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Coupons ({filteredCoupons.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading coupons...</p>
        ) : filteredCoupons.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No coupons created yet. Add one above.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Code</th>
                  <th className="py-2.5 pr-4 font-semibold">Discount</th>
                  <th className="py-2.5 pr-4 font-semibold">Min Order</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCoupons.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pr-4 font-mono font-extrabold">
                      {c.code}
                    </td>
                    <td className="py-3 pr-4 font-bold text-amber-700 dark:text-amber-400">
                      {c.discountType === "PERCENT"
                        ? `${c.discountValue}% OFF`
                        : `₹${c.discountValue.toLocaleString("en-IN")} OFF`}
                    </td>
                    <td className="py-3 pr-4">
                      ₹{c.minOrderAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          c.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {c.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(c)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(c)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          {c.active ? "Disable" : "Enable"}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === c.id}
                          onClick={() => handleDeleteCoupon(c)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          {deletingId === c.id ? "..." : "Delete"}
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