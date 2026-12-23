"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

const PAYMENT_STATUSES = ["Pending", "Paid", "Failed", "Refunded"] as const;

interface PaymentRow {
  id: string;
  customerName: string;
  customerEmail: string;
  paymentMethod: string;
  paymentStatus: string;
  transactionId: string;
  amount: number;
  orderStatus: string;
}

export default function AdminPaymentsPage() {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [txnDrafts, setTxnDrafts] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState<boolean>(true);
  const [savingId, setSavingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadPayments = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const snap = await getDocs(collection(db, "orders"));
      const list: PaymentRow[] = [];
      const drafts: Record<string, string> = {};

      snap.docs.forEach((d) => {
        const data = d.data();
        const method = String(data.paymentMethod || "COD");
        const orderStatus = String(data.status || "Confirmed");
        const amount = Number(data.totalAmount) || 0;

        const defaultPaymentStatus =
          String(data.paymentStatus || "") ||
          (orderStatus.toLowerCase() === "delivered"
            ? "Paid"
            : method.toUpperCase() === "COD"
            ? "Pending"
            : "Paid");

        const txnId = String(data.transactionId || data.paymentId || "");

        list.push({
          id: d.id,
          customerName: String(data.customerName || "Customer"),
          customerEmail: String(data.customerEmail || ""),
          paymentMethod: method,
          paymentStatus: defaultPaymentStatus,
          transactionId: txnId,
          amount,
          orderStatus,
        });

        drafts[d.id] = txnId;
      });

      setRows(list);
      setTxnDrafts(drafts);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load payment records."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  const summary = useMemo(() => {
    let paidTotal = 0;
    let pendingTotal = 0;
    let refundedTotal = 0;

    rows.forEach((r) => {
      const st = r.paymentStatus.toLowerCase();
      if (st === "paid") paidTotal += r.amount;
      else if (st === "refunded") refundedTotal += r.amount;
      else if (st === "pending") pendingTotal += r.amount;
    });

    return { paidTotal, pendingTotal, refundedTotal };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesStatus =
        statusFilter === "all"
          ? true
          : r.paymentStatus.toLowerCase() === statusFilter.toLowerCase();
      const matchesSearch =
        !q ||
        r.id.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerEmail.toLowerCase().includes(q) ||
        r.paymentMethod.toLowerCase().includes(q) ||
        r.transactionId.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [rows, searchQuery, statusFilter]);

  const handleSavePayment = async (
    row: PaymentRow,
    nextPaymentStatus?: string
  ) => {
    setStatusMsg("");
    setErrorMsg("");

    const chosenStatus = nextPaymentStatus || row.paymentStatus;
    const chosenTxn = (txnDrafts[row.id] ?? row.transactionId).trim();

    setSavingId(row.id);
    try {
      await updateDoc(doc(db, "orders", row.id), {
        paymentStatus: chosenStatus,
        transactionId: chosenTxn,
        updatedAt: serverTimestamp(),
      });

      setStatusMsg(
        `Updated payment for #${row.id.slice(0, 8)} to "${chosenStatus}".`
      );
      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? {
                ...item,
                paymentStatus: chosenStatus,
                transactionId: chosenTxn,
              }
            : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update payment status."
      );
    } finally {
      setSavingId("");
    }
  };

  const badgeClass = (status: string) => {
    const s = status.toLowerCase();
    if (s === "paid") return "bg-emerald-100 text-emerald-800";
    if (s === "refunded") return "bg-amber-100 text-amber-900";
    if (s === "failed") return "bg-rose-100 text-rose-800";
    return "bg-slate-200 text-slate-800";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Payment Management
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Track paid, pending, failed, and refunded amounts, record transaction IDs, and update payment states.
        </p>
      </div>

      {/* Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Paid Collected
          </p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            ₹{summary.paidTotal.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Pending Collection
          </p>
          <p className="mt-2 text-2xl font-extrabold">
            ₹{summary.pendingTotal.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Refunded Amount
          </p>
          <p className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            ₹{summary.refundedTotal.toLocaleString("en-IN")}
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

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search order ID, customer, method, or transaction ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />

        <div className="flex flex-wrap gap-1.5">
          {["all", ...PAYMENT_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition ${
                statusFilter.toLowerCase() === st.toLowerCase()
                  ? "bg-amber-400 text-slate-950"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Payments Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Transactions ({filteredRows.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading payments...</p>
        ) : filteredRows.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No payment records match your filter.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Order & Customer</th>
                  <th className="py-2.5 pr-4 font-semibold">Method</th>
                  <th className="py-2.5 pr-4 font-semibold">Transaction ID</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 pr-4 font-semibold">Amount</th>
                  <th className="py-2.5 text-right font-semibold">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold">
                        #{row.id.slice(0, 8)} • {row.customerName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Order: {row.orderStatus}
                      </p>
                    </td>
                    <td className="py-3 pr-4 font-semibold">
                      {row.paymentMethod}
                    </td>
                    <td className="py-3 pr-4">
                      <input
                        type="text"
                        placeholder="TXN / Ref ID"
                        value={txnDrafts[row.id] ?? ""}
                        onChange={(e) =>
                          setTxnDrafts((prev) => ({
                            ...prev,
                            [row.id]: e.target.value,
                          }))
                        }
                        className="w-40 rounded-lg border border-slate-300 bg-transparent px-2.5 py-1 text-[11px] outline-none focus:border-amber-500 dark:border-slate-700"
                      />
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeClass(
                          row.paymentStatus
                        )}`}
                      >
                        {row.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-extrabold">
                      ₹{row.amount.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <select
                          aria-label={`Payment status for ${row.id}`}
                          disabled={savingId === row.id}
                          value={row.paymentStatus}
                          onChange={(e) =>
                            handleSavePayment(row, e.target.value)
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        >
                          {PAYMENT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={savingId === row.id}
                          onClick={() => handleSavePayment(row)}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-400 hover:text-slate-950 disabled:opacity-50"
                        >
                          {savingId === row.id ? "..." : "Save"}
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