"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

type ReviewModerationStatus = "Approved" | "Hidden" | "Flagged";

interface ReviewRow {
  id: string;
  productTitle: string;
  reviewerName: string;
  rating: number;
  comment: string;
  status: ReviewModerationStatus;
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | ReviewModerationStatus>(
    "all"
  );

  const [loading, setLoading] = useState<boolean>(true);
  const [updatingId, setUpdatingId] = useState<string>("");
  const [deletingId, setDeletingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadReviews = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const snap = await getDocs(collection(db, "reviews"));
      const list: ReviewRow[] = snap.docs.map((d) => {
        const data = d.data();
        const rawRating = Number(data.rating || 5);
        const clampedRating = Math.min(5, Math.max(1, Math.round(rawRating)));
        const rawStatus = String(data.status || "Approved");
        const normalizedStatus: ReviewModerationStatus =
          rawStatus === "Hidden" || rawStatus === "Flagged"
            ? rawStatus
            : "Approved";

        return {
          id: d.id,
          productTitle: String(
            data.productTitle || data.productName || "Store Product"
          ),
          reviewerName: String(
            data.reviewerName || data.userName || data.customerName || "Customer"
          ),
          rating: clampedRating,
          comment: String(data.comment || data.review || ""),
          status: normalizedStatus,
        };
      });

      setReviews(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load reviews."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return "0.0";
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((rev) => {
      const matchesRating =
        ratingFilter === "all" ? true : String(rev.rating) === ratingFilter;
      const matchesStatus =
        statusFilter === "all" ? true : rev.status === statusFilter;
      const matchesSearch =
        !q ||
        rev.productTitle.toLowerCase().includes(q) ||
        rev.reviewerName.toLowerCase().includes(q) ||
        rev.comment.toLowerCase().includes(q);
      return matchesRating && matchesStatus && matchesSearch;
    });
  }, [reviews, searchQuery, ratingFilter, statusFilter]);

  const handleUpdateStatus = async (
    review: ReviewRow,
    nextStatus: ReviewModerationStatus
  ) => {
    setStatusMsg("");
    setErrorMsg("");
    setUpdatingId(review.id);

    try {
      await updateDoc(doc(db, "reviews", review.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setStatusMsg(
        `Updated review by "${review.reviewerName}" to ${nextStatus}.`
      );
      setReviews((prev) =>
        prev.map((item) =>
          item.id === review.id ? { ...item, status: nextStatus } : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update review status."
      );
    } finally {
      setUpdatingId("");
    }
  };

  const handleDeleteReview = async (review: ReviewRow) => {
    setStatusMsg("");
    setErrorMsg("");
    setDeletingId(review.id);

    try {
      await deleteDoc(doc(db, "reviews", review.id));
      setStatusMsg(`Deleted review by "${review.reviewerName}".`);
      setReviews((prev) => prev.filter((item) => item.id !== review.id));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not delete review."
      );
    } finally {
      setDeletingId("");
    }
  };

  const statusBadgeClass = (status: ReviewModerationStatus) => {
    if (status === "Approved") return "bg-emerald-100 text-emerald-800";
    if (status === "Flagged") return "bg-amber-100 text-amber-900";
    return "bg-slate-200 text-slate-700";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Reviews & Ratings
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Moderate customer ratings, filter by stars or status, and hide or remove inappropriate reviews.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
          Average Rating:{" "}
          <span className="font-extrabold text-amber-500">
            {averageRating} / 5
          </span>{" "}
          <span className="text-slate-500">({reviews.length})</span>
        </div>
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
          placeholder="Search product, reviewer, or comment..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by rating"
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>

          {(["all", "Approved", "Flagged", "Hidden"] as const).map((st) => (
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
          ))}
        </div>
      </div>

      {/* Reviews Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Customer Reviews ({filteredReviews.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading reviews...</p>
        ) : filteredReviews.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No customer reviews found in Firestore yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Product & Reviewer</th>
                  <th className="py-2.5 pr-4 font-semibold">Rating</th>
                  <th className="py-2.5 pr-4 font-semibold">Comment</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Moderate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredReviews.map((rev) => (
                  <tr key={rev.id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold">{rev.productTitle}</p>
                      <p className="text-[11px] text-slate-500">
                        by {rev.reviewerName}
                      </p>
                    </td>
                    <td className="py-3 pr-4 font-bold text-amber-600 dark:text-amber-400">
                      {"★".repeat(rev.rating)}
                      {"☆".repeat(5 - rev.rating)} ({rev.rating}/5)
                    </td>
                    <td className="max-w-sm py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {rev.comment || "—"}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(
                          rev.status
                        )}`}
                      >
                        {rev.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {rev.status !== "Approved" && (
                          <button
                            type="button"
                            disabled={updatingId === rev.id}
                            onClick={() => handleUpdateStatus(rev, "Approved")}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                          >
                            Approve
                          </button>
                        )}
                        {rev.status !== "Hidden" && (
                          <button
                            type="button"
                            disabled={updatingId === rev.id}
                            onClick={() => handleUpdateStatus(rev, "Hidden")}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            Hide
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={deletingId === rev.id}
                          onClick={() => handleDeleteReview(rev)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          {deletingId === rev.id ? "..." : "Delete"}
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