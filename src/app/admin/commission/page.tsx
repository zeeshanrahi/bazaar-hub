"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

interface SellerCommissionRow {
  sellerKey: string;
  sellerName: string;
  grossSales: number;
  commissionAmount: number;
  netPayout: number;
  payoutId: string | null;
  payoutStatus: "Pending" | "Paid";
}

export default function AdminCommissionPage() {
  const [commissionRate, setCommissionRate] = useState<number>(10);
  const [rows, setRows] = useState<SellerCommissionRow[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(true);
  const [savingId, setSavingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadCommissionData = async (rateToUse: number) => {
    setLoading(true);
    setErrorMsg("");

    try {
      const [ordersSnap, productsSnap, payoutsSnap] = await Promise.all([
        getDocs(collection(db, "orders")),
        getDocs(collection(db, "products")),
        getDocs(collection(db, "payouts")).catch(() => null),
      ]);

      const sellerNamesMap = new Map<string, string>();
      productsSnap.docs.forEach((pDoc) => {
        const d = pDoc.data();
        const sName = String(d.sellerName || "").trim();
        if (sName) {
          sellerNamesMap.set(sName.toLowerCase(), sName);
        }
      });

      const salesMap = new Map<string, number>();
      let unassignedSales = 0;

      ordersSnap.docs.forEach((oDoc) => {
        const d = oDoc.data();
        const isCancelled =
          String(d.status || "").toLowerCase() === "cancelled";
        if (isCancelled) return;

        const orderTotal = Number(d.totalAmount) || 0;
        const items = Array.isArray(d.items) ? d.items : [];

        if (items.length === 0) {
          const singleSeller = String(d.sellerName || "").trim();
          if (singleSeller) {
            const key = singleSeller.toLowerCase();
            sellerNamesMap.set(key, singleSeller);
            salesMap.set(key, (salesMap.get(key) || 0) + orderTotal);
          } else {
            unassignedSales += orderTotal;
          }
          return;
        }

        items.forEach((item: Record<string, unknown>) => {
          const prodObj =
            item && typeof item.product === "object" && item.product !== null
              ? (item.product as Record<string, unknown>)
              : item;
          const sName = String(
            (prodObj && prodObj.sellerName) || d.sellerName || ""
          ).trim();
          const qty = Number(item?.quantity || 1);
          const linePrice = Number((prodObj && prodObj.price) || 0);
          const lineAmount = linePrice > 0 ? linePrice * qty : orderTotal;

          if (sName) {
            const key = sName.toLowerCase();
            sellerNamesMap.set(key, sName);
            salesMap.set(key, (salesMap.get(key) || 0) + lineAmount);
          } else {
            unassignedSales += lineAmount;
          }
        });
      });

      if (unassignedSales > 0) {
        sellerNamesMap.set("bazaarhub-direct", "BazaarHub Storefront");
        salesMap.set(
          "bazaarhub-direct",
          (salesMap.get("bazaarhub-direct") || 0) + unassignedSales
        );
      }

      const payoutBySellerKey = new Map<
        string,
        { id: string; status: "Pending" | "Paid" }
      >();

      if (payoutsSnap) {
        payoutsSnap.docs.forEach((payDoc) => {
          const d = payDoc.data();
          const key = String(d.sellerKey || "")
            .trim()
            .toLowerCase();
          if (key) {
            const st =
              String(d.status || "").toLowerCase() === "paid"
                ? "Paid"
                : "Pending";
            payoutBySellerKey.set(key, { id: payDoc.id, status: st });
          }
        });
      }

      const computed: SellerCommissionRow[] = Array.from(
        sellerNamesMap.entries()
      ).map(([key, displayName]) => {
        const gross = salesMap.get(key) || 0;
        const comm = Math.round((gross * rateToUse) / 100);
        const net = Math.max(0, gross - comm);
        const existingPayout = payoutBySellerKey.get(key);

        return {
          sellerKey: key,
          sellerName: displayName,
          grossSales: gross,
          commissionAmount: comm,
          netPayout: net,
          payoutId: existingPayout ? existingPayout.id : null,
          payoutStatus: existingPayout ? existingPayout.status : "Pending",
        };
      });

      setRows(computed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load commission data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommissionData(commissionRate);
  }, [commissionRate]);

  const totals = useMemo(() => {
    let gross = 0;
    let commission = 0;
    let net = 0;
    let paidOut = 0;

    rows.forEach((r) => {
      gross += r.grossSales;
      commission += r.commissionAmount;
      net += r.netPayout;
      if (r.payoutStatus === "Paid") {
        paidOut += r.netPayout;
      }
    });

    return {
      gross,
      commission,
      net,
      paidOut,
      pendingPayout: Math.max(0, net - paidOut),
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.sellerName.toLowerCase().includes(q));
  }, [rows, searchQuery]);

  const handleMarkPayoutStatus = async (
    row: SellerCommissionRow,
    nextStatus: "Pending" | "Paid"
  ) => {
    setStatusMsg("");
    setErrorMsg("");
    setSavingId(row.sellerKey);

    try {
      if (row.payoutId) {
        await updateDoc(doc(db, "payouts", row.payoutId), {
          status: nextStatus,
          grossSales: row.grossSales,
          commissionRate,
          commissionAmount: row.commissionAmount,
          netPayout: row.netPayout,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, "payouts"), {
          sellerKey: row.sellerKey,
          sellerName: row.sellerName,
          grossSales: row.grossSales,
          commissionRate,
          commissionAmount: row.commissionAmount,
          netPayout: row.netPayout,
          status: nextStatus,
          createdAt: serverTimestamp(),
        });
      }

      setStatusMsg(
        `Marked payout for "${row.sellerName}" as ${nextStatus}.`
      );
      await loadCommissionData(commissionRate);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update payout status."
      );
    } finally {
      setSavingId("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Commission & Payouts
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure platform commission percentage, calculate net payouts, and settle seller disbursements.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
          <label htmlFor="comm-rate" className="font-semibold">
            Commission (%):
          </label>
          <input
            id="comm-rate"
            type="number"
            min="0"
            max="100"
            step="0.5"
            value={commissionRate}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (!Number.isNaN(val) && val >= 0 && val <= 100) {
                setCommissionRate(val);
              }
            }}
            className="w-20 rounded-lg border border-slate-300 bg-transparent px-2 py-1 text-right font-bold outline-none focus:border-amber-500 dark:border-slate-700"
          />
        </div>
      </div>

      {/* Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Gross Sales
          </p>
          <p className="mt-2 text-2xl font-extrabold">
            ₹{totals.gross.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Platform Commission ({commissionRate}%)
          </p>
          <p className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            ₹{totals.commission.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Pending Payouts
          </p>
          <p className="mt-2 text-2xl font-extrabold">
            ₹{totals.pendingPayout.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Settled / Paid Out
          </p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            ₹{totals.paidOut.toLocaleString("en-IN")}
          </p>
        </div>
      </section>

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

      {/* Search */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search seller or storefront name..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />
      </div>

      {/* Commission Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Seller Ledger ({filteredRows.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">
            Calculating commissions and payouts...
          </p>
        ) : filteredRows.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No seller sales records found yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Seller</th>
                  <th className="py-2.5 pr-4 font-semibold">Gross Sales</th>
                  <th className="py-2.5 pr-4 font-semibold">
                    Commission ({commissionRate}%)
                  </th>
                  <th className="py-2.5 pr-4 font-semibold">Net Payout</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Settle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRows.map((row) => (
                  <tr key={row.sellerKey}>
                    <td className="py-3 pr-4 font-bold">{row.sellerName}</td>
                    <td className="py-3 pr-4">
                      ₹{row.grossSales.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 text-amber-700 dark:text-amber-400">
                      ₹{row.commissionAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 font-extrabold">
                      ₹{row.netPayout.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          row.payoutStatus === "Paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {row.payoutStatus}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {row.payoutStatus !== "Paid" ? (
                        <button
                          type="button"
                          disabled={savingId === row.sellerKey}
                          onClick={() => handleMarkPayoutStatus(row, "Paid")}
                          className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          {savingId === row.sellerKey ? "..." : "Mark Paid"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={savingId === row.sellerKey}
                          onClick={() => handleMarkPayoutStatus(row, "Pending")}
                          className="rounded-lg border border-slate-300 px-3 py-1 text-[11px] font-bold hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          {savingId === row.sellerKey ? "..." : "Set Pending"}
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