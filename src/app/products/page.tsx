"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { collection, getDocs } from "firebase/firestore";
import Navbar from "@/components/Navbar";
import ProductCard from "@/components/ProductCard";
import { db } from "@/lib/firebase";
import { Product, SAMPLE_PRODUCTS } from "@/data/products";

const CATEGORIES = [
  "All",
  "Electronics",
  "Mobiles",
  "Fashion",
  "Grocery",
  "Home & Kitchen",
  "Beauty",
  "Books",
  "Toys",
  "Sports",
  "Furniture",
];

function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const category = searchParams.get("category") || "All";

  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [loadingFirestore, setLoadingFirestore] = useState(true);

  useEffect(() => {
    let active = true;
    const loadProducts = async () => {
      try {
        const snap = await getDocs(collection(db, "products"));
        if (!active) return;

        const sampleRating = SAMPLE_PRODUCTS[0]?.rating;
        const sampleReviews = SAMPLE_PRODUCTS[0]?.reviewsCount;

        const list: Product[] = snap.docs.map((docSnap) => {
          const data = docSnap.data();
          const img =
            typeof data.imageUrl === "string" && data.imageUrl.trim()
              ? data.imageUrl
              : typeof data.image === "string" && data.image.trim()
              ? data.image
              : "https://placehold.co/400x400/f3f4f6/111827?text=BazaarHub";

          const ratingVal =
            typeof sampleRating === "string"
              ? String(data.rating ?? "4.3")
              : Number(data.rating) || 4.3;

          const reviewsVal =
            typeof sampleReviews === "string"
              ? String(data.reviewsCount ?? "1")
              : Number(data.reviewsCount) || 1;

          return {
            id: docSnap.id,
            title: String(data.title || "Untitled Product"),
            category: String(data.category || "Electronics"),
            price: Number(data.price) || 0,
            originalPrice: Number(data.originalPrice) || Number(data.price) || 0,
            rating: ratingVal as Product["rating"],
            reviewsCount: reviewsVal as Product["reviewsCount"],
            image: img,
            imageUrl: img,
            badge: typeof data.badge === "string" ? data.badge : "New Seller",
            sellerName: String(data.sellerName || "BazaarHub Seller"),
            stock: Number(data.stock) || 10,
            description: String(
              data.description || "Added via BazaarHub Seller Portal."
            ),
          };
        });
        setFirestoreProducts(list);
      } catch {
        // Keep static products if Firestore read fails
      } finally {
        if (active) setLoadingFirestore(false);
      }
    };

    loadProducts();
    return () => {
      active = false;
    };
  }, []);

  const allProducts = useMemo(() => {
    const existingIds = new Set(firestoreProducts.map((p) => p.id));
    const fallbackSample = SAMPLE_PRODUCTS.filter((p) => !existingIds.has(p.id));
    return [...firestoreProducts, ...fallbackSample];
  }, [firestoreProducts]);

  const filteredProducts = useMemo(() => {
    return allProducts.filter((product) => {
      const matchesCategory =
        category === "All" ||
        product.category.toLowerCase() === category.toLowerCase();

      const matchesQuery =
        !q ||
        product.title.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.sellerName.toLowerCase().includes(q);

      return matchesCategory && matchesQuery;
    });
  }, [allProducts, q, category]);

  const handleCategoryChange = (newCat: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (newCat !== "All") params.set("category", newCat);
    const qs = params.toString();
    router.push(qs ? `/products?${qs}` : "/products");
  };

  return (
    <main className="mx-auto max-w-[1450px] px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            {category === "All" ? "All Products" : category}
          </h1>
          <p className="text-xs text-gray-600">
            {q ? `Search results for "${q}" • ` : ""}
            {filteredProducts.length}{" "}
            {filteredProducts.length === 1 ? "product" : "products"} found
            {loadingFirestore ? " (syncing seller items...)" : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-[#232f3e] text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="rounded-md border border-gray-200 bg-white p-10 text-center shadow-sm">
          <p className="text-base font-bold text-gray-900">
            Koi matching product nahi mila
          </p>
          <p className="mt-1 text-xs text-gray-600">
            Kisi aur keyword ya "All" category ke saath try karein.
          </p>
          <button
            type="button"
            onClick={() => router.push("/products")}
            className="mt-4 rounded-md bg-[#ffd814] px-5 py-2 text-xs font-bold text-gray-900 hover:bg-[#f7ca00]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
}

export default function ProductsPage() {
  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />
      <Suspense
        fallback={
          <main className="mx-auto max-w-[1450px] px-4 py-10">
            <div className="rounded-md border border-gray-200 bg-white p-8 text-center text-sm text-gray-600 shadow-sm">
              Loading products...
            </div>
          </main>
        }
      >
        <ProductsContent />
      </Suspense>
    </div>
  );
}