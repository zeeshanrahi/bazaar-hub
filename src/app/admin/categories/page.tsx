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

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  active: boolean;
  productCount: number;
  isDerivedOnly: boolean;
}

function makeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [name, setName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadCategoriesAndProducts = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const [categoriesSnap, productsSnap] = await Promise.all([
        getDocs(collection(db, "categories")).catch(() => null),
        getDocs(collection(db, "products")),
      ]);

      const countMap = new Map<string, number>();
      productsSnap.docs.forEach((pDoc) => {
        const d = pDoc.data();
        const catName = String(d.category || "General").trim();
        const key = catName.toLowerCase();
        countMap.set(key, (countMap.get(key) || 0) + 1);
      });

      const mergedMap = new Map<string, CategoryRow>();

      // Include categories already used by existing products
      countMap.forEach((count, key) => {
        const displayName =
          key.charAt(0).toUpperCase() + key.slice(1);
        mergedMap.set(key, {
          id: `derived-${key}`,
          name: displayName,
          slug: makeSlug(displayName),
          description: "Used in catalog products",
          active: true,
          productCount: count,
          isDerivedOnly: true,
        });
      });

      // Overlay explicit documents from Firestore `categories`
      if (categoriesSnap) {
        categoriesSnap.docs.forEach((cDoc) => {
          const d = cDoc.data();
          const catName = String(d.name || "Category").trim();
          const key = catName.toLowerCase();
          mergedMap.set(key, {
            id: cDoc.id,
            name: catName,
            slug: String(d.slug || makeSlug(catName)),
            description: String(d.description || ""),
            active: d.active !== false,
            productCount: countMap.get(key) || 0,
            isDerivedOnly: false,
          });
        });
      }

      setCategories(Array.from(mergedMap.values()));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load categories."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategoriesAndProducts();
  }, []);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [categories, searchQuery]);

  const handleStartEdit = (cat: CategoryRow) => {
    setStatusMsg("");
    setErrorMsg("");
    if (cat.isDerivedOnly) {
      setEditingId(null);
      setName(cat.name);
      setDescription("");
      setStatusMsg(
        `"${cat.name}" is currently derived from products. Click "Save Category" to create a managed Firestore record.`
      );
      return;
    }
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setName("");
    setDescription("");
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg("Category name is required.");
      return;
    }

    const slug = makeSlug(cleanName);
    setSaving(true);

    try {
      if (editingId) {
        await updateDoc(doc(db, "categories", editingId), {
          name: cleanName,
          slug,
          description: description.trim(),
          updatedAt: serverTimestamp(),
        });
        setStatusMsg(`Updated category "${cleanName}".`);
        setEditingId(null);
      } else {
        await addDoc(collection(db, "categories"), {
          name: cleanName,
          slug,
          description: description.trim(),
          active: true,
          createdAt: serverTimestamp(),
        });
        setStatusMsg(`Added category "${cleanName}".`);
      }

      setName("");
      setDescription("");
      await loadCategoriesAndProducts();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save category."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat: CategoryRow) => {
    setStatusMsg("");
    setErrorMsg("");

    if (cat.isDerivedOnly) {
      setErrorMsg(
        `Save "${cat.name}" as a category first before toggling active status.`
      );
      return;
    }

    try {
      const nextActive = !cat.active;
      await updateDoc(doc(db, "categories", cat.id), {
        active: nextActive,
      });
      setStatusMsg(
        `Marked "${cat.name}" as ${nextActive ? "Active" : "Inactive"}.`
      );
      setCategories((prev) =>
        prev.map((item) =>
          item.id === cat.id ? { ...item, active: nextActive } : item
        )
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update category status."
      );
    }
  };

  const handleDeleteCategory = async (cat: CategoryRow) => {
    setStatusMsg("");
    setErrorMsg("");

    if (cat.isDerivedOnly) {
      setErrorMsg(
        `"${cat.name}" is only inferred from existing products. Reassign those products in Product Management first.`
      );
      return;
    }

    setDeletingId(cat.id);
    try {
      await deleteDoc(doc(db, "categories", cat.id));
      setStatusMsg(`Deleted category "${cat.name}".`);
      if (editingId === cat.id) {
        setEditingId(null);
        setName("");
        setDescription("");
      }
      await loadCategoriesAndProducts();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not delete category."
      );
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Category Management
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Organize storefront categories, check product counts, and toggle category visibility.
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

      {/* Add / Edit Category Form */}
      <form
        onSubmit={handleSaveCategory}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">
            {editingId ? "Edit Category" : "Add Category"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            placeholder="Category Name (e.g., Electronics) *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
          <input
            type="text"
            placeholder="Short description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
              ? "Update Category"
              : "+ Save Category"}
          </button>
        </div>
      </form>

      {/* Search */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search categories by name, slug, or description..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />
      </div>

      {/* Categories Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Categories ({filteredCategories.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading categories...</p>
        ) : filteredCategories.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No categories found. Add your first category above.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 pr-4 font-semibold">Slug</th>
                  <th className="py-2.5 pr-4 font-semibold">Products</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCategories.map((cat) => (
                  <tr key={cat.id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold">{cat.name}</p>
                      {cat.description && (
                        <p className="text-[11px] text-slate-500">
                          {cat.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-slate-500">
                      {cat.slug}
                    </td>
                    <td className="py-3 pr-4 font-semibold">
                      {cat.productCount}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          cat.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {cat.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(cat)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          Edit
                        </button>
                        {!cat.isDerivedOnly && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(cat)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              {cat.active ? "Disable" : "Enable"}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === cat.id}
                              onClick={() => handleDeleteCategory(cat)}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              {deletingId === cat.id ? "..." : "Delete"}
                            </button>
                          </>
                        )}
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