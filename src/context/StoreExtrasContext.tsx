"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export interface ProductReview {
  id: string;
  productId: string;
  author: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface StoreNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface AppliedCoupon {
  code: string;
  discount: number;
  label: string;
}

interface StoreExtrasContextType {
  reviews: ProductReview[];
  addReview: (
    productId: string,
    author: string,
    rating: number,
    comment: string
  ) => void;
  getReviewsForProduct: (productId: string) => ProductReview[];

  notifications: StoreNotification[];
  addNotification: (title: string, message: string) => void;
  markAllNotificationsRead: () => void;

  appliedCoupon: AppliedCoupon | null;
  applyCouponCode: (code: string, subtotal: number) => {
    ok: boolean;
    message: string;
  };
  clearCoupon: () => void;
}

const StoreExtrasContext = createContext<StoreExtrasContextType | undefined>(
  undefined
);

const REVIEWS_KEY = "bazaarhub_reviews_v1";
const NOTIFS_KEY = "bazaarhub_notifications_v1";

export function StoreExtrasProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [notifications, setNotifications] = useState<StoreNotification[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(
    null
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const rawReviews = localStorage.getItem(REVIEWS_KEY);
      if (rawReviews) {
        const parsed = JSON.parse(rawReviews);
        if (Array.isArray(parsed)) setReviews(parsed);
      }

      const rawNotifs = localStorage.getItem(NOTIFS_KEY);
      if (rawNotifs) {
        const parsedNotifs = JSON.parse(rawNotifs);
        if (Array.isArray(parsedNotifs)) setNotifications(parsedNotifs);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
    } catch {
      // Ignore storage errors
    }
  }, [reviews, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(NOTIFS_KEY, JSON.stringify(notifications));
    } catch {
      // Ignore storage errors
    }
  }, [notifications, hydrated]);

  const addNotification = useCallback((title: string, message: string) => {
    const newItem: StoreNotification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      message,
      createdAt: new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      read: false,
    };
    setNotifications((prev) => [newItem, ...prev].slice(0, 20));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const addReview = useCallback(
    (productId: string, author: string, rating: number, comment: string) => {
      const cleanAuthor = author.trim() || "Verified Buyer";
      const cleanComment = comment.trim();
      if (!cleanComment) return;

      const entry: ProductReview = {
        id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        productId,
        author: cleanAuthor,
        rating: Math.min(5, Math.max(1, rating)),
        comment: cleanComment,
        createdAt: new Date().toLocaleDateString("en-IN"),
      };
      setReviews((prev) => [entry, ...prev]);
      addNotification(
        "New Review Posted",
        `${cleanAuthor} ne ${entry.rating}★ review add kiya.`
      );
    },
    [addNotification]
  );

  const getReviewsForProduct = useCallback(
    (productId: string) => reviews.filter((r) => r.productId === productId),
    [reviews]
  );

  const applyCouponCode = useCallback(
    (rawCode: string, subtotal: number) => {
      const normalized = rawCode.trim().toUpperCase();
      if (!normalized) {
        return { ok: false, message: "Kripya coupon code enter karein." };
      }

      if (normalized === "BAZAAR10") {
        const discount = Math.round(subtotal * 0.1);
        setAppliedCoupon({
          code: "BAZAAR10",
          discount,
          label: "10% Instant Discount",
        });
        addNotification(
          "Coupon Applied",
          `BAZAAR10 se ₹${discount.toLocaleString("en-IN")} ki bachat hui.`
        );
        return {
          ok: true,
          message: `BAZAAR10 applied! Aapko ₹${discount.toLocaleString(
            "en-IN"
          )} ka discount mila.`,
        };
      }

      if (normalized === "FIRST200") {
        if (subtotal < 999) {
          return {
            ok: false,
            message: "FIRST200 ke liye minimum cart subtotal ₹999 hona chahiye.",
          };
        }
        setAppliedCoupon({
          code: "FIRST200",
          discount: 200,
          label: "Flat ₹200 Off",
        });
        addNotification("Coupon Applied", "FIRST200 se ₹200 ka discount apply hua.");
        return { ok: true, message: "FIRST200 applied! ₹200 discount add ho gaya." };
      }

      return {
        ok: false,
        message: "Invalid coupon code. Try BAZAAR10 ya FIRST200.",
      };
    },
    [addNotification]
  );

  const clearCoupon = useCallback(() => {
    setAppliedCoupon(null);
  }, []);

  return (
    <StoreExtrasContext.Provider
      value={{
        reviews,
        addReview,
        getReviewsForProduct,
        notifications,
        addNotification,
        markAllNotificationsRead,
        appliedCoupon,
        applyCouponCode,
        clearCoupon,
      }}
    >
      {children}
    </StoreExtrasContext.Provider>
  );
}

export function useStoreExtras() {
  const ctx = useContext(StoreExtrasContext);
  if (!ctx) {
    throw new Error("useStoreExtras must be used inside StoreExtrasProvider");
  }
  return ctx;
}