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

type BannerPlacement = "Hero" | "Mid-Page" | "Footer";

interface BannerRow {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  placement: BannerPlacement;
  active: boolean;
}

interface BannerFormState {
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  placement: BannerPlacement;
}

const EMPTY_BANNER_FORM: BannerFormState = {
  title: "",
  subtitle: "",
  imageUrl: "",
  ctaLabel: "Shop Now",
  ctaHref: "/",
  placement: "Hero",
};

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<BannerRow[]>([]);
  const [form, setForm] = useState<BannerFormState>(EMPTY_BANNER_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [placementFilter, setPlacementFilter] = useState<"all" | BannerPlacement>(
    "all"
  );

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadBanners = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const snap = await getDocs(collection(db, "banners"));
      const list: BannerRow[] = snap.docs.map((d) => {
        const data = d.data();
        const rawPlacement = String(data.placement || "Hero");
        const normalizedPlacement: BannerPlacement =
          rawPlacement === "Mid-Page" || rawPlacement === "Footer"
            ? rawPlacement
            : "Hero";

        return {
          id: d.id,
          title: String(data.title || "Untitled Banner"),
          subtitle: String(data.subtitle || ""),
          imageUrl: String(data.imageUrl || ""),
          ctaLabel: String(data.ctaLabel || "Shop Now"),
          ctaHref: String(data.ctaHref || "/"),
          placement: normalizedPlacement,
          active: data.active !== false,
        };
      });

      setBanners(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load banners."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const filteredBanners = useMemo(() => {
    if (placementFilter === "all") return banners;
    return banners.filter((b) => b.placement === placementFilter);
  }, [banners, placementFilter]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_BANNER_FORM);
  };

  const handleStartEdit = (banner: BannerRow) => {
    setStatusMsg("");
    setErrorMsg("");
    setEditingId(banner.id);
    setForm({
      title: banner.title,
      subtitle: banner.subtitle,
      imageUrl: banner.imageUrl,
      ctaLabel: banner.ctaLabel,
      ctaHref: banner.ctaHref,
      placement: banner.placement,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const cleanTitle = form.title.trim();
    if (!cleanTitle) {
      setErrorMsg("Banner title is required.");
      return;
    }

    const payload = {
      title: cleanTitle,
      subtitle: form.subtitle.trim(),
      imageUrl: form.imageUrl.trim(),
      ctaLabel: form.ctaLabel.trim() || "Shop Now",
      ctaHref: form.ctaHref.trim() || "/",
      placement: form.placement,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, "banners", editingId), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        setStatusMsg(`Updated banner "${cleanTitle}".`);
      } else {
        await addDoc(collection(db, "banners"), {
          ...payload,
          active: true,
          createdAt: serverTimestamp(),
        });
        setStatusMsg(`Created banner "${cleanTitle}".`);
      }

      resetForm();
      await loadBanners();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save banner."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner: BannerRow) => {
    setStatusMsg("");
    setErrorMsg("");

    try {
      const nextActive = !banner.active;
      await updateDoc(doc(db, "banners", banner.id), {
        active: nextActive,
      });
      setStatusMsg(
        `Banner "${banner.title}" is now ${nextActive ? "Active" : "Inactive"}.`
      );
      setBanners((prev) =>
        prev.map((item) =>
          item.id === banner.id ? { ...item, active: nextActive } : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not toggle banner status."
      );
    }
  };

  const handleDeleteBanner = async (banner: BannerRow) => {
    setStatusMsg("");
    setErrorMsg("");
    setDeletingId(banner.id);

    try {
      await deleteDoc(doc(db, "banners", banner.id));
      setStatusMsg(`Deleted banner "${banner.title}".`);
      if (editingId === banner.id) {
        resetForm();
      }
      setBanners((prev) => prev.filter((item) => item.id !== banner.id));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not delete banner."
      );
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Banner Management
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Create promotional banners, assign storefront slots, configure call-to-action links, and toggle visibility.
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

      {/* Create / Edit Banner Form */}
      <form
        onSubmit={handleSaveBanner}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">
            {editingId ? "Edit Banner" : "Add Promotional Banner"}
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

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Banner Title *"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <input
            type="text"
            placeholder="Subtitle / Offer Tagline"
            value={form.subtitle}
            onChange={(e) =>
              setForm((f) => ({ ...f, subtitle: e.target.value }))
            }
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <select
            value={form.placement}
            onChange={(e) => {
              const val = e.target.value;
              const nextPlacement: BannerPlacement =
                val === "Mid-Page" || val === "Footer" ? val : "Hero";
              setForm((f) => ({ ...f, placement: nextPlacement }));
            }}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="Hero">Hero Slot</option>
            <option value="Mid-Page">Mid-Page Slot</option>
            <option value="Footer">Footer Slot</option>
          </select>

          <input
            type="url"
            placeholder="Banner Image URL (optional)"
            value={form.imageUrl}
            onChange={(e) =>
              setForm((f) => ({ ...f, imageUrl: e.target.value }))
            }
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <input
            type="text"
            placeholder="Button Label (e.g., Shop Now)"
            value={form.ctaLabel}
            onChange={(e) =>
              setForm((f) => ({ ...f, ctaLabel: e.target.value }))
            }
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <input
            type="text"
            placeholder="Target Link (e.g., /)"
            value={form.ctaHref}
            onChange={(e) =>
              setForm((f) => ({ ...f, ctaHref: e.target.value }))
            }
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
              ? "Update Banner"
              : "+ Save Banner"}
          </button>
        </div>
      </form>

      {/* Slot Filter */}
      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {(["all", "Hero", "Mid-Page", "Footer"] as const).map((slot) => (
          <button
            key={slot}
            type="button"
            onClick={() => setPlacementFilter(slot)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
              placementFilter === slot
                ? "bg-amber-400 text-slate-950"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            }`}
          >
            {slot === "all" ? "All Slots" : slot}
          </button>
        ))}
      </div>

      {/* Banners Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Banners ({filteredBanners.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading banners...</p>
        ) : filteredBanners.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No banners found. Add your first banner above.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Banner</th>
                  <th className="py-2.5 pr-4 font-semibold">Slot</th>
                  <th className="py-2.5 pr-4 font-semibold">CTA</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBanners.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold">{b.title}</p>
                      {b.subtitle && (
                        <p className="text-[11px] text-slate-500">
                          {b.subtitle}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {b.placement}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px]">
                      {b.ctaLabel} → {b.ctaHref}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          b.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {b.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(b)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(b)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          {b.active ? "Disable" : "Enable"}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === b.id}
                          onClick={() => handleDeleteBanner(b)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          {deletingId === b.id ? "..." : "Delete"}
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