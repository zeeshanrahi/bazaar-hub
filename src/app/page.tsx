"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Product, CartItem } from "@/lib/types";

const CATEGORIES = [
  "All",
  "Electronics",
  "Fashion",
  "Home",
  "Beauty",
  "Sports",
  "General",
] as const;

type SortOption = "featured" | "price-asc" | "price-desc";

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [year, setYear] = useState<number>(2026);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [sortBy, setSortBy] = useState<SortOption>("featured");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>("");

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        let snap;
        try {
          const q = query(collection(db, "products"), orderBy("createdAt", "desc"));
          snap = await getDocs(q);
        } catch {
          snap = await getDocs(collection(db, "products"));
        }

        const list: Product[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title || "Untitled Product"),
            price: Number(d.price) || 0,
            stock: d.stock !== undefined ? Number(d.stock) : 10,
            category: String(d.category || "General"),
            imageUrl: String(d.imageUrl || ""),
            description: String(d.description || ""),
            sellerName: String(d.sellerName || "BazaarHub Verified"),
          };
        });

        setProducts(list);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load products.";
        setErrorMsg(msg);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("bazaarhub_cart");
      if (saved) setCart(JSON.parse(saved));
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("bazaarhub_cart", JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2200);
  };

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast(`Added "${product.title}" to cart`);
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const totalCartPrice = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let list = products.filter((p) => {
      const matchesCategory =
        selectedCategory === "All" ||
        (p.category || "General").toLowerCase() === selectedCategory.toLowerCase();

      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });

    if (sortBy === "price-asc") {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === "price-desc") {
      list = [...list].sort((a, b) => b.price - a.price);
    }

    return list;
  }, [products, selectedCategory, searchQuery, sortBy]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {toastMsg}
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-base font-black text-amber-400">
              B
            </span>
            <div className="leading-tight">
              <span className="block text-lg font-extrabold tracking-tight text-slate-900">
                Bazaar<span className="text-amber-500">Hub</span>
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-widest text-slate-400">
                Fast & Verified
              </span>
            </div>
          </Link>

          <div className="order-3 w-full md:order-2 md:max-w-xl md:flex-1">
            <div className="relative">
              <input
                type="text"
                placeholder="Search products, categories, or brands..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-4 pr-20 text-sm outline-none transition focus:border-slate-900 focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="order-2 flex items-center gap-2.5 md:order-3">
            <Link
              href="/orders"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              My Orders
            </Link>

            <Link
              href="/login"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Login
            </Link>

            <Link
              href="/admin"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Admin
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <span>Cart</span>
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-slate-900">
                {totalCartItems}
              </span>
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
          <div className="relative z-10 max-w-2xl">
            <span className="inline-flex items-center rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-300 ring-1 ring-inset ring-amber-400/40">
              Verified Catalog • Direct Delivery
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Discover Smart Deals on{" "}
              <span className="text-amber-400">BazaarHub</span>
            </h1>
            <p className="mt-3 text-sm text-slate-300 sm:text-base">
              Curated electronics, fashion, home essentials, and more—every item is
              reviewed and published directly by our verified admin team.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#catalog"
                className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
              >
                Shop Now
              </a>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("Electronics");
                  document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                Explore Electronics
              </button>
            </div>
          </div>

          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 right-24 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl" />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { title: "Verified Products", sub: "Admin curated quality" },
            { title: "Fast Dispatch", sub: "Tracked shipping" },
            { title: "Cash on Delivery", sub: "Pay when delivered" },
            { title: "Secure Checkout", sub: "Firebase protected" },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-center shadow-xs"
            >
              <p className="text-xs font-bold text-slate-900 sm:text-sm">{item.title}</p>
              <p className="text-[11px] text-slate-500">{item.sub}</p>
            </div>
          ))}
        </div>
      </section>

      <main id="catalog" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="sort" className="text-xs font-semibold text-slate-500">
              Sort:
            </label>
            <select
              id="sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-slate-900"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div className="mt-6 flex items-baseline justify-between">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            {selectedCategory === "All" ? "All Products" : selectedCategory}
          </h2>
          <span className="text-xs font-medium text-slate-500">
            {loading ? "Loading..." : `${visibleProducts.length} products`}
          </span>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="h-44 rounded-xl bg-slate-200" />
                <div className="mt-3 h-3 w-1/3 rounded bg-slate-200" />
                <div className="mt-2 h-4 w-4/5 rounded bg-slate-200" />
                <div className="mt-3 h-5 w-1/2 rounded bg-slate-200" />
                <div className="mt-4 h-9 w-full rounded-xl bg-slate-200" />
              </div>
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-base font-bold text-slate-900">No products found</p>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing your search filter or add products from the Admin Panel.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("All");
                }}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
              <Link
                href="/admin"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Go to Admin
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {visibleProducts.map((product) => {
              const outOfStock = (product.stock ?? 0) <= 0;
              return (
                <article
                  key={product.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <div className="relative overflow-hidden rounded-xl bg-slate-100">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.title}
                          className="h-44 w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-44 w-full items-center justify-center text-xs font-bold uppercase tracking-wider text-slate-400">
                          No Image
                        </div>
                      )}
                      <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700 backdrop-blur">
                        {product.category || "General"}
                      </span>
                    </div>

                    <h3 className="mt-3 line-clamp-2 text-sm font-bold leading-snug text-slate-900">
                      {product.title}
                    </h3>
                    {product.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                        {product.description}
                      </p>
                    )}

                    <div className="mt-2.5 flex items-baseline justify-between gap-2">
                      <p className="text-lg font-extrabold text-slate-900">
                        ₹{product.price.toLocaleString("en-IN")}
                      </p>
                      <span
                        className={`text-[11px] font-semibold ${
                          outOfStock ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {outOfStock ? "Out of stock" : `${product.stock} left`}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(product)}
                    className="mt-4 w-full rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-amber-400 hover:text-slate-950 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    {outOfStock ? "Unavailable" : "Add to Cart"}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:px-6">
          <p className="font-semibold text-slate-700">
            © {year} BazaarHub. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <a href="#catalog" className="hover:text-slate-900">
              Catalog
            </a>
            <Link href="/orders" className="hover:text-slate-900">
              My Orders
            </Link>
            <Link href="/login" className="hover:text-slate-900">
              Login
            </Link>
            <Link href="/admin" className="hover:text-slate-900">
              Admin Console
            </Link>
          </div>
        </div>
      </footer>

      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setCartOpen(false)}
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs"
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-lg font-bold text-slate-900">
                Your Cart ({totalCartItems})
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <p className="text-sm font-bold text-slate-900">Your cart is empty</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Add products from the catalog to get started.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 p-3"
                    >
                      <div className="flex items-center gap-3">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.title}
                            className="h-14 w-14 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-[10px] font-bold text-slate-400">
                            IMG
                          </div>
                        )}
                        <div>
                          <p className="line-clamp-1 text-sm font-bold text-slate-900">
                            {product.title}
                          </p>
                          <p className="text-xs font-semibold text-slate-600">
                            ₹{product.price.toLocaleString("en-IN")} × {quantity}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeFromCart(product.id)}
                            className="mt-1 text-[11px] font-semibold text-rose-600 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, -1)}
                          className="h-7 w-7 rounded-lg border border-slate-300 text-sm font-bold hover:bg-slate-100"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-xs font-bold">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, 1)}
                          className="h-7 w-7 rounded-lg border border-slate-300 text-sm font-bold hover:bg-slate-100"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-slate-200 p-5">
                <div className="flex items-center justify-between text-base font-bold text-slate-900">
                  <span>Subtotal</span>
                  <span>₹{totalCartPrice.toLocaleString("en-IN")}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Free delivery on orders ₹499 and above.
                </p>
                <Link
                  href="/checkout"
                  onClick={() => setCartOpen(false)}
                  className="mt-4 block w-full rounded-xl bg-slate-900 py-3 text-center text-sm font-bold text-white transition hover:bg-amber-400 hover:text-slate-950"
                >
                  Proceed to Checkout
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}