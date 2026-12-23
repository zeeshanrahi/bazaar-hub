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

type ComplaintStatus = "Open" | "In Progress" | "Resolved" | "Closed";
type ComplaintPriority = "Low" | "Medium" | "High";

interface ComplaintRow {
  id: string;
  customerName: string;
  customerEmail: string;
  orderId: string;
  subject: string;
  message: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  resolutionNote: string;
}

export default function AdminComplaintsPage() {
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"all" | ComplaintStatus>(
    "all"
  );
  const [priorityFilter, setPriorityFilter] = useState<
    "all" | ComplaintPriority
  >("all");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState<boolean>(true);
  const [savingId, setSavingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadComplaints = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const snap = await getDocs(collection(db, "complaints"));
      const list: ComplaintRow[] = [];
      const drafts: Record<string, string> = {};

      snap.docs.forEach((d) => {
        const data = d.data();
        const rawStatus = String(data.status || "Open");
        const normalizedStatus: ComplaintStatus =
          rawStatus === "In Progress" ||
          rawStatus === "Resolved" ||
          rawStatus === "Closed"
            ? rawStatus
            : "Open";

        const rawPriority = String(data.priority || "Medium");
        const normalizedPriority: ComplaintPriority =
          rawPriority === "Low" || rawPriority === "High"
            ? rawPriority
            : "Medium";

        const noteVal = String(data.resolutionNote || data.adminNote || "");

        list.push({
          id: d.id,
          customerName: String(
            data.customerName || data.userName || data.name || "Customer"
          ),
          customerEmail: String(data.customerEmail || data.email || ""),
          orderId: String(data.orderId || ""),
          subject: String(data.subject || data.title || "Support Request"),
          message: String(data.message || data.description || ""),
          priority: normalizedPriority,
          status: normalizedStatus,
          resolutionNote: noteVal,
        });

        drafts[d.id] = noteVal;
      });

      setComplaints(list);
      setNoteDrafts(drafts);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load complaints."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComplaints();
  }, []);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((c) => {
      const matchesStatus =
        statusFilter === "all" ? true : c.status === statusFilter;
      const matchesPriority =
        priorityFilter === "all" ? true : c.priority === priorityFilter;
      const matchesSearch =
        !q ||
        c.id.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.customerEmail.toLowerCase().includes(q) ||
        c.orderId.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.message.toLowerCase().includes(q);
      return matchesStatus && matchesPriority && matchesSearch;
    });
  }, [complaints, searchQuery, statusFilter, priorityFilter]);

  const handleSaveComplaint = async (
    row: ComplaintRow,
    nextStatus?: ComplaintStatus
  ) => {
    setStatusMsg("");
    setErrorMsg("");

    const chosenStatus = nextStatus || row.status;
    const chosenNote = (noteDrafts[row.id] ?? row.resolutionNote).trim();

    setSavingId(row.id);
    try {
      await updateDoc(doc(db, "complaints", row.id), {
        status: chosenStatus,
        resolutionNote: chosenNote,
        updatedAt: serverTimestamp(),
      });

      setStatusMsg(
        `Updated ticket #${row.id.slice(0, 8)} to "${chosenStatus}".`
      );
      setComplaints((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? { ...item, status: chosenStatus, resolutionNote: chosenNote }
            : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update complaint."
      );
    } finally {
      setSavingId("");
    }
  };

  const statusBadgeClass = (status: ComplaintStatus) => {
    if (status === "Resolved") return "bg-emerald-100 text-emerald-800";
    if (status === "Closed") return "bg-slate-200 text-slate-700";
    if (status === "In Progress") return "bg-amber-100 text-amber-900";
    return "bg-rose-100 text-rose-800";
  };

  const priorityBadgeClass = (priority: ComplaintPriority) => {
    if (priority === "High") return "bg-rose-100 text-rose-800";
    if (priority === "Low") return "bg-sky-100 text-sky-800";
    return "bg-amber-100 text-amber-900";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Customer Complaints
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Review customer tickets, filter by status or priority, add resolution notes, and close issues.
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

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search ticket, customer, order ID, or subject..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              const val = e.target.value;
              setPriorityFilter(
                val === "Low" || val === "Medium" || val === "High"
                  ? val
                  : "all"
              );
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="all">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          {(["all", "Open", "In Progress", "Resolved", "Closed"] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === st
                    ? "bg-amber-400 text-slate-950"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                {st === "all" ? "All Status" : st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Complaints List */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Support Tickets ({filteredComplaints.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading complaints...</p>
        ) : filteredComplaints.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No customer complaints found in Firestore yet.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {filteredComplaints.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold">
                        #{c.id.slice(0, 8)}
                      </span>
                      <h3 className="text-sm font-bold">{c.subject}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${priorityBadgeClass(
                          c.priority
                        )}`}
                      >
                        {c.priority}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(
                          c.status
                        )}`}
                      >
                        {c.status}
                      </span>
                    </div>

                    <p className="mt-1 text-[11px] text-slate-500">
                      Customer: <span className="font-semibold">{c.customerName}</span>
                      {c.customerEmail ? ` (${c.customerEmail})` : ""}
                      {c.orderId ? ` • Order #${c.orderId.slice(0, 8)}` : ""}
                    </p>
                  </div>

                  <select
                    aria-label={`Status for complaint ${c.id}`}
                    disabled={savingId === c.id}
                    value={c.status}
                    onChange={(e) => {
                      const val = e.target.value as ComplaintStatus;
                      handleSaveComplaint(c, val);
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {(
                      ["Open", "In Progress", "Resolved", "Closed"] as const
                    ).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                {c.message && (
                  <p className="mt-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                    {c.message}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Add internal or resolution note..."
                    value={noteDrafts[c.id] ?? ""}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({
                        ...prev,
                        [c.id]: e.target.value,
                      }))
                    }
                    className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3 py-1.5 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
                  />
                  <button
                    type="button"
                    disabled={savingId === c.id}
                    onClick={() => handleSaveComplaint(c)}
                    className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-400 hover:text-slate-950 disabled:opacity-50"
                  >
                    {savingId === c.id ? "Saving..." : "Save Note"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}