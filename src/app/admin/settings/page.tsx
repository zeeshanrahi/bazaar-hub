"use client";

import React, { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface StoreSettingsForm {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  currency: string;
  gstPercent: string;
  freeShippingAbove: string;
  maintenanceMode: boolean;
}

const DEFAULT_SETTINGS: StoreSettingsForm = {
  storeName: "BazaarHub",
  supportEmail: "zeeshanrahi146@gmail.com",
  supportPhone: "",
  currency: "INR (₹)",
  gstPercent: "18",
  freeShippingAbove: "499",
  maintenanceMode: false,
};

export default function AdminSettingsPage() {
  const [form, setForm] = useState<StoreSettingsForm>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    const loadSettings = async () => {
      setLoading(true);
      setErrorMsg("");

      try {
        const snap = await getDoc(doc(db, "settings", "general"));
        if (snap.exists()) {
          const d = snap.data();
          setForm({
            storeName: String(d.storeName || DEFAULT_SETTINGS.storeName),
            supportEmail: String(
              d.supportEmail || DEFAULT_SETTINGS.supportEmail
            ),
            supportPhone: String(d.supportPhone || ""),
            currency: String(d.currency || DEFAULT_SETTINGS.currency),
            gstPercent:
              d.gstPercent !== undefined
                ? String(d.gstPercent)
                : DEFAULT_SETTINGS.gstPercent,
            freeShippingAbove:
              d.freeShippingAbove !== undefined
                ? String(d.freeShippingAbove)
                : DEFAULT_SETTINGS.freeShippingAbove,
            maintenanceMode: Boolean(d.maintenanceMode),
          });
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not load store settings."
        );
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const cleanStoreName = form.storeName.trim();
    const gstNum = Number(form.gstPercent);
    const shippingThresholdNum = Number(form.freeShippingAbove);

    if (!cleanStoreName) {
      setErrorMsg("Store name is required.");
      return;
    }
    if (Number.isNaN(gstNum) || gstNum < 0 || gstNum > 100) {
      setErrorMsg("GST percentage must be between 0 and 100.");
      return;
    }
    if (Number.isNaN(shippingThresholdNum) || shippingThresholdNum < 0) {
      setErrorMsg("Free shipping threshold cannot be negative.");
      return;
    }

    setSaving(true);
    try {
      await setDoc(
        doc(db, "settings", "general"),
        {
          storeName: cleanStoreName,
          supportEmail: form.supportEmail.trim(),
          supportPhone: form.supportPhone.trim(),
          currency: form.currency.trim() || "INR (₹)",
          gstPercent: gstNum,
          freeShippingAbove: shippingThresholdNum,
          maintenanceMode: form.maintenanceMode,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setStatusMsg("Store settings saved to Firestore (settings/general).");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save store settings."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Store Settings
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Configure storefront identity, support contact info, GST rate, shipping threshold, and maintenance flag.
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

      {loading ? (
        <p className="text-xs text-slate-500">Loading store settings...</p>
      ) : (
        <form
          onSubmit={handleSaveSettings}
          className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold">
                Store Name *
              </label>
              <input
                type="text"
                required
                value={form.storeName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, storeName: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold">
                Support Email
              </label>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) =>
                  setForm((f) => ({ ...f, supportEmail: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold">
                Support Phone
              </label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                value={form.supportPhone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, supportPhone: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold">
                Display Currency
              </label>
              <input
                type="text"
                value={form.currency}
                onChange={(e) =>
                  setForm((f) => ({ ...f, currency: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold">
                Default GST (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={form.gstPercent}
                onChange={(e) =>
                  setForm((f) => ({ ...f, gstPercent: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold">
                Free Shipping Above (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={form.freeShippingAbove}
                onChange={(e) =>
                  setForm((f) => ({ ...f, freeShippingAbove: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <p className="text-xs font-bold">Maintenance Mode Flag</p>
              <p className="text-[11px] text-slate-500">
                Record maintenance status in store configuration without altering storefront routes.
              </p>
            </div>

            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) =>
                setForm((f) => ({ ...f, maintenanceMode: e.target.checked }))
              }
              className="h-4 w-4 accent-amber-500"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-amber-400 px-6 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              {saving ? "Saving Settings..." : "Save Store Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}