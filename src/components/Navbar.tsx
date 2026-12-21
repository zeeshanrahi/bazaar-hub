"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, User as FirebaseUser } from "firebase/auth";
import {
  Search,
  ShoppingCart,
  Heart,
  User,
  MapPin,
  Menu,
  Store,
  LogOut,
} from "lucide-react";
import { auth } from "@/lib/firebase";
import { useCart } from "@/context/CartContext";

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

export default function Navbar() {
  const router = useRouter();
  const { totalItems } = useCart();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) {
      params.set("q", searchQuery.trim());
    }
    if (selectedCategory !== "All") {
      params.set("category", selectedCategory);
    }
    const queryString = params.toString();
    router.push(queryString ? `/products?${queryString}` : "/products");
  };

  const handleSignOut = async () => {
    await signOut(auth);
    router.push("/");
  };

  const displayName =
    currentUser?.displayName ||
    currentUser?.email?.split("@")[0] ||
    "Account";

  return (
    <header className="sticky top-0 z-50 w-full shadow-md">
      {/* Main Top Bar */}
      <div className="bg-[#131921] text-white">
        <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-4 py-2.5">
          {/* Brand Logo */}
          <Link
            href="/"
            className="flex items-center gap-1 rounded border border-transparent px-2 py-1 hover:border-white"
          >
            <span className="text-xl font-extrabold tracking-tight text-white">
              Bazaar<span className="text-[#febd69]">Hub</span>
            </span>
          </Link>

          {/* Delivery Location (hidden on small mobile) */}
          <div className="hidden items-center gap-1 rounded border border-transparent px-2 py-1 text-xs hover:border-white md:flex">
            <MapPin className="h-4 w-4 text-gray-300" />
            <div className="leading-tight">
              <p className="text-[11px] text-gray-300">Deliver to</p>
              <p className="font-bold text-white">India</p>
            </div>
          </div>

          {/* Search Bar */}
          <form
            onSubmit={handleSearch}
            className="flex flex-1 items-center overflow-hidden rounded-md bg-white focus-within:ring-2 focus-within:ring-[#f3a847]"
          >
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Select category"
              className="hidden h-10 border-r border-gray-300 bg-gray-100 px-2 text-xs text-gray-700 outline-none sm:block"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search BazaarHub for mobiles, fashion, electronics..."
              className="h-10 w-full px-3 text-sm text-gray-900 outline-none"
            />
            <button
              type="submit"
              aria-label="Search"
              className="flex h-10 items-center justify-center bg-[#febd69] px-4 text-[#131921] transition hover:bg-[#f3a847]"
            >
              <Search className="h-5 w-5" />
            </button>
          </form>

          {/* Right Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Account / Sign Out */}
            {currentUser ? (
              <div className="hidden items-center gap-2 rounded border border-transparent px-2 py-1 text-xs sm:flex">
                <User className="h-5 w-5 text-[#febd69]" />
                <div className="leading-tight">
                  <p className="max-w-[110px] truncate text-[11px] text-gray-300">
                    Hello, {displayName}
                  </p>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex items-center gap-1 font-bold text-[#febd69] hover:underline"
                  >
                    <LogOut className="h-3 w-3" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <Link
                href="/login"
                className="hidden items-center gap-1.5 rounded border border-transparent px-2 py-1 text-xs hover:border-white sm:flex"
              >
                <User className="h-5 w-5" />
                <div className="leading-tight">
                  <p className="text-[11px] text-gray-300">Hello, Sign in</p>
                  <p className="font-bold">Account</p>
                </div>
              </Link>
            )}

            {/* Seller Portal */}
            <Link
              href="/seller"
              className="hidden items-center gap-1.5 rounded border border-transparent px-2 py-1 text-xs hover:border-white lg:flex"
            >
              <Store className="h-4 w-4 text-[#febd69]" />
              <div className="leading-tight">
                <p className="text-[11px] text-gray-300">Become a</p>
                <p className="font-bold">Seller</p>
              </div>
            </Link>

            {/* Wishlist */}
            <Link
              href="/wishlist"
              className="flex items-center gap-1 rounded border border-transparent px-2 py-1 hover:border-white"
              aria-label="Wishlist"
            >
              <Heart className="h-5 w-5" />
              <span className="hidden text-xs font-bold md:inline">
                Wishlist
              </span>
            </Link>

            {/* Cart */}
            <Link
              href="/cart"
              className="relative flex items-center gap-1 rounded border border-transparent px-2 py-1 hover:border-white"
              aria-label="Shopping Cart"
            >
              <ShoppingCart className="h-6 w-6" />
              <span className="absolute -top-0.5 left-5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#febd69] px-1 text-[10px] font-bold text-[#131921]">
                {totalItems}
              </span>
              <span className="hidden text-xs font-bold sm:inline">Cart</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Category Strip */}
      <nav className="bg-[#232f3e] text-white">
        <div className="mx-auto flex max-w-[1500px] items-center gap-4 overflow-x-auto px-4 py-2 text-xs font-medium whitespace-nowrap">
          <Link
            href="/products"
            className="flex items-center gap-1 rounded border border-transparent px-1.5 py-0.5 font-bold hover:border-white"
          >
            <Menu className="h-4 w-4" />
            All
          </Link>
          {CATEGORIES.slice(1).map((cat) => (
            <Link
              key={cat}
              href={`/products?category=${encodeURIComponent(cat)}`}
              className="rounded border border-transparent px-1.5 py-0.5 hover:border-white"
            >
              {cat}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}