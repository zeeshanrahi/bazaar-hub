"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import type { CartItem } from "@/lib/types";

type PaymentMethod = "COD" | "UPI" | "Card";

export default function CheckoutPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState<boolean>(false);

  // Address form state
  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [address, setAddress] = useState<string>("");
  const [city, setCity] = useState<string>("");
  const [stateName, setStateName] = useState<string>("Bihar");
  const [pincode, setPincode] = useState<string>("");
  const [landmark, setLandmark] = useState<string>("");

  // Payment & promo state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [upiId, setUpiId] = useState<string>("");
  const [promoInput, setPromoInput] = useState<string>("");
  const [appliedPromo, setAppliedPromo] = useState<string>("");
  const [promoMsg, setPromoMsg] = useState<string>("");

  // Order submission state
  const [placingOrder, setPlacingOrder] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [placedOrderId, setPlacedOrderId] = useState<string>("");
  const [placedOrderTotal, setPlacedOrderTotal] = useState<number>(0);

  // Load cart from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("bazaarhub_cart");
      if (saved) {
        setCart(JSON.parse(saved));
      }
    } catch {
      // Ignore storage errors
    } finally {
      setLoaded(true);
    }
  }, []);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const deliveryFee = useMemo(() => {
    if (subtotal === 0) return 0;
    return subtotal >= 499 ? 0 : 49;
  }, [subtotal]);

  const discountAmount = useMemo(() => {
    if (appliedPromo === "BAZAAR10") {
      return Math.round(subtotal * 0.1);
    }
    if (appliedPromo === "WELCOME50" && subtotal >= 200) {
      return 50;
    }
    return 0;
  }, [appliedPromo, subtotal]);

  const grandTotal = useMemo(
    () => Math.max(0, subtotal + deliveryFee - discountAmount),
    [subtotal, deliveryFee, discountAmount]
  );

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoMsg("Please enter a promo code.");
      return;
    }
    if (code === "BAZAAR10") {
      setAppliedPromo("BAZAAR10");
      setPromoMsg("Promo BAZAAR10 applied: 10% off!");
    } else if (code === "WELCOME50") {
      if (subtotal < 200) {
        setPromoMsg("WELCOME50 requires a minimum subtotal of ₹200.");
      } else {
        setAppliedPromo("WELCOME50");
        setPromoMsg("Promo WELCOME50 applied: ₹50 off!");
      }
    } else {
      setAppliedPromo("");
      setPromoMsg("Invalid code. Try BAZAAR10 or WELCOME50.");
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo("");
    setPromoInput("");
    setPromoMsg("");
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (cart.length === 0) {
      setErrorMsg("Your cart is empty.");
      return;
    }

    const cleanPhone = phone.replace(/\D/g, "");
    const cleanPincode = pincode.replace(/\D/g, "");

    if (!fullName.trim() || !address.trim() || !city.trim() || !stateName.trim()) {
      setErrorMsg("Please fill in all required address fields.");
      return;
    }

    if (cleanPhone.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (cleanPincode.length !== 6) {
      setErrorMsg("Please enter a valid 6-digit pincode.");
      return;
    }

    if (paymentMethod === "UPI" && !upiId.includes("@")) {
      setErrorMsg("Please enter a valid UPI ID (example: name@upi).");
      return;
    }

    setPlacingOrder(true);
    try {
      const orderPayload = {
        userId: auth.currentUser?.uid || "guest",
        customerName: fullName.trim(),
        customerPhone: cleanPhone,
        customerEmail: email.trim().toLowerCase() || auth.currentUser?.email || "",
        address: address.trim(),
        landmark: landmark.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pincode: cleanPincode,
        paymentMethod,
        upiId: paymentMethod === "UPI" ? upiId.trim() : "",
        promoCode: appliedPromo || "",
        subtotal,
        deliveryFee,
        discountAmount,
        totalAmount: grandTotal,
        status: "Confirmed",
        items: cart.map((item) => ({
          id: item.product.id,
          title: item.product.title,
          price: item.product.price,
          quantity: item.quantity,
          imageUrl: item.product.imageUrl || "",
        })),
        createdAt: serverTimestamp(),
      };

      const docRef = await addDoc(collection(db, "orders"), orderPayload);

      setPlacedOrderId(docRef.id);
      setPlacedOrderTotal(grandTotal);
      setCart([]);
      try {
        localStorage.removeItem("bazaarhub_cart");
      } catch {
        // Ignore storage errors
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not place order. Please check Firestore rules or login status.";
      setErrorMsg(msg);
    } finally {
      setPlacingOrder(false);
    }
  };

  if (!loaded) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm font-medium text-slate-600 shadow-xs">
          Loading checkout...
        </div>
      </main>
    );
  }

  // Order Confirmation Screen
  if (placedOrderId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-lg rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-700">
            ✓
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
            Order Confirmed!
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Thank you for shopping with BazaarHub. Your order has been placed successfully.
          </p>

          <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-left text-sm">
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Order ID</span>
              <span className="font-bold text-slate-900">#{placedOrderId.slice(0, 10)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Payment Mode</span>
              <span className="font-semibold text-slate-900">{paymentMethod}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 mt-2">
              <span className="font-semibold text-slate-700">Total Amount</span>
              <span className="font-extrabold text-slate-900">
                ₹{placedOrderTotal.toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-amber-400 hover:text-slate-950"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-base font-black text-amber-400">
              B
            </span>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Bazaar<span className="text-amber-500">Hub</span>
            </span>
          </Link>

          <Link
            href="/"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            ← Back to Store
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Secure Checkout
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Complete your delivery details and choose your payment method.
        </p>

        {cart.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-base font-bold text-slate-900">Your cart is empty</p>
            <p className="mt-1 text-sm text-slate-500">
              Add some products from the store before checking out.
            </p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-400 hover:text-slate-950"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* LEFT: Address & Payment */}
            <div className="space-y-6 lg:col-span-7">
              {errorMsg && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                  {errorMsg}
                </div>
              )}

              {/* Delivery Details */}
              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-lg font-bold text-slate-900">1. Delivery Address</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Mobile Number (10 digits) *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Email (Optional)
                    </label>
                    <input
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Street Address / House No. *
                    </label>
                    <textarea
                      rows={2}
                      required
                      placeholder="House no., street, locality..."
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Landmark (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="Near station, temple, etc."
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      City *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Patna"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      State *
                    </label>
                    <input
                      type="text"
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Pincode (6 digits) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      placeholder="800001"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                </div>
              </section>

              {/* Payment Method */}
              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-lg font-bold text-slate-900">2. Payment Method</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {(["COD", "UPI", "Card"] as PaymentMethod[]).map((method) => {
                    const active = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          active
                            ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                            : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                        }`}
                      >
                        <p className="text-sm font-bold">
                          {method === "COD"
                            ? "Cash on Delivery"
                            : method === "UPI"
                            ? "UPI Payment"
                            : "Debit / Credit Card"}
                        </p>
                        <p
                          className={`mt-1 text-[11px] ${
                            active ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          {method === "COD"
                            ? "Pay at your doorstep"
                            : method === "UPI"
                            ? "Instant UPI ID"
                            : "Demo card mode"}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "UPI" && (
                  <div className="mt-4">
                    <label className="block text-xs font-semibold text-slate-700">
                      Enter UPI ID *
                    </label>
                    <input
                      type="text"
                      placeholder="yourname@upi"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                )}

                {paymentMethod === "Card" && (
                  <p className="mt-4 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                    Card payment is in demo mode. Do not enter real card details.
                  </p>
                )}
              </section>
            </div>

            {/* RIGHT: Order Summary */}
            <aside className="lg:col-span-5">
              <div className="sticky top-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-lg font-bold text-slate-900">
                  Order Summary ({cart.reduce((s, i) => s + i.quantity, 0)} items)
                </h2>

                <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                  {cart.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-2.5"
                    >
                      <div className="flex items-center gap-3">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.title}
                            className="h-12 w-12 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-200 text-[10px] font-bold text-slate-500">
                            IMG
                          </div>
                        )}
                        <div>
                          <p className="line-clamp-1 text-xs font-bold text-slate-900">
                            {product.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Qty: {quantity} × ₹{product.price.toLocaleString("en-IN")}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-900">
                        ₹{(product.price * quantity).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Promo Code */}
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <label className="block text-xs font-semibold text-slate-700">
                    Promo Code
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      placeholder="BAZAAR10 or WELCOME50"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs uppercase outline-none focus:border-slate-900"
                    />
                    {appliedPromo ? (
                      <button
                        type="button"
                        onClick={handleRemovePromo}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Apply
                      </button>
                    )}
                  </div>
                  {promoMsg && (
                    <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
                      {promoMsg}
                    </p>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>₹{subtotal.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Fee</span>
                    <span className={deliveryFee === 0 ? "font-semibold text-emerald-700" : ""}>
                      {deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount ({appliedPromo})</span>
                      <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-slate-900">
                    <span>Total Payable</span>
                    <span>₹{grandTotal.toLocaleString("en-IN")}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={placingOrder}
                  className="mt-5 w-full rounded-xl bg-slate-900 py-3.5 text-sm font-bold text-white transition hover:bg-amber-400 hover:text-slate-950 disabled:opacity-50"
                >
                  {placingOrder
                    ? "Placing Order..."
                    : `Place Order • ₹${grandTotal.toLocaleString("en-IN")}`}
                </button>
              </div>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}