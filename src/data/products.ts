export interface Product {
  id: string;
  title: string;
  price: number;
  originalPrice: number;
  rating: string;
  reviewsCount: number;
  category: string;
  image: string;
  imageUrl: string;
  badge?: string;
  sellerName: string;
  stock: number;
  description: string;
}

export const SAMPLE_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    title: "Noise Pulse 2 Max 1.85\" Display Smartwatch with Bluetooth Calling",
    price: 1499,
    originalPrice: 5999,
    rating: "4.3",
    reviewsCount: 12450,
    category: "Electronics",
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
    imageUrl:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
    badge: "Best Seller",
    sellerName: "TechZone India",
    stock: 25,
    description:
      "Large 1.85-inch display, single-sync Bluetooth calling, 100+ sports modes, and up to 10-day battery life.",
  },
  {
    id: "prod-2",
    title: "Samsung Galaxy M35 5G (8GB RAM, 128GB Storage, Moonlight Blue)",
    price: 16999,
    originalPrice: 24499,
    rating: "4.4",
    reviewsCount: 8320,
    category: "Mobiles",
    image:
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80",
    imageUrl:
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80",
    badge: "Limited Deal",
    sellerName: "MobileMart Official",
    stock: 15,
    description:
      "Super AMOLED 120Hz display, 50MP OIS camera, 6000mAh battery, and fast 5G connectivity.",
  },
  {
    id: "prod-3",
    title: "Roadster Men's Pure Cotton Casual Slim Fit Shirt",
    price: 699,
    originalPrice: 1799,
    rating: "4.1",
    reviewsCount: 4190,
    category: "Fashion",
    image:
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80",
    imageUrl:
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80",
    badge: "Trending",
    sellerName: "UrbanWear Hub",
    stock: 40,
    description:
      "Breathable 100% cotton fabric suitable for everyday wear, office casuals, and outings.",
  },
  {
    id: "prod-4",
    title: "Tata Sampann Unpolished Toor Dal / Arhar Dal (1kg Pack)",
    price: 165,
    originalPrice: 210,
    rating: "4.5",
    reviewsCount: 6510,
    category: "Grocery",
    image:
      "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80",
    imageUrl:
      "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80",
    sellerName: "FreshBasket Essentials",
    stock: 80,
    description:
      "Unpolished dal processed without artificial polishing to retain natural taste and aroma.",
  },
  {
    id: "prod-5",
    title: "Prestige Non-Stick Aluminium Kitchen Cookware Set (3 Pieces)",
    price: 1299,
    originalPrice: 2295,
    rating: "4.2",
    reviewsCount: 3120,
    category: "Home & Kitchen",
    image:
      "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80",
    imageUrl:
      "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80",
    badge: "Value Pick",
    sellerName: "HomeCraft Store",
    stock: 18,
    description:
      "Durable non-stick coating for low-oil cooking, sturdy handles, and easy everyday cleaning.",
  },
  {
    id: "prod-6",
    title: "Minimalist 10% Niacinamide Face Serum for Oil Control & Glow (30ml)",
    price: 549,
    originalPrice: 599,
    rating: "4.4",
    reviewsCount: 9240,
    category: "Beauty",
    image:
      "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80",
    imageUrl:
      "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80",
    sellerName: "GlowCare Studio",
    stock: 35,
    description:
      "Lightweight daily serum formulated to balance excess oil, refine texture, and support skin barrier.",
  },
  {
    id: "prod-7",
    title: "Atomic Habits by James Clear (Paperback Edition)",
    price: 499,
    originalPrice: 799,
    rating: "4.8",
    reviewsCount: 28400,
    category: "Books",
    image:
      "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=800&q=80",
    imageUrl:
      "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=800&q=80",
    badge: "Top Rated",
    sellerName: "ReadWell Books",
    stock: 50,
    description:
      "Practical guide on building good habits, breaking bad ones, and improving 1% every day.",
  },
  {
    id: "prod-8",
    title: "Wooden Montessori Educational Building Blocks Set for Kids",
    price: 799,
    originalPrice: 1299,
    rating: "4.5",
    reviewsCount: 1890,
    category: "Toys",
    image:
      "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=800&q=80",
    imageUrl:
      "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=800&q=80",
    sellerName: "PlayJoy Toys",
    stock: 22,
    description:
      "Smooth-edged non-toxic wooden blocks designed to help kids learn colors, shapes, and balance.",
  },
];