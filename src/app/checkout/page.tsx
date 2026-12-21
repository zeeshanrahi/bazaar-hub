"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import {
  MapPin,
  Plus,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  Banknote,
  Tag,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { useCart } from "@/context/CartContext";
import { useStoreExtras } from "@/context/StoreExtrasContext";
import { auth, db } from "@/lib/firebase";

interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
}

type PaymentOption = "COD" | "RAZORPAY";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.getElementById("razorpay-checkout-js");
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.id = "razorpay-checkout-js";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotal, clearCart } = useCart();
  const {
    appliedCoupon,
    applyCouponCode,
    clearCoupon,
    addNotification,
  } = useStoreExtras();

  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [showNewAddressForm, setShowNewAddressForm] = useState(true);
  const [saveForFuture, setSaveForFuture] = useState(true);

  const [label, setLabel] = useState("Home");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("Bihar");
  const [pincode, setPincode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentOption>("COD");

  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  const [placingOrder, setPlacingOrder] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const discountAmount = appliedCoupon
    ? Math.min(subtotal, appliedCoupon.discount)
    : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const deliveryFee =
    discountedSubtotal === 0 || discountedSubtotal >= 499 ? 0 : 49;
  const totalAmount = discountedSubtotal + deliveryFee;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthChecked(true);

      if (!user) {
        setSavedAddresses([]);
        setShowNewAddressForm(true);
        return;
      }

      setFullName((prev) => prev || user.displayName || "");

      try {
        const snap = await getDocs(
          collection(db, "users", user.uid, "addresses")
        );
        const list: SavedAddress[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SavedAddress, "id">),
        }));
        setSavedAddresses(list);

        if (list.length > 0) {
          const first = list[0];
          setSelectedAddressId(first.id);
          setFullName(first.fullName);
          setPhone(first.phone);
          setAddressLine(first.addressLine);
          setCity(first.city);
          setStateName(first.state);
          setPincode(first.pincode);
          setShowNewAddressForm(false);
        } else {
          setShowNewAddressForm(true);
        }
      } catch {
        setShowNewAddressForm(true);
      }
    });

    return () => unsub();
  }, []);

  const handleSelectAddress = (addr: SavedAddress) => {
    setSelectedAddressId(addr.id);
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setAddressLine(addr.addressLine);
    setCity(addr.city);
    setStateName(addr.state);
    setPincode(addr.pincode);
    setShowNewAddressForm(false);
  };

  const handleApplyCoupon = () => {
    const res = applyCouponCode(couponInput, subtotal);
    setCouponMsg(res.message);
  };

  const persistOrder = async (paymentId: string) => {
    if (!currentUser) return;

    if (saveForFuture) {
      const isDuplicate = savedAddresses.some(
        (a) =>
          a.addressLine.trim().toLowerCase() ===
            addressLine.trim().toLowerCase() &&
          a.pincode.trim() === pincode.trim()
      );
      if (!isDuplicate) {
        await addDoc(collection(db, "users", currentUser.uid, "addresses"), {
          label: label.trim() || "Home",
          fullName: fullName.trim(),
          phone: phone.trim(),
          addressLine: addressLine.trim(),
          city: city.trim(),
          state: stateName.trim() || "Bihar",
          pincode: pincode.trim(),
          createdAt: serverTimestamp(),
        });
      }
    }

    await addDoc(collection(db, "orders"), {
      userId: currentUser.uid,
      userEmail: currentUser.email || "",
      items: items.map((entry) => ({
        productId: entry.product.id,
        title: entry.product.title,
        price: entry.product.price,
        quantity: entry.quantity,
        sellerName: entry.product.sellerName,
      })),
      subtotal,
      couponCode: appliedCoupon?.code || null,
      discountAmount,
      deliveryFee,
      totalAmount,
      paymentMethod,
      paymentId,
      status: paymentMethod === "RAZORPAY" ? "Paid (Razorpay)" : "Placed",
      customer: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        addressLine: addressLine.trim(),
        city: city.trim(),
        state: stateName.trim() || "Bihar",
        pincode: pincode.trim(),
      },
      createdAt: serverTimestamp(),
    });

    addNotification(
      "Order Placed",
      `₹${totalAmount.toLocaleString("en-IN")} ka order (${paymentMethod}) place ho gaya.`
    );
    clearCoupon();
    clearCart();
    router.push("/orders");
  };

  const triggerRazorpayCheckout = async (): Promise<string | null> => {
    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const loaded = await loadRazorpayScript();

    if (keyId && loaded && window.Razorpay) {
      return new Promise((resolve) => {
        const rzp = new window.Razorpay!({
          key: keyId,
          amount: Math.max(100, Math.round(totalAmount * 100)),
          currency: "INR",
          name: "BazaarHub",
          description: "Marketplace Order Payment",
          prefill: {
            name: fullName.trim(),
            email: currentUser?.email || "",
            contact: phone.trim(),
          },
          theme: {
            color: "#232f3e",
          },
          handler: (response: { razorpay_payment_id?: string }) => {
            resolve(response.razorpay_payment_id || `rzp_${Date.now()}`);
          },
          modal: {
            ondismiss: () => {
              resolve(null);
            },
          },
        });
        rzp.open();
      });
    }

    return `rzp_sim_${Date.now()}`;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!currentUser) {
      setErrorMsg("Order place karne ke liye pehle Sign In karein.");
      return;
    }

    if (items.length === 0) {
      setErrorMsg("Aapka cart khali hai.");
      return;
    }

    if (
      !fullName.trim() ||
      !phone.trim() ||
      !addressLine.trim() ||
      !city.trim() ||
      !pincode.trim()
    ) {
      setErrorMsg("Kripya delivery address ki sabhi details bharein.");
      return;
    }

    setPlacingOrder(true);
    try {
      let paymentRef = `cod_${Date.now()}`;

      if (paymentMethod === "RAZORPAY") {
        const rzpId = await triggerRazorpayCheckout();
        if (!rzpId) {
          setErrorMsg("Razorpay payment cancel ya complete nahi hua.");
          setPlacingOrder(false);
          return;
        }
        paymentRef = rzpId;
      }

      await persistOrder(paymentRef);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Order place karne mein error aaya.";
      setErrorMsg(msg);
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />

      <main className="mx-auto max-w-[1250px] px-4 py-6">
        <Link
          href="/cart"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Cart
        </Link>

        <h1 className="mb-5 text-2xl font-bold text-gray-900">
          Checkout & Payment
        </h1>

        {authChecked && !currentUser ? (
          <div className="rounded-md border border-gray-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm text-gray-700">
              Checkout aur saved addresses ke liye pehle Sign In karein.
            </p>
            <Link
              href="/login"
              className="mt-4 inline-block rounded-md bg-[#ffd814] px-6 py-2 text-sm font-bold text-gray-900 hover:bg-[#f7ca00]"
            >
              Sign In
            </Link>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-md border border-gray-200 bg-white p-8 text-center shadow-sm">
            <p className="text-base font-bold text-gray-900">
              Aapke cart mein koi item nahi hai
            </p>
            <Link
              href="/products"
              className="mt-4 inline-block rounded-md bg-[#ffd814] px-5 py-2 text-xs font-bold text-gray-900 hover:bg-[#f7ca00]"
            >
              Continue Shopping
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Address & Payment */}
            <form
              onSubmit={handlePlaceOrder}
              className="space-y-5 rounded-md border border-gray-200 bg-white p-6 shadow-sm lg:col-span-8"
            >
              {/* Saved Addresses */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-5 w-5 text-[#007185]" />
                    <h2 className="text-base font-bold text-gray-900">
                      Saved Addresses ({savedAddresses.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewAddressForm((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded border border-gray-300 px-3 py-1 text-xs font-semibold text-gray-800 hover:bg-gray-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {showNewAddressForm ? "Hide Form" : "New Address"}
                  </button>
                </div>

                {savedAddresses.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {savedAddresses.map((addr) => {
                      const active =
                        !showNewAddressForm && selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => handleSelectAddress(addr)}
                          className={`rounded-md border p-3 text-left transition ${
                            active
                              ? "border-[#007185] bg-[#f0f8fa]"
                              : "border-gray-200 bg-white hover:border-gray-300"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-800">
                              {addr.label}
                            </span>
                            {active && (
                              <CheckCircle2 className="h-4 w-4 text-[#007185]" />
                            )}
                          </div>
                          <p className="mt-1.5 text-xs font-bold text-gray-900">
                            {addr.fullName} • {addr.phone}
                          </p>
                          <p className="mt-0.5 text-xs text-gray-600">
                            {addr.addressLine}, {addr.city}, {addr.state} -{" "}
                            {addr.pincode}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Address Form */}
              {showNewAddressForm && (
                <div className="space-y-3 border-t border-gray-200 pt-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700">
                        Label
                      </label>
                      <input
                        type="text"
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        placeholder="Home / Office"
                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Recipient name"
                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700">
                      Street / House / Landmark
                    </label>
                    <input
                      type="text"
                      required
                      value={addressLine}
                      onChange={(e) => setAddressLine(e.target.value)}
                      placeholder="House no., street, locality"
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700">
                        City
                      </label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="City"
                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700">
                        State
                      </label>
                      <input
                        type="text"
                        required
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700">
                        Pincode
                      </label>
                      <input
                        type="text"
                        required
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        placeholder="800001"
                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 pt-1 text-xs font-medium text-gray-700">
                    <input
                      type="checkbox"
                      checked={saveForFuture}
                      onChange={(e) => setSaveForFuture(e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    Save this address for future orders
                  </label>
                </div>
              )}

              {/* Payment Method */}
              <div className="space-y-2.5 border-t border-gray-200 pt-4">
                <h2 className="text-base font-bold text-gray-900">
                  Select Payment Method
                </h2>

                <label className="flex cursor-pointer items-center justify-between rounded-md border border-gray-200 p-3 text-xs font-semibold text-gray-800 hover:bg-gray-50">
                  <span className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === "COD"}
                      onChange={() => setPaymentMethod("COD")}
                    />
                    <Banknote className="h-4 w-4 text-green-700" />
                    Cash on Delivery (COD)
                  </span>
                  <span className="text-[11px] text-gray-500">
                    Pay at doorstep
                  </span>
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded-md border border-gray-200 p-3 text-xs font-semibold text-gray-800 hover:bg-gray-50">
                  <span className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === "RAZORPAY"}
                      onChange={() => setPaymentMethod("RAZORPAY")}
                    />
                    <CreditCard className="h-4 w-4 text-[#007185]" />
                    Razorpay (UPI / Card / NetBanking)
                  </span>
                  <span className="text-[11px] text-gray-500">
                    Instant confirmation
                  </span>
                </label>
              </div>

              {errorMsg && (
                <p className="rounded bg-red-50 p-2.5 text-xs font-medium text-red-700">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={placingOrder}
                className="w-full rounded-md bg-[#ffd814] py-3 text-sm font-bold text-gray-900 transition hover:bg-[#f7ca00] disabled:opacity-50"
              >
                {placingOrder
                  ? "Processing..."
                  : paymentMethod === "RAZORPAY"
                  ? `Pay with Razorpay • ₹${totalAmount.toLocaleString("en-IN")}`
                  : `Place COD Order • ₹${totalAmount.toLocaleString("en-IN")}`}
              </button>
            </form>

            {/* Right: Coupon + Order Summary */}
            <div className="h-fit space-y-4 rounded-md border border-gray-200 bg-white p-5 shadow-sm lg:col-span-4">
              {/* Coupon Box */}
              <div className="border-b border-gray-200 pb-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-gray-900">
                  <Tag className="h-4 w-4 text-[#007185]" />
                  Apply Coupon (BAZAAR10 / FIRST200)
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter code"
                    className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-xs uppercase outline-none focus:border-[#007185]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="rounded bg-[#232f3e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#37475a]"
                  >
                    Apply
                  </button>
                </div>

                {couponMsg && (
                  <p className="mt-1.5 text-[11px] font-medium text-[#007185]">
                    {couponMsg}
                  </p>
                )}

                {appliedCoupon && (
                  <div className="mt-2 flex items-center justify-between rounded bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green-800">
                    <span>{appliedCoupon.code} active</span>
                    <button
                      type="button"
                      onClick={() => {
                        clearCoupon();
                        setCouponMsg(null);
                      }}
                      className="underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <h2 className="border-b border-gray-200 pb-2 text-base font-bold text-gray-900">
                Order Summary ({items.length})
              </h2>

              <div className="max-h-52 space-y-2.5 overflow-y-auto">
                {items.map((entry) => (
                  <div
                    key={entry.product.id}
                    className="flex items-start justify-between gap-2 text-xs"
                  >
                    <span className="line-clamp-2 text-gray-800">
                      {entry.product.title} × {entry.quantity}
                    </span>
                    <span className="shrink-0 font-bold text-gray-900">
                      ₹
                      {(entry.product.price * entry.quantity).toLocaleString(
                        "en-IN"
                      )}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 border-t border-gray-200 pt-3 text-xs">
                <div className="flex justify-between text-gray-600">
                  <span>Items Subtotal</span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between font-semibold text-green-700">
                    <span>Coupon Discount</span>
                    <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600">
                  <span>Delivery</span>
                  <span>
                    {deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}
                  </span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-gray-900">
                  <span>Order Total</span>
                  <span>₹{totalAmount.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded bg-gray-50 p-2.5 text-[11px] text-gray-600">
                <ShieldCheck className="h-4 w-4 shrink-0 text-green-700" />
                Supports Cash on Delivery & Razorpay checkout.
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}