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

interface ProductRow {
  id: string;
  title: string;
  price: number;
  stock: number;
  category: string;
  sellerName: string;
  description: string;
  imageUrl: string;
  featured: boolean;
}

interface ProductFormState {
  title: string;
  price: string;
  stock: string;
  category: string;
  sellerName: string;
  description: string;
  imageUrl: string;
  featured: boolean;
}

const EMPTY_FORM: ProductFormState = {
  title: "",
  price: "",
  stock: "10",
  category: "",
  sellerName: "",
  description: "",
  imageUrl: "",
  featured: false,
};

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadProductsAndCategories = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const [prodSnap, catSnap] = await Promise.all([
        getDocs(collection(db, "products")),
        getDocs(collection(db, "categories")).catch(() => null),
      ]);

      const list: ProductRow[] = prodSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || "Untitled Product"),
          price: Number(data.price) || 0,
          stock: data.stock !== undefined ? Number(data.stock) : 10,
          category: String(data.category || "General"),
          sellerName: String(data.sellerName || ""),
          description: String(data.description || ""),
          imageUrl: String(data.imageUrl || data.image || ""),
          featured: Boolean(data.featured),
        };
      });

      const catSet = new Set<string>();
      if (catSnap) {
        catSnap.docs.forEach((cDoc) => {
          const name = String(cDoc.data().name || cDoc.id).trim();
          if (name) catSet.add(name);
        });
      }
      list.forEach((p) => {
        if (p.category.trim()) catSet.add(p.category.trim());
      });

      setProducts(list);
      setCategories(Array.from(catSet));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load products."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProductsAndCategories();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        categoryFilter === "all"
          ? true
          : p.category.toLowerCase() === categoryFilter.toLowerCase();
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, searchQuery, categoryFilter]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleStartEdit = (prod: ProductRow) => {
    setStatusMsg("");
    setErrorMsg("");
    setEditingId(prod.id);
    setForm({
      title: prod.title,
      price: String(prod.price),
      stock: String(prod.stock),
      category: prod.category,
      sellerName: prod.sellerName,
      description: prod.description,
      imageUrl: prod.imageUrl,
      featured: prod.featured,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const cleanTitle = form.title.trim();
    const numericPrice = Number(form.price);
    const numericStock = Number(form.stock);
    const cleanCategory = form.category.trim() || "General";

    if (!cleanTitle) {
      setErrorMsg("Product title is required.");
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      setErrorMsg("Please enter a valid product price greater than 0.");
      return;
    }
    if (Number.isNaN(numericStock) || numericStock < 0) {
      setErrorMsg("Stock cannot be negative.");
      return;
    }

    const payload = {
      title: cleanTitle,
      price: numericPrice,
      stock: numericStock,
      category: cleanCategory,
      sellerName: form.sellerName.trim(),
      description: form.description.trim(),
      imageUrl: form.imageUrl.trim(),
      image: form.imageUrl.trim(),
      featured: form.featured,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, "products", editingId), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        setStatusMsg(`Updated product "${cleanTitle}".`);
      } else {
        await addDoc(collection(db, "products"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        setStatusMsg(`Added new product "${cleanTitle}" to catalog.`);
      }

      resetForm();
      await loadProductsAndCategories();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save product."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (prod: ProductRow) => {
    setStatusMsg("");
    setErrorMsg("");
    setDeletingId(prod.id);

    try {
      await deleteDoc(doc(db, "products", prod.id));
      setStatusMsg(`Deleted product "${prod.title}".`);
      if (editingId === prod.id) {
        resetForm();
      }
      setProducts((prev) => prev.filter((item) => item.id !== prod.id));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not delete product."
      );
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Product Management
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Create, edit, filter, and manage BazaarHub catalog products and inventory stock.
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
        onSubmit={handleSaveProduct}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">
            {editingId ? "Edit Product" : "Add New Product"}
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
            placeholder="Product Title *"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <input
            type="number"
            required
            min="1"
            step="any"
            placeholder="Price (₹) *"
            value={form.price}
            onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <input
            type="number"
            required
            min="0"
            step="1"
            placeholder="Stock Quantity *"
            value={form.stock}
            onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <input
            type="text"
            list="bazaarhub-category-options"
            placeholder="Category (e.g., Electronics)"
            value={form.category}
            onChange={(e) =>
              setForm((f) => ({ ...f, category: e.target.value }))
            }
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />
          <datalist id="bazaarhub-category-options">
            {categories.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>

          <input
            type="text"
            placeholder="Seller / Storefront Name"
            value={form.sellerName}
            onChange={(e) =>
              setForm((f) => ({ ...f, sellerName: e.target.value }))
            }
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <input
            type="url"
            placeholder="Image URL (https://...)"
            value={form.imageUrl}
            onChange={(e) =>
              setForm((f) => ({ ...f, imageUrl: e.target.value }))
            }
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
          />

          <input
            type="text"
            placeholder="Short Description"
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            className="rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700 sm:col-span-2"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) =>
                setForm((f) => ({ ...f, featured: e.target.checked }))
              }
              className="h-4 w-4 accent-amber-500"
            />
            Mark as Featured Product
          </label>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : editingId
              ? "Update Product"
              : "+ Save Product"}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <input
          type="text"
          placeholder="Search by product title, category, or seller..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-transparent px-3.5 py-2 text-xs outline-none focus:border-amber-500 dark:border-slate-700"
        />

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">
          Products ({filteredProducts.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading products...</p>
        ) : filteredProducts.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No products match your filter. Add a product above to get started.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Product</th>
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 pr-4 font-semibold">Price</th>
                  <th className="py-2.5 pr-4 font-semibold">Stock</th>
                  <th className="py-2.5 pr-4 font-semibold">Seller</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2 font-bold">
                        <span>{p.title}</span>
                        {p.featured && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            Featured
                          </span>
                        )}
                      </div>
                      {p.description && (
                        <p className="line-clamp-1 text-[11px] text-slate-500">
                          {p.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4">{p.category}</td>
                    <td className="py-3 pr-4 font-semibold">
                      ₹{p.price.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          p.stock > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-500">
                      {p.sellerName || "—"}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(p)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === p.id}
                          onClick={() => handleDeleteProduct(p)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          {deletingId === p.id ? "..." : "Delete"}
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