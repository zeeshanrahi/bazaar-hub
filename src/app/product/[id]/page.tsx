"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import {
  ArrowLeft,
  Heart,
  ShoppingCart,
  Star,
  Store,
  MessageSquarePlus,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useStoreExtras } from "@/context/StoreExtrasContext";
import { db } from "@/lib/firebase";
import { Product, SAMPLE_PRODUCTS } from "@/data/products";

function ProductDetailInner() {
  const params = useParams<{ id: string }>();
  const productId = decodeURIComponent(params?.id || "");

  const { addToCart } = useCart();
  const { toggleWishlist, isWishlisted } = useWishlist();
  const { getReviewsForProduct, addReview } = useStoreExtras();

  const [firestoreProduct, setFirestoreProduct] = useState<Product | null>(null);
  const [firestoreList, setFirestoreList] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [addedBanner, setAddedBanner] = useState(false);

  const [reviewerName, setReviewerName] = useState("");
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState("");

  useEffect(() => {
    let active = true;
    const loadDetail = async () => {
      try {
        const sampleRating = SAMPLE_PRODUCTS[0]?.rating;
        const sampleReviews = SAMPLE_PRODUCTS[0]?.reviewsCount;

        const mapDoc = (id: string, data: Record<string, unknown>): Product => {
          const img =
            typeof data.imageUrl === "string" && data.imageUrl.trim()
              ? data.imageUrl
              : typeof data.image === "string" && data.image.trim()
              ? data.image
              : "https://placehold.co/500x500/f3f4f6/111827?text=BazaarHub";

          const ratingVal =
            typeof sampleRating === "string"
              ? String(data.rating ?? "4.3")
              : Number(data.rating) || 4.3;

          const reviewsVal =
            typeof sampleReviews === "string"
              ? String(data.reviewsCount ?? "1")
              : Number(data.reviewsCount) || 1;

          return {
            id,
            title: String(data.title || "Untitled Product"),
            category: String(data.category || "Electronics"),
            price: Number(data.price) || 0,
            originalPrice:
              Number(data.originalPrice) || Number(data.price) || 0,
            rating: ratingVal as Product["rating"],
            reviewsCount: reviewsVal as Product["reviewsCount"],
            image: img,
            imageUrl: img,
            badge: typeof data.badge === "string" ? data.badge : "Featured",
            sellerName: String(data.sellerName || "BazaarHub Seller"),
            stock: Number(data.stock) || 10,
            description: String(
              data.description || "Quality product listed on BazaarHub."
            ),
          };
        };

        if (productId) {
          const directSnap = await getDoc(doc(db, "products", productId));
          if (active && directSnap.exists()) {
            setFirestoreProduct(
              mapDoc(
                directSnap.id,
                (directSnap.data() || {}) as Record<string, unknown>
              )
            );
          }
        }

        const allSnap = await getDocs(collection(db, "products"));
        if (active) {
          const mapped = allSnap.docs.map((d) =>
            mapDoc(d.id, (d.data() || {}) as Record<string, unknown>)
          );
          setFirestoreList(mapped);
        }
      } catch {
        // Fallback to SAMPLE_PRODUCTS
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDetail();
    return () => {
      active = false;
    };
  }, [productId]);

  const product = useMemo(() => {
    if (firestoreProduct) return firestoreProduct;
    const fromFs = firestoreList.find((p) => p.id === productId);
    if (fromFs) return fromFs;
    return (
      SAMPLE_PRODUCTS.find((p) => p.id === productId) ||
      SAMPLE_PRODUCTS[0] ||
      null
    );
  }, [firestoreProduct, firestoreList, productId]);

  const productReviews = useMemo(() => {
    if (!product) return [];
    return getReviewsForProduct(product.id);
  }, [product, getReviewsForProduct]);

  const handleAddToCart = () => {
    if (!product) return;
    addToCart(product, qty);
    setAddedBanner(true);
    setTimeout(() => setAddedBanner(false), 2000);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !commentInput.trim()) return;
    addReview(product.id, reviewerName, ratingInput, commentInput);
    setCommentInput("");
    setRatingInput(5);
  };

  if (loading && !product) {
    return (
      <main className="mx-auto max-w-[1250px] px-4 py-10">
        <div className="rounded-md border border-gray-200 bg-white p-8 text-center text-sm text-gray-600 shadow-sm">
          Loading product details...
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="mx-auto max-w-[1250px] px-4 py-10">
        <div className="rounded-md border border-gray-200 bg-white p-8 text-center shadow-sm">
          <p className="text-base font-bold text-gray-900">Product nahi mila</p>
          <Link
            href="/products"
            className="mt-4 inline-block rounded-md bg-[#ffd814] px-5 py-2 text-xs font-bold text-gray-900 hover:bg-[#f7ca00]"
          >
            Back to Products
          </Link>
        </div>
      </main>
    );
  }

  const wishlisted = isWishlisted(product.id);
  const imgSrc = product.imageUrl || product.image;
  const discountPct =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(
          ((product.originalPrice - product.price) / product.originalPrice) * 100
        )
      : 0;

  return (
    <main className="mx-auto max-w-[1250px] px-4 py-6">
      <Link
        href="/products"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Products
      </Link>

      <div className="grid grid-cols-1 gap-6 rounded-md border border-gray-200 bg-white p-6 shadow-sm md:grid-cols-12">
        {/* Image */}
        <div className="flex items-center justify-center rounded-md bg-gray-50 p-6 md:col-span-5">
          <img
            src={imgSrc}
            alt={product.title}
            className="max-h-96 w-full object-contain"
          />
        </div>

        {/* Info */}
        <div className="space-y-4 md:col-span-7">
          <div>
            <span className="rounded bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700">
              {product.category}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-gray-900">
              {product.title}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-gray-600">
              <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                {product.rating}
              </span>
              <span>
                ({Number(product.reviewsCount || 0) + productReviews.length}{" "}
                reviews)
              </span>
              <span className="inline-flex items-center gap-1">
                <Store className="h-3.5 w-3.5 text-gray-500" />
                Sold by <strong>{product.sellerName}</strong>
              </span>
            </div>
          </div>

          <div className="border-y border-gray-200 py-3">
            <div className="flex items-baseline gap-2.5">
              {discountPct > 0 && (
                <span className="text-lg font-semibold text-[#cc0c39]">
                  -{discountPct}%
                </span>
              )}
              <span className="text-2xl font-bold text-gray-900">
                ₹{product.price.toLocaleString("en-IN")}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-gray-500 line-through">
                  M.R.P.: ₹{product.originalPrice.toLocaleString("en-IN")}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs font-semibold text-[#007600]">
              {product.stock > 0
                ? `In Stock (${product.stock} available)`
                : "Out of Stock"}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-gray-700">
            {product.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <label className="text-xs font-bold text-gray-700">Qty:</label>
            <select
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleAddToCart}
              className="inline-flex items-center gap-2 rounded-md bg-[#ffd814] px-6 py-2.5 text-sm font-bold text-gray-900 hover:bg-[#f7ca00]"
            >
              <ShoppingCart className="h-4 w-4" />
              Add to Cart
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-4 py-2.5 text-xs font-bold transition ${
                wishlisted
                  ? "border-red-300 bg-red-50 text-red-700"
                  : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50"
              }`}
            >
              <Heart
                className={`h-4 w-4 ${
                  wishlisted ? "fill-red-600 text-red-600" : ""
                }`}
              />
              {wishlisted ? "Wishlisted" : "Wishlist"}
            </button>
          </div>

          {addedBanner && (
            <p className="rounded bg-green-50 p-2.5 text-xs font-semibold text-green-700">
              Product cart mein add ho gaya!{" "}
              <Link href="/cart" className="underline">
                View Cart
              </Link>
            </p>
          )}
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-6 grid grid-cols-1 gap-6 rounded-md border border-gray-200 bg-white p-6 shadow-sm md:grid-cols-12">
        <form
          onSubmit={handleReviewSubmit}
          className="space-y-3 md:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-gray-200 pb-2.5">
            <MessageSquarePlus className="h-5 w-5 text-[#007185]" />
            <h2 className="text-base font-bold text-gray-900">
              Write a Review
            </h2>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700">
              Your Name
            </label>
            <input
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="e.g., Rahul Kumar"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700">
              Rating
            </label>
            <select
              value={ratingInput}
              onChange={(e) => setRatingInput(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#007185]"
            >
              <option value={5}>5 Stars — Excellent</option>
              <option value={4}>4 Stars — Good</option>
              <option value={3}>3 Stars — Average</option>
              <option value={2}>2 Stars — Below Average</option>
              <option value={1}>1 Star — Poor</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700">
              Review Comment
            </label>
            <textarea
              rows={3}
              required
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Product quality aur delivery kaisi lagi?"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-md bg-[#232f3e] py-2 text-xs font-bold text-white hover:bg-[#37475a]"
          >
            Submit Review
          </button>
        </form>

        <div className="md:col-span-7">
          <h2 className="border-b border-gray-200 pb-2.5 text-base font-bold text-gray-900">
            Customer Reviews ({productReviews.length})
          </h2>

          {productReviews.length === 0 ? (
            <p className="mt-4 text-xs text-gray-500">
              Is product ke liye abhi koi naya review nahi hai. Pehla review aap likhein!
            </p>
          ) : (
            <div className="mt-3 divide-y divide-gray-200">
              {productReviews.map((rev) => (
                <div key={rev.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">
                      {rev.author} • {rev.rating}★
                    </span>
                    <span className="text-gray-400">{rev.createdAt}</span>
                  </div>
                  <p className="mt-1 text-sm text-gray-700">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default function ProductDetailPage() {
  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />
      <Suspense
        fallback={
          <main className="mx-auto max-w-[1250px] px-4 py-10">
            <div className="rounded-md border border-gray-200 bg-white p-8 text-center text-sm text-gray-600 shadow-sm">
              Loading product...
            </div>
          </main>
        }
      >
        <ProductDetailInner />
      </Suspense>
    </div>
  );
}