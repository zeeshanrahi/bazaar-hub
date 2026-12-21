"use client";

import Link from "next/link";
import { Heart, ShoppingCart, Trash2, ArrowLeft } from "lucide-react";
import Navbar from "@/components/Navbar";
import { useWishlist } from "@/context/WishlistContext";
import { useCart } from "@/context/CartContext";

export default function WishlistPage() {
  const { wishlist, removeFromWishlist } = useWishlist();
  const { addToCart } = useCart();

  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />

      <main className="mx-auto max-w-[1300px] px-4 py-6">
        <Link
          href="/products"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </Link>

        <div className="mb-4 flex items-center gap-2">
          <Heart className="h-6 w-6 fill-red-500 text-red-500" />
          <h1 className="text-2xl font-bold text-gray-900">
            Your Wishlist ({wishlist.length})
          </h1>
        </div>

        {wishlist.length === 0 ? (
          <div className="rounded-md border border-gray-200 bg-white p-10 text-center shadow-sm">
            <p className="text-base font-bold text-gray-900">
              Aapki wishlist abhi khali hai
            </p>
            <p className="mt-1 text-xs text-gray-600">
              Pasandida products save karne ke liye catalog explore karein.
            </p>
            <Link
              href="/products"
              className="mt-4 inline-block rounded-md bg-[#ffd814] px-5 py-2 text-xs font-bold text-gray-900 hover:bg-[#f7ca00]"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {wishlist.map((item) => {
              const imgSrc = item.imageUrl || item.image;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-md border border-gray-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <Link
                      href={`/product/${item.id}`}
                      className="flex h-44 items-center justify-center rounded bg-gray-50 p-3"
                    >
                      <img
                        src={imgSrc}
                        alt={item.title}
                        className="max-h-full w-full object-contain"
                      />
                    </Link>

                    <Link
                      href={`/product/${item.id}`}
                      className="mt-3 line-clamp-2 text-sm font-semibold text-gray-900 hover:text-[#c45500]"
                    >
                      {item.title}
                    </Link>

                    <p className="mt-1 text-base font-bold text-gray-900">
                      ₹{item.price.toLocaleString("en-IN")}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-gray-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(item, 1);
                        removeFromWishlist(item.id);
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#ffd814] py-2 text-xs font-bold text-gray-900 hover:bg-[#f7ca00]"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      Move to Cart
                    </button>

                    <button
                      type="button"
                      onClick={() => removeFromWishlist(item.id)}
                      aria-label="Remove from wishlist"
                      className="rounded-md border border-gray-300 p-2 text-gray-600 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}