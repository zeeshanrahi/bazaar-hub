"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { Store, PlusCircle, ArrowLeft, ClipboardList } from "lucide-react";
import Navbar from "@/components/Navbar";
import { auth, db } from "@/lib/firebase";

const CATEGORIES = [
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

const ORDER_STATUSES = [
  "Confirmed",
  "Packed",
  "Shipped",
  "Delivered",
] as const;

interface SellerProduct {
  id: string;
  title: string;
  category: string;
  price: number;
  originalPrice?: number;
  stock: number;
  sellerName: string;
  imageUrl?: string;
}

interface SellerOrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  sellerName?: string;
}

interface SellerOrder {
  id: string;
  status?: string;
  paymentMethod?: string;
  createdAt?: {
    seconds?: number;
  };
  customer?: {
    fullName?: string;
    city?: string;
    pincode?: string;
  };
  items?: SellerOrderItem[];
}

export default function SellerPage() {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Electronics");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [sellerName, setSellerName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [myProducts, setMyProducts] = useState<SellerProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [sellerOrders, setSellerOrders] = useState<SellerOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const fetchSellerData = useCallback(async (uid: string, storeName: string) => {
    setLoadingProducts(true);
    setLoadingOrders(true);

    try {
      const pq = query(
        collection(db, "products"),
        where("sellerId", "==", uid)
      );
      const pSnap = await getDocs(pq);
      const pList: SellerProduct[] = pSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SellerProduct, "id">),
      }));
      setMyProducts(pList);

      const productIds = new Set(pList.map((p) => p.id));
      const normalizedStore = storeName.trim().toLowerCase();

      const oSnap = await getDocs(collection(db, "orders"));
      const matchedOrders: SellerOrder[] = [];

      oSnap.docs.forEach((d) => {
        const data = d.data() as Omit<SellerOrder, "id">;
        const items = Array.isArray(data.items) ? data.items : [];
        const hasSellerItem = items.some(
          (item) =>
            productIds.has(item.productId) ||
            (normalizedStore &&
              (item.sellerName || "").trim().toLowerCase() === normalizedStore)
        );
        if (hasSellerItem) {
          matchedOrders.push({
            id: d.id,
            ...data,
          });
        }
      });

      matchedOrders.sort(
        (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
      );
      setSellerOrders(matchedOrders);
    } catch {
      // Ignore read errors if rules are pending
    } finally {
      setLoadingProducts(false);
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthChecked(true);
      if (user) {
        const defaultName =
          sellerName ||
          user.displayName ||
          user.email?.split("@")[0] ||
          "BazaarHub Seller";
        if (!sellerName) {
          setSellerName(defaultName);
        }
        fetchSellerData(user.uid, defaultName);
      } else {
        setMyProducts([]);
        setSellerOrders([]);
      }
    });
    return () => unsub();
  }, [sellerName, fetchSellerData]);

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);

    if (!currentUser) {
      setErrorMsg("Product add karne ke liye pehle Sign In karein.");
      return;
    }

    const numericPrice = Number(price);
    const numericOriginal = originalPrice
      ? Number(originalPrice)
      : numericPrice;
    const numericStock = Number(stock) || 1;

    if (!numericPrice || numericPrice <= 0) {
      setErrorMsg("Valid selling price (₹) enter karein.");
      return;
    }

    setSubmitting(true);
    try {
      const safeImage =
        imageUrl.trim() ||
        "https://placehold.co/400x400/f3f4f6/111827?text=BazaarHub+Product";
      const activeStoreName = sellerName.trim() || "BazaarHub Seller";

      await addDoc(collection(db, "products"), {
        title: title.trim(),
        category,
        price: numericPrice,
        originalPrice: numericOriginal,
        stock: numericStock,
        sellerId: currentUser.uid,
        sellerName: activeStoreName,
        image: safeImage,
        imageUrl: safeImage,
        description:
          description.trim() ||
          `${title.trim()} available on BazaarHub from ${activeStoreName}.`,
        rating: 4.3,
        reviewsCount: 1,
        createdAt: serverTimestamp(),
      });

      setTitle("");
      setPrice("");
      setOriginalPrice("");
      setStock("10");
      setImageUrl("");
      setDescription("");
      setStatusMsg("Product Firestore mein successfully add ho gaya!");
      await fetchSellerData(currentUser.uid, activeStoreName);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Product add karne mein error aaya.";
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOrderStatusChange = async (
    orderId: string,
    nextStatus: string
  ) => {
    setUpdatingOrderId(orderId);
    try {
      await updateDoc(doc(db, "orders", orderId), {
        status: nextStatus,
      });
      setSellerOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
    } catch {
      // Ignore update errors
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#eaeded] text-gray-900">
      <Navbar />

      <main className="mx-auto max-w-[1350px] px-4 py-6">
        <Link
          href="/products"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#007185] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </Link>

        <div className="mb-5 flex items-center gap-2">
          <Store className="h-6 w-6 text-[#232f3e]" />
          <h1 className="text-2xl font-bold text-gray-900">
            BazaarHub Seller Dashboard
          </h1>
        </div>

        {authChecked && !currentUser ? (
          <div className="rounded-md border border-gray-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">
              Sign In Required for Seller Dashboard
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Products list karne aur orders manage karne ke liye sign in karein.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block rounded-md bg-[#ffd814] px-6 py-2.5 text-sm font-bold text-gray-900 hover:bg-[#f7ca00]"
            >
              Go to Sign In
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Add Product Form */}
              <form
                onSubmit={handleAddProduct}
                className="space-y-4 rounded-md border border-gray-200 bg-white p-6 shadow-sm lg:col-span-7"
              >
                <div className="flex items-center gap-2 border-b border-gray-200 pb-3">
                  <PlusCircle className="h-5 w-5 text-[#007185]" />
                  <h2 className="text-lg font-bold text-gray-900">
                    Add New Product
                  </h2>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700">
                    Product Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Wireless Bluetooth Headphones"
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-gray-700">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#007185]"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700">
                      Seller / Store Name
                    </label>
                    <input
                      type="text"
                      required
                      value={sellerName}
                      onChange={(e) => setSellerName(e.target.value)}
                      placeholder="Your store name"
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700">
                      Selling Price (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="999"
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700">
                      MRP / Original (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(e.target.value)}
                      placeholder="1499"
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700">
                      Stock Qty
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      placeholder="10"
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700">
                    Image URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://example.com/product.jpg"
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Key features, specs, warranty..."
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#007185]"
                  />
                </div>

                {errorMsg && (
                  <p className="rounded bg-red-50 p-2.5 text-xs font-medium text-red-700">
                    {errorMsg}
                  </p>
                )}

                {statusMsg && (
                  <p className="rounded bg-green-50 p-2.5 text-xs font-medium text-green-700">
                    {statusMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-md bg-[#ffd814] py-2.5 text-sm font-bold text-gray-900 transition hover:bg-[#f7ca00] disabled:opacity-50"
                >
                  {submitting ? "Adding Product..." : "Publish Product"}
                </button>
              </form>

              {/* Seller Listed Products */}
              <div className="h-fit rounded-md border border-gray-200 bg-white p-6 shadow-sm lg:col-span-5">
                <h2 className="border-b border-gray-200 pb-3 text-lg font-bold text-gray-900">
                  Your Listed Products ({myProducts.length})
                </h2>

                {loadingProducts ? (
                  <p className="mt-4 text-xs text-gray-500">
                    Loading your products...
                  </p>
                ) : myProducts.length === 0 ? (
                  <p className="mt-4 text-xs text-gray-500">
                    Abhi aapne koi product add nahi kiya hai. Form se naya product add karein.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-gray-200">
                    {myProducts.map((item) => (
                      <div key={item.id} className="py-3 text-xs">
                        <p className="font-bold text-gray-900">{item.title}</p>
                        <p className="mt-0.5 text-gray-600">
                          {item.category} • Stock: {item.stock}
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#007600]">
                          ₹{item.price.toLocaleString("en-IN")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Seller Incoming Orders */}
            <section className="rounded-md border border-gray-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2 border-b border-gray-200 pb-3">
                <ClipboardList className="h-5 w-5 text-[#007185]" />
                <h2 className="text-lg font-bold text-gray-900">
                  Incoming Orders ({sellerOrders.length})
                </h2>
              </div>

              {loadingOrders ? (
                <p className="text-xs text-gray-500">Loading orders...</p>
              ) : sellerOrders.length === 0 ? (
                <p className="text-xs text-gray-500">
                  Abhi aapke products ke liye koi order nahi aaya hai.
                </p>
              ) : (
                <div className="space-y-3">
                  {sellerOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gray-200 p-4 text-xs"
                    >
                      <div>
                        <p className="font-bold text-gray-900">
                          Order #{ord.id} • {ord.paymentMethod || "COD"}
                        </p>
                        <p className="mt-1 text-gray-600">
                          {(ord.items || [])
                            .map((i) => `${i.title} (${i.quantity})`)
                            .join(", ")}
                        </p>
                        {ord.customer?.city && (
                          <p className="mt-0.5 text-gray-500">
                            Customer: {ord.customer.fullName},{" "}
                            {ord.customer.city} {ord.customer.pincode}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="font-semibold text-gray-700">
                          Status:
                        </label>
                        <select
                          disabled={updatingOrderId === ord.id}
                          value={ord.status || "Confirmed"}
                          onChange={(e) =>
                            handleOrderStatusChange(ord.id, e.target.value)
                          }
                          className="rounded border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}