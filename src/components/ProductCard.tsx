"use client";

import Link from "next/link";
import { useState } from "react";
import { Star, ShoppingCart, Check } from "lucide-react";
import { Product } from "@/data/products";
import { useCart } from "@/context/CartContext";

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart();
  const [added, setAdded] = useState(false);

  const discountPercent =
    product.originalPrice > product.price
      ? Math.round(
          ((product.originalPrice - product.price) / product.originalPrice) *
            100
        )
      : 0;

  const imgSrc = product.imageUrl || product.image;

  const handleAddToCart = () => {
    addToCart(product, 1);
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
    }, 1200);
  };

  return (
    <div className="flex flex-col justify-between rounded-md border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
      <div>
        {/* Product Image */}
        <Link
          href={`/product/${product.id}`}
          className="relative mb-3 flex h-48 w-full items-center justify-center overflow-hidden rounded bg-gray-50 p-2"
        >
          {product.badge && (
            <span className="absolute top-2 left-2 rounded bg-[#232f3e] px-2 py-0.5 text-[10px] font-bold text-white">
              {product.badge}
            </span>
          )}
          <img
            src={imgSrc}
            alt={product.title}
            className="max-h-full max-w-full object-contain transition-transform duration-200 hover:scale-105"
          />
        </Link>

        {/* Category & Seller */}
        <p className="text-[11px] font-medium text-gray-500">
          {product.category} • {product.sellerName}
        </p>

        {/* Product Title */}
        <Link href={`/product/${product.id}`}>
          <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-gray-900 hover:text-[#c7511f]">
            {product.title}
          </h3>
        </Link>

        {/* Rating & Reviews */}
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-0.5 rounded bg-[#007600] px-1.5 py-0.5 text-xs font-bold text-white">
            {product.rating}
            <Star className="h-3 w-3 fill-white" />
          </span>
          <span className="text-xs text-[#007185]">
            ({product.reviewsCount.toLocaleString("en-IN")})
          </span>
        </div>

        {/* Price Section */}
        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className="text-lg font-bold text-gray-900">
            ₹{product.price.toLocaleString("en-IN")}
          </span>
          {product.originalPrice > product.price && (
            <>
              <span className="text-xs text-gray-500 line-through">
                ₹{product.originalPrice.toLocaleString("en-IN")}
              </span>
              <span className="text-xs font-bold text-[#007600]">
                {discountPercent}% off
              </span>
            </>
          )}
        </div>

        <p className="mt-1 text-[11px] text-gray-600">
          FREE delivery on eligible orders
        </p>
      </div>

      {/* Add to Cart Button */}
      <button
        type="button"
        onClick={handleAddToCart}
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-md bg-[#ffd814] py-2 text-xs font-bold text-gray-900 transition hover:bg-[#f7ca00]"
      >
        {added ? (
          <>
            <Check className="h-4 w-4 text-green-800" />
            Added to Cart
          </>
        ) : (
          <>
            <ShoppingCart className="h-4 w-4" />
            Add to Cart
          </>
        )}
      </button>
    </div>
  );
}