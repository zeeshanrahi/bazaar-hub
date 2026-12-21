"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, getDocs } from "firebase/firestore";
import { ArrowRight, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";
import ProductCard from "@/components/ProductCard";
import { db } from "@/lib/firebase";
import { Product, SAMPLE_PRODUCTS } from "@/data/products";

const FEATURED_CATEGORIES = [
  "Electronics",
  "Mobiles",
  "Fashion",
  "Home & Kitchen",
  "Grocery",
  "Beauty",
  "Books",
  "Sports",
];

export default function HomePage() {
  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchProducts = async () => {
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
            originalPrice:
              Number(data.originalPrice) || Number(data.price) || 0,
            rating: ratingVal as Product["rating"],
            reviewsCount: reviewsVal as Product["reviewsCount"],
            image: img,
            imageUrl: img,
            badge: typeof data.badge === "string" ? data.badge : "New Seller",
            sellerName: String(data.sellerName || "BazaarHub Seller"),
            stock: Number(data.stock) || 10,
            description: String(
              data.description || "Available now on BazaarHub."
            ),
          };
        });

        setFirestoreProducts(list);
      } catch {
        // Fallback to SAMPLE_PRODUCTS if Firestore read fails
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProducts();
    return () => {
      active = false;
    };
  }, []);

  const combinedProducts = useMemo(() => {
    const existingIds = new Set(firestoreProducts.map((p) => p.id));
    const fallbackItems = SAMPLE_PRODUCTS.filter((p) => !existingIds.has(p.id));
    return [...firestoreProducts, ...fallbackItems];
  }, [firestoreProducts]);

  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />

      <main className="mx-auto max-w-[1450px] px-4 py-6">
        {/* Top Banner */}
        <section className="mb-6 rounded-md border border-gray-200 bg-gradient-to-r from-[#232f3e] via-[#131921] to-[#232f3e] p-6 text-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 rounded bg-[#febd69] px-2.5 py-0.5 text-xs font-bold text-gray-900">
                <Sparkles className="h-3.5 w-3.5" />
                BazaarHub Marketplace
              </p>
              <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
                Everyday Deals, Verified Sellers & Fast Checkout
              </h1>
              <p className="mt-1.5 text-sm text-gray-200">
                Live Firestore catalog ke saath naye products explore karein ya apna
                store start karein.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#ffd814] px-5 py-2.5 text-sm font-bold text-gray-900 transition hover:bg-[#f7ca00]"
              >
                Browse All Products
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/seller"
                className="rounded-md border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Sell on BazaarHub
              </Link>
            </div>
          </div>

          {/* Quick Category Pills */}
          <div className="mt-5 flex flex-wrap gap-2 border-t border-white/15 pt-4">
            {FEATURED_CATEGORIES.map((category) => (
              <Link
                key={category}
                href={`/products?category=${encodeURIComponent(category)}`}
                className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-gray-100 transition hover:bg-[#febd69] hover:text-gray-900"
              >
                {category}
              </Link>
            ))}
          </div>
        </section>

        {/* Products Grid */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                Featured & Latest Products
              </h2>
              <p className="text-xs text-gray-600">
                {loading
                  ? "Firestore products sync ho rahe hain..."
                  : `${combinedProducts.length} products available`}
              </p>
            </div>

            <Link
              href="/products"
              className="text-xs font-bold text-[#007185] hover:underline"
            >
              View All →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {combinedProducts.slice(0, 8).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}