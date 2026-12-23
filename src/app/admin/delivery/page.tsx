"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

const DELIVERY_STAGES = [
  "Pending Pickup",
  "Picked Up",
  "In Transit",
  "Out for Delivery",
  "Delivered",
  "Returned",
] as const;

interface DeliveryRow {
  id: string;
  customerName: string;
  shippingAddress: string;
  orderStatus: string;
  deliveryStatus: string;
  deliveryPartner: string;
  trackingId: string;
  etaDate: string;
}

export default function AdminDeliveryPage() {
  const [rows, setRows] = useState<DeliveryRow[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [stageFilter, setStageFilter] = useState<string>("all");

  // Draft edits per order ID
  const [partnerDrafts, setPartnerDrafts] = useState<Record<string, string>>({});
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [etaDrafts, setEtaDrafts] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState<boolean>(true);
  const [savingId, setSavingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadDeliveries = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const snap = await getDocs(collection(db, "orders"));
      const list: DeliveryRow[] = [];
      const pDrafts: Record<string, string> = {};
      const tDrafts: Record<string, string> = {};
      const eDrafts: Record<string, string> = {};

      snap.docs.forEach((d) => {
        const data = d.data();
        const orderStatus = String(data.status || "Confirmed");

        const addrObj =
          data.shippingAddress &&
          typeof data.shippingAddress === "object" &&
          data.shippingAddress !== null
            ? (data.shippingAddress as Record<string, unknown>)
            : null;

        const addressStr = addrObj
          ? [
              addrObj.line1 || addrObj.address || "",
              addrObj.city || "",
              addrObj.state || "",
              addrObj.pincode || "",
            ]
              .filter(Boolean)
              .join(", ")
          : String(data.shippingAddress || data.address || "—");

        const defaultDeliveryStatus =
          String(data.deliveryStatus || "") ||
          (orderStatus.toLowerCase() === "delivered"
            ? "Delivered"
            : orderStatus.toLowerCase() === "shipped"
            ? "In Transit"
            : "Pending Pickup");

        const partner = String(data.deliveryPartner || "");
        const tracking = String(data.trackingId || "");
        const eta = String(data.estimatedDelivery || "");

        list.push({
          id: d.id,
          customerName: String(data.customerName || "Customer"),
          shippingAddress: addressStr || "—",
          orderStatus,
          deliveryStatus: defaultDeliveryStatus,
          deliveryPartner: partner,
          trackingId: tracking,
          etaDate: eta,
        });

        pDrafts[d.id] = partner;
        tDrafts[d.id] = tracking;
        eDrafts[d.id] = eta;
      });

      setRows(list);
      setPartnerDrafts(pDrafts);
      setTrackingDrafts(tDrafts);
      setEtaDrafts(eDrafts);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load delivery records."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeliveries();
  }, []);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesStage =
        stageFilter === "all"
          ? true
          : r.deliveryStatus.toLowerCase() === stageFilter.toLowerCase();
      const matchesSearch =
        !q ||
        r.id.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.shippingAddress.toLowerCase().includes(q) ||
        r.deliveryPartner.toLowerCase().includes(q) ||
        r.trackingId.toLowerCase().includes(q);
      return matchesStage && matchesSearch;
    });
  }, [rows, searchQuery, stageFilter]);

  const handleSaveDelivery = async (
    row: DeliveryRow,
    nextDeliveryStatus?: string
  ) => {
    setStatusMsg("");
    setErrorMsg("");

    const chosenStage = nextDeliveryStatus || row.deliveryStatus;
    const partnerVal = (partnerDrafts[row.id] ?? row.deliveryPartner).trim();
    const trackingVal = (trackingDrafts[row.id] ?? row.trackingId).trim();
    const etaVal = (etaDrafts[row.id] ?? row.etaDate).trim();

    const syncedOrderStatus =
      chosenStage === "Delivered"
        ? "Delivered"
        : chosenStage === "In Transit" || chosenStage === "Out for Delivery"
        ? "Shipped"
        : row.orderStatus;

    setSavingId(row.id);
    try {
      await updateDoc(doc(db, "orders", row.id), {
        deliveryStatus: chosenStage,
        status: syncedOrderStatus,
        deliveryPartner: partnerVal,
        trackingId: trackingVal,
        estimatedDelivery: etaVal,
        updatedAt: serverTimestamp(),
      });

      setStatusMsg(
        `Updated delivery for #${row.id.slice(0, 8)} to "${chosenStage}".`
      );
      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? {
                ...item,
                deliveryStatus: chosenStage,
                orderStatus: syncedOrderStatus,
                deliveryPartner: partnerVal,
                trackingId: trackingVal,
                etaDate: etaVal,
              }
            : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save delivery update."
      );
    } finally {
      setSavingId("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Delivery Management
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Assign courier partners, set tracking IDs and ETA dates, and update shipment stages.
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

      {/* Search & Stage Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search order ID, customer, address, courier, or tracking ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />

        <div className="flex flex-wrap gap-1.5">
          {["all", ...DELIVERY_STAGES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                stageFilter.toLowerCase() === st.toLowerCase()
                  ? "bg-amber-400 text-slate-950"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {st === "all" ? "All" : st}
            </button>
          ))}
        </div>
      </div>

      {/* Deliveries Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Shipments ({filteredRows.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading shipments...</p>
        ) : filteredRows.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No shipments match your filter.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Order & Customer</th>
                  <th className="py-2.5 pr-4 font-semibold">Courier & Tracking</th>
                  <th className="py-2.5 pr-4 font-semibold">ETA</th>
                  <th className="py-2.5 pr-4 font-semibold">Stage</th>
                  <th className="py-2.5 text-right font-semibold">Save / Track</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold">
                        #{row.id.slice(0, 8)} • {row.customerName}
                      </p>
                      <p className="line-clamp-1 max-w-xs text-[11px] text-slate-500">
                        {row.shippingAddress}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-col gap-1.5">
                        <input
                          type="text"
                          placeholder="Courier partner"
                          value={partnerDrafts[row.id] ?? ""}
                          onChange={(e) =>
                            setPartnerDrafts((prev) => ({
                              ...prev,
                              [row.id]: e.target.value,
                            }))
                          }
                          className="w-40 rounded-lg border border-slate-300 bg-transparent px-2.5 py-1 text-[11px] outline-none focus:border-amber-500 dark:border-slate-700"
                        />
                        <input
                          type="text"
                          placeholder="Tracking ID"
                          value={trackingDrafts[row.id] ?? ""}
                          onChange={(e) =>
                            setTrackingDrafts((prev) => ({
                              ...prev,
                              [row.id]: e.target.value,
                            }))
                          }
                          className="w-40 rounded-lg border border-slate-300 bg-transparent px-2.5 py-1 text-[11px] outline-none focus:border-amber-500 dark:border-slate-700"
                        />
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <input
                        type="date"
                        value={etaDrafts[row.id] ?? ""}
                        onChange={(e) =>
                          setEtaDrafts((prev) => ({
                            ...prev,
                            [row.id]: e.target.value,
                          }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        aria-label={`Delivery stage for ${row.id}`}
                        disabled={savingId === row.id}
                        value={row.deliveryStatus}
                        onChange={(e) =>
                          handleSaveDelivery(row, e.target.value)
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        {DELIVERY_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                        {!DELIVERY_STAGES.some(
                          (s) =>
                            s.toLowerCase() === row.deliveryStatus.toLowerCase()
                        ) && (
                          <option value={row.deliveryStatus}>
                            {row.deliveryStatus}
                          </option>
                        )}
                      </select>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={savingId === row.id}
                          onClick={() => handleSaveDelivery(row)}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-400 hover:text-slate-950 disabled:opacity-50"
                        >
                          {savingId === row.id ? "..." : "Save"}
                        </button>
                        <Link
                          href={`/orders/${row.id}`}
                          className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100"
                        >
                          Track
                        </Link>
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