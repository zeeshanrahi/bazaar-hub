"use client";

import Link from "next/link";
import Navbar from "@/components/Navbar";
import { useCart } from "@/context/CartContext";
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft } from "lucide-react";

export default function CartPage() {
  const {
    items,
    totalItems,
    subtotal,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart();

  const deliveryFee = subtotal === 0 || subtotal >= 499 ? 0 : 49;
  const grandTotal = subtotal + deliveryFee;

  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />

      <main className="mx-auto max-w-[1400px] px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Continue Shopping
          </Link>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-semibold text-red-600 hover:underline"
            >
              Clear Cart
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="rounded-md border border-gray-200 bg-white p-10 text-center shadow-sm">
            <ShoppingBag className="mx-auto h-12 w-12 text-gray-400" />
            <h1 className="mt-3 text-xl font-bold text-gray-900">
              Your BazaarHub Cart is empty
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Abhi cart mein koi item nahi hai. Products explore karke cart mein add karein.
            </p>
            <Link
              href="/products"
              className="mt-5 inline-block rounded-md bg-[#ffd814] px-6 py-2.5 text-sm font-bold text-gray-900 transition hover:bg-[#f7ca00]"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Cart Items List */}
            <div className="rounded-md border border-gray-200 bg-white p-5 shadow-sm lg:col-span-8">
              <div className="flex items-baseline justify-between border-b border-gray-200 pb-3">
                <h1 className="text-2xl font-bold text-gray-900">
                  Shopping Cart
                </h1>
                <span className="text-xs text-gray-500">
                  {totalItems} {totalItems === 1 ? "item" : "items"}
                </span>
              </div>

              <div className="divide-y divide-gray-200">
                {items.map(({ product, quantity }) => {
                  const imgSrc = product.imageUrl || product.image;
                  return (
                    <div
                      key={product.id}
                      className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-4">
                        <Link
                          href={`/product/${product.id}`}
                          className="h-24 w-24 shrink-0 overflow-hidden rounded border border-gray-200 bg-gray-50 p-1"
                        >
                          <img
                            src={imgSrc}
                            alt={product.title}
                            className="h-full w-full object-contain"
                          />
                        </Link>

                        <div>
                          <Link
                            href={`/product/${product.id}`}
                            className="line-clamp-2 text-sm font-semibold text-gray-900 hover:text-[#c7511f]"
                          >
                            {product.title}
                          </Link>
                          <p className="mt-1 text-xs font-medium text-green-700">
                            In Stock
                          </p>
                          <p className="mt-0.5 text-xs text-gray-500">
                            Sold by {product.sellerName}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            {/* Quantity Controls */}
                            <div className="inline-flex items-center rounded-md border border-gray-300 bg-gray-50">
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(product.id, quantity - 1)
                                }
                                aria-label="Decrease quantity"
                                className="px-2.5 py-1.5 text-gray-700 hover:bg-gray-200"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="px-3 text-xs font-bold text-gray-900">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(product.id, quantity + 1)
                                }
                                aria-label="Increase quantity"
                                className="px-2.5 py-1.5 text-gray-700 hover:bg-gray-200"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(product.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#007185] hover:underline"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="text-base font-bold text-gray-900">
                          ₹
                          {(product.price * quantity).toLocaleString("en-IN")}
                        </p>
                        <p className="text-[11px] text-gray-500">
                          ₹{product.price.toLocaleString("en-IN")} each
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-gray-200 pt-4 text-right">
                <p className="text-base font-medium text-gray-900">
                  Subtotal ({totalItems} {totalItems === 1 ? "item" : "items"}):{" "}
                  <span className="font-bold">
                    ₹{subtotal.toLocaleString("en-IN")}
                  </span>
                </p>
              </div>
            </div>

            {/* Order Summary Box */}
            <div className="h-fit rounded-md border border-gray-200 bg-white p-5 shadow-sm lg:col-span-4">
              <p className="text-xs font-medium text-green-700">
                {subtotal >= 499
                  ? "✓ Your order qualifies for FREE Delivery."
                  : "Add items worth ₹499+ for FREE Delivery."}
              </p>

              <div className="mt-3 space-y-2 border-t border-gray-200 pt-3 text-sm">
                <div className="flex justify-between text-gray-700">
                  <span>Items ({totalItems}):</span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-gray-700">
                  <span>Delivery:</span>
                  <span>
                    {deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}
                  </span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-[#b12704]">
                  <span>Order Total:</span>
                  <span>₹{grandTotal.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="mt-5 block w-full rounded-md bg-[#ffd814] py-2.5 text-center text-sm font-bold text-gray-900 transition hover:bg-[#f7ca00]"
              >
                Proceed to Checkout
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}